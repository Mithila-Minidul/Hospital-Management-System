import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/auth.types';
import { formatDoctorName } from '../common/format/person-name';
import {
  buildPaginatedResult,
  getPagination,
} from '../common/pagination/pagination';
import type { Prisma } from '../../generated/prisma/client';
import { CloudinaryService, type ImageUpload } from '../cloudinary/cloudinary.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  ADMISSION_STATUS_LABELS,
  APPOINTMENT_STATUS_LABELS,
  LAB_STATUS_LABELS,
  PATIENT_DOCUMENT_LIMIT,
  PATIENT_DOCUMENT_MAX_BYTES,
  PATIENT_DOCUMENT_MIME_TYPES,
  PATIENT_HISTORY_LIMIT,
  PATIENT_SORT_FIELDS,
  type PatientSortField,
} from './patients.constants';
import type { PatientQueryDto } from './dto/patient-query.dto';
import type { CreatePatientDto } from './dto/create-patient.dto';
import type { UpdatePatientDto } from './dto/update-patient.dto';

export type PatientDocumentUpload = {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MIN_DATE_OF_BIRTH = new Date(1900, 0, 1);

const patientBaseSelect = {
  id: true,
  firstName: true,
  lastName: true,
  dateOfBirth: true,
  gender: true,
  phone: true,
  address: true,
  photoUrl: true,
  createdAt: true,
} satisfies Prisma.PatientSelect;

type PatientBaseRecord = Prisma.PatientGetPayload<{
  select: typeof patientBaseSelect;
}>;

type PatientHistory = {
  records?: ReturnType<PatientsService['serializeRecord']>[];
  appointments?: ReturnType<PatientsService['serializeAppointment']>[];
  admissions?: ReturnType<PatientsService['serializeAdmission']>[];
  labTests?: ReturnType<PatientsService['serializeLabTest']>[];
  totals?: {
    records?: number;
    appointments?: number;
    admissions?: number;
    labTests?: number;
  };
};

@Injectable()
export class PatientsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinary: CloudinaryService,
  ) {}

  async findAll(query: PatientQueryDto) {
    const pagination = getPagination(query);
    const searchTerms = (query.search ?? '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 5);

    const where: Prisma.PatientWhereInput = {};

    if (query.gender) {
      where.gender = query.gender;
    }

    if (searchTerms.length > 0) {
      where.AND = searchTerms.map((term) => {
        const filters: Prisma.PatientWhereInput[] = [
          { firstName: { contains: term, mode: 'insensitive' } },
          { lastName: { contains: term, mode: 'insensitive' } },
          { phone: { contains: term } },
        ];

        if (UUID_PATTERN.test(term)) {
          filters.push({ id: term });
        }

        return { OR: filters };
      });
    }

    const sortBy: PatientSortField = PATIENT_SORT_FIELDS.includes(query.sortBy)
      ? query.sortBy
      : 'createdAt';
    const sortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';
    const orderBy = this.orderBy(sortBy, sortOrder);

    const [total, patients] = await Promise.all([
      this.prisma.patient.count({ where }),
      this.prisma.patient.findMany({
        where,
        orderBy,
        skip: pagination.skip,
        take: pagination.take,
        select: patientBaseSelect,
      }),
    ]);

    return buildPaginatedResult(
      patients.map((patient) => this.serializePatient(patient)),
      total,
      pagination,
    );
  }

  async create(dto: CreatePatientDto) {
    const patient = await this.prisma.patient.create({
      data: {
        firstName: dto.firstName,
        lastName: dto.lastName,
        dateOfBirth: parseDateOfBirth(dto.dateOfBirth),
        gender: dto.gender,
        phone: dto.phone,
        address: dto.address ?? null,
      },
      select: patientBaseSelect,
    });

    return this.serializePatient(patient);
  }

  async findOne(id: string, user: AuthenticatedUser) {
    const patient = await this.prisma.patient.findUnique({
      where: { id },
      select: {
        ...patientBaseSelect,
        _count: {
          select: {
            appointments: true,
            admissions: true,
            medicalRecords: true,
            documents: true,
          },
        },
      },
    });

    if (!patient) {
      throw new NotFoundException('Patient not found');
    }

    const permissions = new Set(user.permissions);
    const can = (...keys: string[]) =>
      keys.some((permission) => permissions.has(permission));

    const canReadRecords = can('records:read', 'records:write');
    const canReadAppointments = can('appointments:read', 'appointments:write');
    const canReadAdmissions = can('admissions:read', 'admissions:manage');
    const canReadLab = can('lab:read', 'lab:manage');

    const [records, appointments, admissions, labTests, documents, labTotal] =
      await Promise.all([
        canReadRecords ? this.recordHistory(id) : Promise.resolve(null),
        canReadAppointments
          ? this.appointmentHistory(id)
          : Promise.resolve(null),
        canReadAdmissions ? this.admissionHistory(id) : Promise.resolve(null),
        canReadLab ? this.labHistory(id) : Promise.resolve(null),
        this.prisma.patientDocument.findMany({
          where: { patientId: id },
          orderBy: { uploadedAt: 'desc' },
          take: PATIENT_DOCUMENT_LIMIT,
          select: {
            id: true,
            fileName: true,
            fileType: true,
            uploadedAt: true,
          },
        }),
        canReadLab
          ? this.prisma.labTest.count({ where: { patientId: id } })
          : Promise.resolve(0),
      ]);

    const history: PatientHistory = {};
    let hasHistory = false;

    if (records) {
      hasHistory = true;
      history.records = records.map((record) => this.serializeRecord(record));
    }

    if (appointments) {
      hasHistory = true;
      history.appointments = appointments.map((appointment) =>
        this.serializeAppointment(appointment),
      );
    }

    if (admissions) {
      hasHistory = true;
      history.admissions = admissions.map((admission) =>
        this.serializeAdmission(admission),
      );
    }

    if (labTests) {
      hasHistory = true;
      history.labTests = labTests.map((test) => this.serializeLabTest(test));
    }

    if (hasHistory) {
      history.totals = {
        ...(records ? { records: patient._count.medicalRecords } : {}),
        ...(appointments ? { appointments: patient._count.appointments } : {}),
        ...(admissions ? { admissions: patient._count.admissions } : {}),
        ...(labTests ? { labTests: labTotal } : {}),
      };
    }

    return {
      ...this.serializePatient(patient),
      history: hasHistory ? history : null,
      documents: documents.map((document) => ({
        id: document.id,
        fileName: document.fileName,
        fileType: document.fileType,
        uploadedAt: document.uploadedAt.toISOString(),
      })),
    };
  }

  async update(id: string, dto: UpdatePatientDto) {
    const existing = await this.prisma.patient.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('Patient not found');
    }

    const data: Prisma.PatientUpdateInput = {};

    if (dto.firstName !== undefined) data.firstName = dto.firstName;
    if (dto.lastName !== undefined) data.lastName = dto.lastName;
    if (dto.dateOfBirth !== undefined) {
      data.dateOfBirth = parseDateOfBirth(dto.dateOfBirth);
    }
    if (dto.gender !== undefined) data.gender = dto.gender;
    if (dto.phone !== undefined) data.phone = dto.phone;
    if (dto.address !== undefined) data.address = dto.address;

    if (Object.keys(data).length === 0) {
      throw new BadRequestException('No patient changes were supplied');
    }

    const patient = await this.prisma.patient.update({
      where: { id },
      data,
      select: patientBaseSelect,
    });

    return this.serializePatient(patient);
  }

  async remove(id: string) {
    const existing = await this.prisma.patient.findUnique({
      where: { id },
      select: { id: true, photoPublicId: true },
    });

    if (!existing) {
      throw new NotFoundException('Patient not found');
    }

    await this.prisma.$transaction(async (tx) => {
      // Required Patient relations do not cascade, so clear the linked
      // clinical and billing records before removing the patient. Prescription
      // items, admission notes/transfers, invoice items and payments cascade
      // from their parents.
      await tx.medicalRecord.deleteMany({ where: { patientId: id } });
      await tx.labTest.deleteMany({ where: { patientId: id } });
      await tx.admission.deleteMany({ where: { patientId: id } });
      await tx.invoice.deleteMany({ where: { patientId: id } });
      await tx.appointment.deleteMany({ where: { patientId: id } });
      await tx.patient.delete({ where: { id } });
    });

    // The photo lives outside the database; remove it after the transaction so
    // a Cloudinary failure cannot leave a half-deleted patient.
    await this.cloudinary.deleteImage(existing.photoPublicId);

    return {
      id,
      message:
        'The patient record, linked clinical and billing records, documents and photo were removed.',
    };
  }

  async addDocument(patientId: string, file?: PatientDocumentUpload) {
    if (!file) {
      throw new BadRequestException('Choose a document to upload');
    }

    if (!isAllowedDocumentType(file.mimetype)) {
      throw new BadRequestException(
        'Only PDF, JPEG and PNG documents can be uploaded',
      );
    }

    if (file.size === 0) {
      throw new BadRequestException('The selected document is empty');
    }

    if (file.size > PATIENT_DOCUMENT_MAX_BYTES) {
      throw new BadRequestException('Documents must be 5 MB or smaller');
    }

    await this.ensurePatientExists(patientId);

    const document = await this.prisma.patientDocument.create({
      data: {
        patientId,
        fileName: sanitizeFileName(file.originalname),
        fileType: file.mimetype,
        fileData: Uint8Array.from(file.buffer),
      },
      select: {
        id: true,
        fileName: true,
        fileType: true,
        uploadedAt: true,
      },
    });

    return {
      id: document.id,
      fileName: document.fileName,
      fileType: document.fileType,
      uploadedAt: document.uploadedAt.toISOString(),
    };
  }

  async getDocument(patientId: string, documentId: string) {
    const document = await this.prisma.patientDocument.findFirst({
      where: { id: documentId, patientId },
      select: {
        fileName: true,
        fileType: true,
        fileData: true,
      },
    });

    if (!document) {
      throw new NotFoundException('Document not found');
    }

    return document;
  }

  async removeDocument(patientId: string, documentId: string) {
    const document = await this.prisma.patientDocument.findFirst({
      where: { id: documentId, patientId },
      select: { id: true },
    });

    if (!document) {
      throw new NotFoundException('Document not found');
    }

    await this.prisma.patientDocument.delete({
      where: { id: document.id },
    });

    return { id: document.id, success: true };
  }

  async updatePhoto(patientId: string, file?: ImageUpload) {
    const patient = await this.prisma.patient.findUnique({
      where: { id: patientId },
      select: { id: true, photoPublicId: true },
    });

    if (!patient) {
      throw new NotFoundException('Patient not found');
    }

    const image = await this.cloudinary.uploadAvatar(file, 'patients');

    const updated = await this.prisma.patient.update({
      where: { id: patientId },
      data: { photoUrl: image.url, photoPublicId: image.publicId },
      select: patientBaseSelect,
    });

    await this.cloudinary.deleteImage(patient.photoPublicId);

    return this.serializePatient(updated);
  }

  async removePhoto(patientId: string) {
    const patient = await this.prisma.patient.findUnique({
      where: { id: patientId },
      select: { id: true, photoPublicId: true },
    });

    if (!patient) {
      throw new NotFoundException('Patient not found');
    }

    const updated = await this.prisma.patient.update({
      where: { id: patientId },
      data: { photoUrl: null, photoPublicId: null },
      select: patientBaseSelect,
    });

    await this.cloudinary.deleteImage(patient.photoPublicId);

    return this.serializePatient(updated);
  }

  private async ensurePatientExists(patientId: string) {
    const patient = await this.prisma.patient.findUnique({
      where: { id: patientId },
      select: { id: true },
    });

    if (!patient) {
      throw new NotFoundException('Patient not found');
    }
  }

  private async recordHistory(patientId: string) {
    return this.prisma.medicalRecord.findMany({
      where: { patientId },
      orderBy: { createdAt: 'desc' },
      take: PATIENT_HISTORY_LIMIT,
      select: {
        id: true,
        diagnosis: true,
        treatment: true,
        createdAt: true,
        doctor: {
          select: {
            firstName: true,
            lastName: true,
            specialization: true,
            user: { select: { email: true, avatarUrl: true } },
            department: { select: { name: true } },
          },
        },
        prescriptions: {
          select: {
            id: true,
            status: true,
            items: {
              select: {
                quantity: true,
                dosage: true,
                medicine: { select: { name: true } },
              },
            },
          },
        },
      },
    });
  }

  private async appointmentHistory(patientId: string) {
    return this.prisma.appointment.findMany({
      where: { patientId },
      orderBy: { dateTime: 'desc' },
      take: PATIENT_HISTORY_LIMIT,
      select: {
        id: true,
        dateTime: true,
        status: true,
        reason: true,
        doctor: {
          select: {
            firstName: true,
            lastName: true,
            specialization: true,
            user: { select: { email: true, avatarUrl: true } },
            department: { select: { name: true } },
          },
        },
      },
    });
  }

  private async admissionHistory(patientId: string) {
    return this.prisma.admission.findMany({
      where: { patientId },
      orderBy: { admissionDate: 'desc' },
      take: PATIENT_HISTORY_LIMIT,
      select: {
        id: true,
        roomNumber: true,
        admissionDate: true,
        dischargeDate: true,
        status: true,
      },
    });
  }

  private async labHistory(patientId: string) {
    const tests = await this.prisma.labTest.findMany({
      where: { patientId },
      orderBy: { createdAt: 'desc' },
      take: PATIENT_HISTORY_LIMIT,
      select: {
        id: true,
        doctorId: true,
        testName: true,
        category: true,
        sampleType: true,
        priority: true,
        status: true,
        resultData: true,
        resultSummary: true,
        referenceRange: true,
        collectedAt: true,
        resultedAt: true,
        verifiedAt: true,
        createdAt: true,
      },
    });

    const doctorIds = [...new Set(tests.map((test) => test.doctorId))];

    if (doctorIds.length === 0) return [];

    const doctors = await this.prisma.doctor.findMany({
      where: { id: { in: doctorIds } },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        specialization: true,
        user: { select: { email: true, avatarUrl: true } },
        department: { select: { name: true } },
      },
    });

    const doctorsById = new Map(doctors.map((doctor) => [doctor.id, doctor]));

    return tests.map((test) => ({
      ...test,
      doctor: doctorsById.get(test.doctorId) ?? null,
    }));
  }

  private serializePatient(patient: PatientBaseRecord) {
    return {
      id: patient.id,
      firstName: patient.firstName,
      lastName: patient.lastName,
      dateOfBirth: patient.dateOfBirth.toISOString(),
      age: calculateAge(patient.dateOfBirth),
      gender: patient.gender,
      phone: patient.phone,
      address: patient.address,
      photoUrl: patient.photoUrl,
      createdAt: patient.createdAt.toISOString(),
    };
  }

  private serializeRecord(
    record: Awaited<ReturnType<PatientsService['recordHistory']>>[number],
  ) {
    return {
      id: record.id,
      diagnosis: record.diagnosis,
      treatment: record.treatment,
      createdAt: record.createdAt.toISOString(),
      doctorName: formatDoctorName(
        record.doctor.firstName,
        record.doctor.lastName,
        record.doctor.user.email,
      ),
      doctorAvatarUrl: record.doctor.user.avatarUrl,
      department: record.doctor.department.name,
      specialization: record.doctor.specialization,
      prescriptions: record.prescriptions.map((prescription) => ({
        id: prescription.id,
        status: prescription.status,
        statusLabel: humanizeStatus(prescription.status),
        items: prescription.items.map((item) => ({
          medicine: item.medicine.name,
          quantity: item.quantity,
          dosage: item.dosage,
        })),
      })),
    };
  }

  private serializeAppointment(
    appointment: Awaited<
      ReturnType<PatientsService['appointmentHistory']>
    >[number],
  ) {
    return {
      id: appointment.id,
      dateTime: appointment.dateTime.toISOString(),
      status: appointment.status,
      statusLabel:
        APPOINTMENT_STATUS_LABELS[appointment.status] ??
        humanizeStatus(appointment.status),
      reason: appointment.reason,
      doctorName: formatDoctorName(
        appointment.doctor.firstName,
        appointment.doctor.lastName,
        appointment.doctor.user.email,
      ),
      doctorAvatarUrl: appointment.doctor.user.avatarUrl,
      department: appointment.doctor.department.name,
      specialization: appointment.doctor.specialization,
    };
  }

  private serializeAdmission(
    admission: Awaited<ReturnType<PatientsService['admissionHistory']>>[number],
  ) {
    return {
      id: admission.id,
      roomNumber: admission.roomNumber,
      admissionDate: admission.admissionDate.toISOString(),
      dischargeDate: admission.dischargeDate?.toISOString() ?? null,
      status: admission.status,
      statusLabel:
        ADMISSION_STATUS_LABELS[admission.status] ??
        humanizeStatus(admission.status),
    };
  }

  private serializeLabTest(
    test: Awaited<ReturnType<PatientsService['labHistory']>>[number],
  ) {
    return {
      id: test.id,
      testName: test.testName,
      category: test.category,
      sampleType: test.sampleType,
      priority: test.priority,
      status: test.status,
      statusLabel:
        LAB_STATUS_LABELS[test.status] ?? humanizeStatus(test.status),
      resultSummary: test.resultSummary,
      resultData: test.resultData,
      referenceRange: test.referenceRange,
      collectedAt: test.collectedAt?.toISOString() ?? null,
      resultedAt: test.resultedAt?.toISOString() ?? null,
      verifiedAt: test.verifiedAt?.toISOString() ?? null,
      createdAt: test.createdAt.toISOString(),
      doctorName: test.doctor
        ? formatDoctorName(
            test.doctor.firstName,
            test.doctor.lastName,
            test.doctor.user.email,
          )
        : 'Unassigned',
      doctorAvatarUrl: test.doctor?.user.avatarUrl ?? null,
      department: test.doctor?.department.name ?? null,
      specialization: test.doctor?.specialization ?? null,
    };
  }

  private orderBy(
    sortBy: PatientSortField,
    sortOrder: Prisma.SortOrder,
  ): Prisma.PatientOrderByWithRelationInput[] {
    if (sortBy === 'firstName') {
      return [{ firstName: sortOrder }, { lastName: sortOrder }];
    }

    if (sortBy === 'lastName') {
      return [{ lastName: sortOrder }, { firstName: sortOrder }];
    }

    return [{ createdAt: sortOrder }];
  }
}

function parseDateOfBirth(value: string) {
  let date: Date;

  if (DATE_ONLY_PATTERN.test(value)) {
    const [year, month, day] = value.split('-').map(Number);
    date = new Date(Date.UTC(year, month - 1, day));

    if (
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) {
      throw new BadRequestException('Enter a valid date of birth');
    }
  } else {
    date = new Date(value);
  }

  if (Number.isNaN(date.getTime())) {
    throw new BadRequestException('Enter a valid date of birth');
  }

  const today = new Date();
  today.setHours(23, 59, 59, 999);

  if (date > today) {
    throw new BadRequestException('Date of birth cannot be in the future');
  }

  if (date < MIN_DATE_OF_BIRTH) {
    throw new BadRequestException('Date of birth must be after 1900');
  }

  return date;
}

function calculateAge(dateOfBirth: Date) {
  const now = new Date();
  let age = now.getFullYear() - dateOfBirth.getFullYear();
  const month = now.getMonth() - dateOfBirth.getMonth();

  if (month < 0 || (month === 0 && now.getDate() < dateOfBirth.getDate())) {
    age -= 1;
  }

  return Math.max(0, age);
}

function isAllowedDocumentType(mimetype: string) {
  return (PATIENT_DOCUMENT_MIME_TYPES as readonly string[]).includes(mimetype);
}

function sanitizeFileName(name: string) {
  const baseName = name.split(/[\\/]/).pop() ?? 'document';
  const cleaned = baseName
    .replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, '_')
    .replace(/[. ]+$/, '')
    .trim()
    .slice(0, 180);

  return cleaned || 'document';
}

function humanizeStatus(status: string) {
  return status
    .toLowerCase()
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}
