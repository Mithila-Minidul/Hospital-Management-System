import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { APPOINTMENT_STATUS_LABELS } from '../appointments/appointments.constants';
import { formatDoctorName } from '../common/format/person-name';
import {
  buildPaginatedResult,
  getPagination,
} from '../common/pagination/pagination';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  RECORD_STATUS_LABELS,
  type RecordSortField,
} from './records.constants';
import type { CreateRecordDto } from './dto/create-record.dto';
import type { CreatePrescriptionDto } from './dto/prescription.dto';
import type { RecordQueryDto } from './dto/record-query.dto';
import type { UpdateRecordDto } from './dto/update-record.dto';

const recordSelect = {
  id: true,
  patientId: true,
  doctorId: true,
  appointmentId: true,
  diagnosis: true,
  symptoms: true,
  treatment: true,
  notes: true,
  followUpDate: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  patient: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      dateOfBirth: true,
      gender: true,
      phone: true,
      photoUrl: true,
    },
  },
  doctor: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      specialization: true,
      phone: true,
      user: { select: { email: true, status: true, avatarUrl: true } },
      department: { select: { id: true, name: true } },
    },
  },
  appointment: {
    select: { id: true, dateTime: true, status: true },
  },
  prescriptions: {
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      status: true,
      notes: true,
      createdAt: true,
      dispensedAt: true,
      dispenseNotes: true,
      cancelledAt: true,
      cancelReason: true,
      dispensedBy: {
        select: { firstName: true, lastName: true, email: true, avatarUrl: true },
      },
      items: {
        select: {
          id: true,
          quantity: true,
          dosage: true,
          unitPrice: true,
          medicine: { select: { id: true, name: true } },
        },
      },
    },
  },
} satisfies Prisma.MedicalRecordSelect;

const prescriptionSelect = {
  id: true,
  status: true,
  notes: true,
  createdAt: true,
  dispensedAt: true,
  dispenseNotes: true,
  cancelledAt: true,
  cancelReason: true,
  dispensedBy: {
    select: { firstName: true, lastName: true, email: true, avatarUrl: true },
  },
  items: {
    select: {
      id: true,
      quantity: true,
      dosage: true,
      unitPrice: true,
      medicine: { select: { id: true, name: true } },
    },
  },
} satisfies Prisma.PrescriptionSelect;

type RecordRecord = Prisma.MedicalRecordGetPayload<{
  select: typeof recordSelect;
}>;

type PrescriptionRecord = Prisma.PrescriptionGetPayload<{
  select: typeof prescriptionSelect;
}>;

@Injectable()
export class RecordsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: RecordQueryDto) {
    const pagination = getPagination(query);
    const searchTerms = (query.search ?? '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 5);

    const where: Prisma.MedicalRecordWhereInput = {};

    if (query.patientId) where.patientId = query.patientId;
    if (query.doctorId) where.doctorId = query.doctorId;
    if (query.status) where.status = query.status;

    if (query.from || query.to) {
      const range: Prisma.DateTimeFilter = {};
      if (query.from) range.gte = parseDateKey(query.from);
      if (query.to) range.lt = addDays(parseDateKey(query.to), 1);
      where.createdAt = range;
    }

    if (searchTerms.length > 0) {
      where.AND = searchTerms.map((term) => ({
        OR: [
          { patient: { firstName: { contains: term, mode: 'insensitive' } } },
          { patient: { lastName: { contains: term, mode: 'insensitive' } } },
          { patient: { phone: { contains: term } } },
          { diagnosis: { contains: term, mode: 'insensitive' } },
          { doctor: { firstName: { contains: term, mode: 'insensitive' } } },
          { doctor: { lastName: { contains: term, mode: 'insensitive' } } },
        ],
      }));
    }

    const sortBy: RecordSortField =
      query.sortBy === 'followUpDate' ? 'followUpDate' : 'createdAt';
    const sortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';
    const orderBy: Prisma.MedicalRecordOrderByWithRelationInput[] =
      sortBy === 'followUpDate'
        ? [{ followUpDate: sortOrder }, { createdAt: 'desc' }]
        : [{ createdAt: sortOrder }];

    const [total, records] = await Promise.all([
      this.prisma.medicalRecord.count({ where }),
      this.prisma.medicalRecord.findMany({
        where,
        orderBy,
        skip: pagination.skip,
        take: pagination.take,
        select: recordSelect,
      }),
    ]);

    return buildPaginatedResult(
      records.map((record) => this.serializeRecord(record)),
      total,
      pagination,
    );
  }

  async findOne(id: string) {
    const record = await this.prisma.medicalRecord.findUnique({
      where: { id },
      select: recordSelect,
    });

    if (!record) {
      throw new NotFoundException('Medical record not found');
    }

    return this.serializeRecord(record);
  }

  async create(dto: CreateRecordDto) {
    let patientId = dto.patientId;
    let doctorId = dto.doctorId;

    if (dto.appointmentId) {
      const appointment = await this.prisma.appointment.findUnique({
        where: { id: dto.appointmentId },
        select: {
          id: true,
          patientId: true,
          doctorId: true,
          status: true,
          medicalRecord: { select: { id: true } },
        },
      });

      if (!appointment) {
        throw new BadRequestException('Select a valid appointment');
      }

      if (appointment.status !== 'COMPLETED') {
        throw new BadRequestException(
          'Only completed appointments can be documented',
        );
      }

      if (appointment.medicalRecord) {
        throw new ConflictException(
          'This appointment already has a medical record',
        );
      }

      patientId = appointment.patientId;
      doctorId = appointment.doctorId;
    }

    if (!patientId || !doctorId) {
      throw new BadRequestException('Select a patient and a doctor');
    }

    const [patient, doctor] = await Promise.all([
      this.prisma.patient.findUnique({
        where: { id: patientId },
        select: { id: true },
      }),
      this.prisma.doctor.findUnique({
        where: { id: doctorId },
        select: { id: true },
      }),
    ]);

    if (!patient) {
      throw new BadRequestException('Select a valid patient');
    }

    if (!doctor) {
      throw new BadRequestException('Select a valid doctor');
    }

    const items = dto.prescriptions ?? [];
    const medicinePrices = await this.loadMedicines(
      items.map((item) => item.medicineId),
    );

    const record = await this.prisma.medicalRecord.create({
      data: {
        patientId,
        doctorId,
        appointmentId: dto.appointmentId ?? null,
        diagnosis: dto.diagnosis,
        symptoms: dto.symptoms ?? null,
        treatment: dto.treatment ?? null,
        notes: dto.notes ?? null,
        followUpDate: dto.followUpDate ? parseDateOnly(dto.followUpDate) : null,
        status: dto.status ?? 'FINAL',
        prescriptions:
          items.length > 0
            ? {
                create: [
                  {
                    status: 'PENDING',
                    items: {
                      create: items.map((item) => ({
                        medicineId: item.medicineId,
                        quantity: item.quantity,
                        dosage: item.dosage,
                        unitPrice: medicinePrices.get(item.medicineId) ?? 0,
                      })),
                    },
                  },
                ],
              }
            : undefined,
      },
      select: recordSelect,
    });

    return this.serializeRecord(record);
  }

  async update(id: string, dto: UpdateRecordDto) {
    const existing = await this.prisma.medicalRecord.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('Medical record not found');
    }

    const data: Prisma.MedicalRecordUpdateInput = {};

    if (dto.diagnosis !== undefined) data.diagnosis = dto.diagnosis;
    if (dto.symptoms !== undefined) data.symptoms = dto.symptoms;
    if (dto.treatment !== undefined) data.treatment = dto.treatment;
    if (dto.notes !== undefined) data.notes = dto.notes;
    if (dto.followUpDate !== undefined) {
      data.followUpDate = dto.followUpDate ? parseDateOnly(dto.followUpDate) : null;
    }
    if (dto.status !== undefined) data.status = dto.status;

    if (Object.keys(data).length === 0) {
      throw new BadRequestException('No medical record changes were supplied');
    }

    const record = await this.prisma.medicalRecord.update({
      where: { id },
      data,
      select: recordSelect,
    });

    return this.serializeRecord(record);
  }

  async addPrescription(id: string, dto: CreatePrescriptionDto) {
    const record = await this.prisma.medicalRecord.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!record) {
      throw new NotFoundException('Medical record not found');
    }

    const medicinePrices = await this.loadMedicines(
      dto.items.map((item) => item.medicineId),
    );

    const prescription = await this.prisma.prescription.create({
      data: {
        medicalRecordId: id,
        status: 'PENDING',
        notes: dto.notes ?? null,
        items: {
          create: dto.items.map((item) => ({
            medicineId: item.medicineId,
            quantity: item.quantity,
            dosage: item.dosage,
            unitPrice: medicinePrices.get(item.medicineId) ?? 0,
          })),
        },
      },
      select: prescriptionSelect,
    });

    return this.serializePrescription(prescription);
  }

  async getSummary() {
    const now = new Date();
    const dayStart = startOfDay(now);
    const weekStart = startOfWeek(now);

    const [total, today, week, prescriptions, patientRows] = await Promise.all([
      this.prisma.medicalRecord.count(),
      this.prisma.medicalRecord.count({
        where: { createdAt: { gte: dayStart, lt: addDays(dayStart, 1) } },
      }),
      this.prisma.medicalRecord.count({
        where: { createdAt: { gte: weekStart, lt: addDays(weekStart, 7) } },
      }),
      this.prisma.prescription.count(),
      this.prisma.medicalRecord.findMany({
        distinct: ['patientId'],
        select: { patientId: true },
      }),
    ]);

    return {
      total,
      today,
      week,
      prescriptions,
      patients: patientRows.length,
    };
  }

  async medicineOptions() {
    const medicines = await this.prisma.medicine.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, stockQuantity: true },
    });

    return { items: medicines };
  }

  private async loadMedicines(medicineIds: string[]) {
    const unique = [...new Set(medicineIds)];

    if (unique.length === 0) return new Map<string, number>();

    const found = await this.prisma.medicine.findMany({
      where: { id: { in: unique }, isActive: true },
      select: { id: true, price: true },
    });

    if (found.length !== unique.length) {
      throw new BadRequestException(
        'One or more selected medicines are not available',
      );
    }

    return new Map(
      found.map((medicine) => [medicine.id, Number(medicine.price) || 0]),
    );
  }

  private serializeRecord(record: RecordRecord) {
    return {
      id: record.id,
      diagnosis: record.diagnosis,
      symptoms: record.symptoms,
      treatment: record.treatment,
      notes: record.notes,
      followUpDate: record.followUpDate?.toISOString() ?? null,
      status: record.status,
      statusLabel:
        RECORD_STATUS_LABELS[record.status] ?? record.status,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
      patient: {
        id: record.patient.id,
        firstName: record.patient.firstName,
        lastName: record.patient.lastName,
        fullName: `${record.patient.firstName} ${record.patient.lastName}`,
        dateOfBirth: record.patient.dateOfBirth.toISOString(),
        age: calculateAge(record.patient.dateOfBirth),
        gender: record.patient.gender,
        phone: record.patient.phone,
        photoUrl: record.patient.photoUrl,
      },
      doctor: {
        id: record.doctor.id,
        fullName: formatDoctorName(
          record.doctor.firstName,
          record.doctor.lastName,
          record.doctor.user.email,
        ),
        email: record.doctor.user.email,
        phone: record.doctor.phone,
        avatarUrl: record.doctor.user.avatarUrl,
        specialization: record.doctor.specialization,
        department: record.doctor.department,
      },
      appointment: record.appointment
        ? {
            id: record.appointment.id,
            dateTime: record.appointment.dateTime.toISOString(),
            status: record.appointment.status,
            statusLabel:
              APPOINTMENT_STATUS_LABELS[record.appointment.status] ??
              record.appointment.status,
          }
        : null,
      prescriptions: record.prescriptions.map((prescription) =>
        this.serializePrescription(prescription),
      ),
    };
  }

  private serializePrescription(prescription: PrescriptionRecord) {
    const items = prescription.items.map((item) => {
      const unitPrice = Number(item.unitPrice ?? 0);
      return {
        id: item.id,
        medicineId: item.medicine.id,
        medicine: item.medicine.name,
        quantity: item.quantity,
        dosage: item.dosage,
        unitPrice,
        lineTotal: Math.round(unitPrice * item.quantity * 100) / 100,
      };
    });

    return {
      id: prescription.id,
      status: prescription.status,
      statusLabel: humanizeStatus(prescription.status),
      notes: prescription.notes,
      dispensedAt: prescription.dispensedAt?.toISOString() ?? null,
      dispensedBy: prescription.dispensedBy
        ? formatUserName(prescription.dispensedBy)
        : null,
      dispensedByAvatarUrl: prescription.dispensedBy?.avatarUrl ?? null,
      dispenseNotes: prescription.dispenseNotes ?? null,
      cancelledAt: prescription.cancelledAt?.toISOString() ?? null,
      cancelReason: prescription.cancelReason ?? null,
      createdAt: prescription.createdAt.toISOString(),
      items,
      total: Math.round(
        items.reduce((total, item) => total + item.lineTotal, 0) * 100,
      ) / 100,
    };
  }
}

function formatUserName(user: {
  firstName: string | null;
  lastName: string | null;
  email: string;
}) {
  const name = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  return name || user.email;
}

function parseDateKey(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, (month ?? 1) - 1, day ?? 1, 0, 0, 0, 0);

  if (
    Number.isNaN(date.getTime()) ||
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    throw new BadRequestException('Enter a valid date');
  }

  return date;
}

function parseDateOnly(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, (month ?? 1) - 1, day ?? 1));

  if (
    Number.isNaN(date.getTime()) ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new BadRequestException('Enter a valid date');
  }

  return date;
}

function startOfDay(date: Date) {
  const value = new Date(date);
  value.setHours(0, 0, 0, 0);
  return value;
}

function startOfWeek(date: Date) {
  const value = startOfDay(date);
  const day = value.getDay();
  return addDays(value, day === 0 ? -6 : 1 - day);
}

function addDays(date: Date, amount: number) {
  const value = new Date(date);
  value.setDate(value.getDate() + amount);
  return value;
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

function humanizeStatus(status: string) {
  return status
    .toLowerCase()
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}
