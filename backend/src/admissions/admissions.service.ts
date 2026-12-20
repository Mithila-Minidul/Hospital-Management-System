import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { formatDoctorName } from '../common/format/person-name';
import {
  buildPaginatedResult,
  getPagination,
} from '../common/pagination/pagination';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  ADMISSION_STATUS_LABELS,
  OPEN_ADMISSION_STATUS,
  WARD_TYPE_LABELS,
  type AdmissionSortField,
} from './admissions.constants';
import type { AdmissionQueryDto } from './dto/admission-query.dto';
import type { CreateAdmissionDto } from './dto/create-admission.dto';
import type { DischargeAdmissionDto } from './dto/discharge-admission.dto';
import type { TransferAdmissionDto } from './dto/transfer-admission.dto';
import type { UpdateAdmissionDto } from './dto/update-admission.dto';
import type { CreateBedDto, UpdateBedDto } from './dto/bed.dto';
import type { CreateWardDto, UpdateWardDto } from './dto/ward.dto';
import type { CreateAdmissionNoteDto } from './dto/create-admission-note.dto';

const patientSelect = {
  id: true,
  firstName: true,
  lastName: true,
  dateOfBirth: true,
  gender: true,
  phone: true,
  photoUrl: true,
} satisfies Prisma.PatientSelect;

const admissionBaseSelect = {
  id: true,
  patientId: true,
  wardId: true,
  bedId: true,
  doctorId: true,
  roomNumber: true,
  reason: true,
  notes: true,
  admissionDate: true,
  expectedDischargeDate: true,
  dischargeDate: true,
  dischargeSummary: true,
  billingAmount: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  patient: { select: patientSelect },
  ward: {
    select: { id: true, name: true, type: true, floor: true, dailyRate: true },
  },
  bed: { select: { id: true, label: true } },
  doctor: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      specialization: true,
      user: { select: { email: true, avatarUrl: true } },
      department: { select: { name: true } },
    },
  },
} satisfies Prisma.AdmissionSelect;

const admissionDetailSelect = {
  ...admissionBaseSelect,
  transfers: {
    orderBy: { transferredAt: 'desc' },
    select: {
      id: true,
      fromWardName: true,
      fromBedLabel: true,
      toWardName: true,
      toBedLabel: true,
      reason: true,
      transferredAt: true,
    },
  },
  observations: {
    orderBy: { recordedAt: 'desc' },
    select: {
      id: true,
      note: true,
      recordedAt: true,
      recordedBy: {
        select: { id: true, firstName: true, lastName: true, email: true, avatarUrl: true },
      },
    },
  },
} satisfies Prisma.AdmissionSelect;

const wardSelect = {
  id: true,
  name: true,
  type: true,
  floor: true,
  description: true,
  dailyRate: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  beds: {
    orderBy: { label: 'asc' },
    select: {
      id: true,
      label: true,
      notes: true,
      isActive: true,
      admissions: {
        where: { status: OPEN_ADMISSION_STATUS },
        take: 1,
        select: {
          id: true,
          patient: { select: patientSelect },
        },
      },
    },
  },
} satisfies Prisma.WardSelect;

type AdmissionBaseRecord = Prisma.AdmissionGetPayload<{
  select: typeof admissionBaseSelect;
}>;

type AdmissionDetailRecord = Prisma.AdmissionGetPayload<{
  select: typeof admissionDetailSelect;
}>;

type WardRecord = Prisma.WardGetPayload<{ select: typeof wardSelect }>;

@Injectable()
export class AdmissionsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: AdmissionQueryDto) {
    const pagination = getPagination(query);
    const searchTerms = (query.search ?? '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 5);

    const where: Prisma.AdmissionWhereInput = {};

    if (query.status) where.status = query.status;
    if (query.wardId) where.wardId = query.wardId;
    if (query.patientId) where.patientId = query.patientId;

    if (searchTerms.length > 0) {
      where.AND = searchTerms.map((term) => ({
        OR: [
          { patient: { firstName: { contains: term, mode: 'insensitive' } } },
          { patient: { lastName: { contains: term, mode: 'insensitive' } } },
          { patient: { phone: { contains: term } } },
          { roomNumber: { contains: term, mode: 'insensitive' } },
          { ward: { name: { contains: term, mode: 'insensitive' } } },
          { bed: { label: { contains: term, mode: 'insensitive' } } },
          { doctor: { firstName: { contains: term, mode: 'insensitive' } } },
          { doctor: { lastName: { contains: term, mode: 'insensitive' } } },
        ],
      }));
    }

    const sortBy: AdmissionSortField =
      query.sortBy === 'createdAt' ? 'createdAt' : 'admissionDate';
    const sortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';

    const orderBy: Prisma.AdmissionOrderByWithRelationInput[] =
      sortBy === 'createdAt'
        ? [{ status: 'asc' }, { createdAt: sortOrder }]
        : [{ status: 'asc' }, { admissionDate: sortOrder }];

    const [total, admissions] = await Promise.all([
      this.prisma.admission.count({ where }),
      this.prisma.admission.findMany({
        where,
        orderBy,
        skip: pagination.skip,
        take: pagination.take,
        select: admissionBaseSelect,
      }),
    ]);

    return buildPaginatedResult(
      admissions.map((admission) => this.serializeAdmission(admission)),
      total,
      pagination,
    );
  }

  async findOne(id: string) {
    const admission = await this.prisma.admission.findUnique({
      where: { id },
      select: admissionDetailSelect,
    });

    if (!admission) {
      throw new NotFoundException('Admission not found');
    }

    return this.serializeDetail(admission);
  }

  async getSummary() {
    const now = new Date();
    const dayStart = startOfDay(now);
    const dayEnd = addDays(dayStart, 1);

    const [
      active,
      admittedToday,
      dischargesToday,
      beds,
      occupiedBeds,
      wards,
    ] = await Promise.all([
      this.prisma.admission.count({
        where: { status: OPEN_ADMISSION_STATUS },
      }),
      this.prisma.admission.count({
        where: { admissionDate: { gte: dayStart, lt: dayEnd } },
      }),
      this.prisma.admission.count({
        where: { dischargeDate: { gte: dayStart, lt: dayEnd } },
      }),
      this.prisma.bed.count({ where: { isActive: true } }),
      this.prisma.admission.count({
        where: { status: OPEN_ADMISSION_STATUS, bedId: { not: null } },
      }),
      this.prisma.ward.count({ where: { isActive: true } }),
    ]);

    const availableBeds = Math.max(0, beds - occupiedBeds);
    const occupancyRate = beds > 0 ? Math.round((occupiedBeds / beds) * 100) : 0;

    return {
      active,
      admittedToday,
      dischargesToday,
      beds,
      occupiedBeds,
      availableBeds,
      wards,
      occupancyRate,
    };
  }

  async getBoard() {
    const [summary, wards, unassigned] = await Promise.all([
      this.getSummary(),
      this.prisma.ward.findMany({
        where: { isActive: true },
        orderBy: { name: 'asc' },
        select: wardSelect,
      }),
      this.prisma.admission.findMany({
        where: { status: OPEN_ADMISSION_STATUS, bedId: null },
        orderBy: { admissionDate: 'desc' },
        select: {
          id: true,
          patient: { select: patientSelect },
          ward: { select: { name: true } },
        },
      }),
    ]);

    return {
      summary,
      wards: wards.map((ward) => this.serializeWard(ward)),
      unassigned: unassigned.map((admission) => ({
        admissionId: admission.id,
        patient: this.serializePatient(admission.patient),
        wardName: admission.ward?.name ?? null,
      })),
    };
  }

  async create(dto: CreateAdmissionDto) {
    const admission = await this.prisma.$transaction(async (tx) => {
      const [patient, bed] = await Promise.all([
        tx.patient.findUnique({
          where: { id: dto.patientId },
          select: { id: true },
        }),
        tx.bed.findUnique({
          where: { id: dto.bedId },
          select: {
            id: true,
            label: true,
            wardId: true,
            isActive: true,
            ward: { select: { id: true, name: true, isActive: true } },
          },
        }),
      ]);

      if (!patient) {
        throw new BadRequestException('Select a valid patient');
      }

      if (!bed || bed.wardId !== dto.wardId) {
        throw new BadRequestException('Select a valid bed for this ward');
      }

      if (!bed.isActive || !bed.ward.isActive) {
        throw new BadRequestException('This bed is not available for admission');
      }

      if (dto.doctorId) {
        const doctor = await tx.doctor.findUnique({
          where: { id: dto.doctorId },
          select: { id: true },
        });

        if (!doctor) {
          throw new BadRequestException('Select a valid doctor');
        }
      }

      const [patientStay, bedStay] = await Promise.all([
        tx.admission.findFirst({
          where: {
            patientId: dto.patientId,
            status: OPEN_ADMISSION_STATUS,
          },
          select: { id: true },
        }),
        tx.admission.findFirst({
          where: { bedId: dto.bedId, status: OPEN_ADMISSION_STATUS },
          select: { id: true },
        }),
      ]);

      if (patientStay) {
        throw new ConflictException(
          'This patient already has an open admission',
        );
      }

      if (bedStay) {
        throw new ConflictException('This bed is already occupied');
      }

      const admissionDate = dto.admissionDate
        ? new Date(dto.admissionDate)
        : new Date();

      if (Number.isNaN(admissionDate.getTime())) {
        throw new BadRequestException('Enter a valid admission date');
      }

      const expectedDischargeDate = dto.expectedDischargeDate
        ? parseDateOnly(dto.expectedDischargeDate)
        : null;

      if (
        expectedDischargeDate &&
        expectedDischargeDate < startOfDay(admissionDate)
      ) {
        throw new BadRequestException(
          'The expected discharge date must follow the admission date',
        );
      }

      return tx.admission.create({
        data: {
          patientId: dto.patientId,
          wardId: bed.ward.id,
          bedId: bed.id,
          doctorId: dto.doctorId ?? null,
          roomNumber: `${bed.ward.name} · ${bed.label}`,
          reason: cleanOptionalText(dto.reason),
          notes: cleanOptionalText(dto.notes),
          admissionDate,
          expectedDischargeDate,
          status: OPEN_ADMISSION_STATUS,
        },
        select: admissionDetailSelect,
      });
    });

    return this.serializeDetail(admission);
  }

  async update(id: string, dto: UpdateAdmissionDto) {
    const existing = await this.prisma.admission.findUnique({
      where: { id },
      select: { id: true, admissionDate: true },
    });

    if (!existing) {
      throw new NotFoundException('Admission not found');
    }

    if (dto.doctorId) {
      const doctor = await this.prisma.doctor.findUnique({
        where: { id: dto.doctorId },
        select: { id: true },
      });

      if (!doctor) {
        throw new BadRequestException('Select a valid doctor');
      }
    }

    const data: Prisma.AdmissionUncheckedUpdateInput = {};

    if (dto.doctorId !== undefined) data.doctorId = dto.doctorId;
    if (dto.reason !== undefined) data.reason = cleanOptionalText(dto.reason);
    if (dto.notes !== undefined) data.notes = cleanOptionalText(dto.notes);
    if (dto.expectedDischargeDate === null) {
      data.expectedDischargeDate = null;
    } else if (dto.expectedDischargeDate !== undefined) {
      const expected = parseDateOnly(dto.expectedDischargeDate);

      if (expected < startOfDay(existing.admissionDate)) {
        throw new BadRequestException(
          'The expected discharge date must follow the admission date',
        );
      }

      data.expectedDischargeDate = expected;
    }

    if (Object.keys(data).length === 0) {
      throw new BadRequestException('No admission changes were supplied');
    }

    const admission = await this.prisma.admission.update({
      where: { id },
      data,
      select: admissionDetailSelect,
    });

    return this.serializeDetail(admission);
  }

  async transfer(id: string, dto: TransferAdmissionDto) {
    const admission = await this.prisma.$transaction(async (tx) => {
      const current = await tx.admission.findUnique({
        where: { id },
        select: {
          id: true,
          status: true,
          bedId: true,
          ward: { select: { name: true } },
          bed: { select: { label: true } },
        },
      });

      if (!current) {
        throw new NotFoundException('Admission not found');
      }

      if (current.status !== OPEN_ADMISSION_STATUS) {
        throw new ConflictException(
          'Only currently admitted patients can be transferred',
        );
      }

      if (current.bedId === dto.bedId) {
        throw new BadRequestException('Select a different bed');
      }

      const bed = await tx.bed.findUnique({
        where: { id: dto.bedId },
        select: {
          id: true,
          label: true,
          wardId: true,
          isActive: true,
          ward: { select: { id: true, name: true, isActive: true } },
        },
      });

      if (!bed || bed.wardId !== dto.wardId) {
        throw new BadRequestException('Select a valid bed for this ward');
      }

      if (!bed.isActive || !bed.ward.isActive) {
        throw new BadRequestException('This bed is not available for transfer');
      }

      const bedStay = await tx.admission.findFirst({
        where: {
          bedId: dto.bedId,
          status: OPEN_ADMISSION_STATUS,
          NOT: { id },
        },
        select: { id: true },
      });

      if (bedStay) {
        throw new ConflictException('This bed is already occupied');
      }

      await tx.admissionTransfer.create({
        data: {
          admissionId: id,
          fromWardName: current.ward?.name ?? null,
          fromBedLabel: current.bed?.label ?? null,
          toWardName: bed.ward.name,
          toBedLabel: bed.label,
          reason: cleanOptionalText(dto.reason),
        },
      });

      return tx.admission.update({
        where: { id },
        data: {
          wardId: bed.ward.id,
          bedId: bed.id,
          roomNumber: `${bed.ward.name} · ${bed.label}`,
        },
        select: admissionDetailSelect,
      });
    });

    return this.serializeDetail(admission);
  }

  async discharge(id: string, dto: DischargeAdmissionDto, userId?: string) {
    const current = await this.prisma.admission.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        admissionDate: true,
        ward: { select: { dailyRate: true } },
      },
    });

    if (!current) {
      throw new NotFoundException('Admission not found');
    }

    if (current.status !== OPEN_ADMISSION_STATUS) {
      throw new ConflictException('This admission is already discharged');
    }

    const dischargeDate = dto.dischargeDate
      ? new Date(dto.dischargeDate)
      : new Date();

    if (Number.isNaN(dischargeDate.getTime())) {
      throw new BadRequestException('Enter a valid discharge date');
    }

    if (dischargeDate < current.admissionDate) {
      throw new BadRequestException(
        'The discharge date cannot be before the admission date',
      );
    }

    const stayDays = calculateStayDays(current.admissionDate, dischargeDate);
    const dailyRate = Number(current.ward?.dailyRate ?? 0);
    const billingAmount = Math.round(stayDays * dailyRate * 100) / 100;

    const admission = await this.prisma.$transaction(async (tx) => {
      if (dto.notes && dto.notes.trim()) {
        await tx.admissionNote.create({
          data: {
            admissionId: id,
            note: dto.notes.trim(),
            recordedById: userId ?? null,
          },
        });
      }

      return tx.admission.update({
        where: { id },
        data: {
          status: 'DISCHARGED',
          dischargeDate,
          dischargeSummary: cleanOptionalText(dto.dischargeSummary),
          billingAmount,
        },
        select: admissionDetailSelect,
      });
    });

    return this.serializeDetail(admission);
  }

  async addObservation(
    id: string,
    dto: CreateAdmissionNoteDto,
    userId?: string,
  ) {
    const admission = await this.prisma.admission.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!admission) {
      throw new NotFoundException('Admission not found');
    }

    const note = await this.prisma.admissionNote.create({
      data: {
        admissionId: id,
        note: dto.note.trim(),
        recordedById: userId ?? null,
      },
      select: {
        id: true,
        note: true,
        recordedAt: true,
        recordedBy: {
          select: { id: true, firstName: true, lastName: true, email: true, avatarUrl: true },
        },
      },
    });

    return {
      id: note.id,
      note: note.note,
      recordedAt: note.recordedAt.toISOString(),
      recordedByName: note.recordedBy
        ? formatUserName(note.recordedBy)
        : 'System',
      recordedByAvatarUrl: note.recordedBy?.avatarUrl ?? null,
    };
  }

  async listWards() {
    const wards = await this.prisma.ward.findMany({
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      select: wardSelect,
    });

    return { items: wards.map((ward) => this.serializeWard(ward)) };
  }

  async createWard(dto: CreateWardDto) {
    const name = normalizeLabel(dto.name);
    await this.ensureWardNameAvailable(name);

    const ward = await this.prisma.ward.create({
      data: {
        name,
        type: dto.type,
        floor: cleanOptionalText(dto.floor),
        description: cleanOptionalText(dto.description),
        dailyRate: dto.dailyRate ?? 0,
      },
      select: { id: true },
    });

    return this.findWard(ward.id);
  }

  async updateWard(id: string, dto: UpdateWardDto) {
    const existing = await this.prisma.ward.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('Ward not found');
    }

    if (dto.isActive === false) {
      const activeStay = await this.prisma.admission.findFirst({
        where: { wardId: id, status: OPEN_ADMISSION_STATUS },
        select: { id: true },
      });

      if (activeStay) {
        throw new ConflictException(
          'Move admitted patients out of this ward before closing it',
        );
      }
    }

    const data: Prisma.WardUncheckedUpdateInput = {};
    let renamedTo: string | null = null;

    if (dto.name !== undefined) {
      const name = normalizeLabel(dto.name);
      await this.ensureWardNameAvailable(name, id);
      data.name = name;
      renamedTo = name;
    }

    if (dto.type !== undefined) data.type = dto.type;
    if (dto.floor !== undefined) data.floor = cleanOptionalText(dto.floor);
    if (dto.description !== undefined) {
      data.description = cleanOptionalText(dto.description);
    }
    if (dto.dailyRate !== undefined) data.dailyRate = dto.dailyRate;
    if (dto.isActive !== undefined) data.isActive = dto.isActive;

    if (Object.keys(data).length === 0) {
      throw new BadRequestException('No ward changes were supplied');
    }

    await this.prisma.ward.update({ where: { id }, data });

    if (renamedTo) {
      const activeStays = await this.prisma.admission.findMany({
        where: { wardId: id, status: OPEN_ADMISSION_STATUS },
        select: { id: true, bed: { select: { label: true } } },
      });

      const updates = activeStays
        .filter((stay) => stay.bed)
        .map((stay) =>
          this.prisma.admission.update({
            where: { id: stay.id },
            data: { roomNumber: `${renamedTo} · ${stay.bed!.label}` },
          }),
        );

      if (updates.length > 0) {
        await this.prisma.$transaction(updates);
      }
    }

    return this.findWard(id);
  }

  async removeWard(id: string) {
    const ward = await this.prisma.ward.findUnique({
      where: { id },
      select: {
        id: true,
        _count: { select: { beds: true, admissions: true } },
      },
    });

    if (!ward) {
      throw new NotFoundException('Ward not found');
    }

    if (ward._count.beds > 0 || ward._count.admissions > 0) {
      throw new ConflictException(
        'Remove the beds and move admission history before deleting this ward',
      );
    }

    await this.prisma.ward.delete({ where: { id } });

    return { id, success: true };
  }

  async addBed(wardId: string, dto: CreateBedDto) {
    const ward = await this.prisma.ward.findUnique({
      where: { id: wardId },
      select: { id: true },
    });

    if (!ward) {
      throw new NotFoundException('Ward not found');
    }

    const label = normalizeLabel(dto.label);
    await this.ensureBedLabelAvailable(wardId, label);

    const bed = await this.prisma.bed.create({
      data: {
        wardId,
        label,
        notes: cleanOptionalText(dto.notes),
      },
      select: { id: true, label: true, notes: true, isActive: true },
    });

    return { ...bed, occupant: null };
  }

  async updateBed(id: string, dto: UpdateBedDto) {
    const existing = await this.prisma.bed.findUnique({
      where: { id },
      select: {
        id: true,
        wardId: true,
        label: true,
        ward: { select: { name: true } },
        admissions: {
          where: { status: OPEN_ADMISSION_STATUS },
          select: { id: true },
          take: 1,
        },
      },
    });

    if (!existing) {
      throw new NotFoundException('Bed not found');
    }

    if (dto.isActive === false && existing.admissions.length > 0) {
      throw new ConflictException(
        'Move the patient to another bed before closing this bed',
      );
    }

    const data: Prisma.BedUncheckedUpdateInput = {};
    let nextLabel: string | null = null;

    if (dto.label !== undefined) {
      const label = normalizeLabel(dto.label);
      await this.ensureBedLabelAvailable(existing.wardId, label, id);
      data.label = label;
      nextLabel = label;
    }

    if (dto.notes !== undefined) data.notes = cleanOptionalText(dto.notes);
    if (dto.isActive !== undefined) data.isActive = dto.isActive;

    if (Object.keys(data).length === 0) {
      throw new BadRequestException('No bed changes were supplied');
    }

    const bed = await this.prisma.bed.update({
      where: { id },
      data,
      select: { id: true, label: true, notes: true, isActive: true },
    });

    if (nextLabel) {
      await this.prisma.admission.updateMany({
        where: { bedId: id, status: OPEN_ADMISSION_STATUS },
        data: { roomNumber: `${existing.ward.name} · ${nextLabel}` },
      });
    }

    return { ...bed, occupant: null };
  }

  async removeBed(id: string) {
    const bed = await this.prisma.bed.findUnique({
      where: { id },
      select: { id: true, _count: { select: { admissions: true } } },
    });

    if (!bed) {
      throw new NotFoundException('Bed not found');
    }

    if (bed._count.admissions > 0) {
      throw new ConflictException(
        'This bed has admission history and cannot be deleted',
      );
    }

    await this.prisma.bed.delete({ where: { id } });

    return { id, success: true };
  }

  private async findWard(id: string) {
    const ward = await this.prisma.ward.findUnique({
      where: { id },
      select: wardSelect,
    });

    if (!ward) {
      throw new NotFoundException('Ward not found');
    }

    return this.serializeWard(ward);
  }

  private async ensureWardNameAvailable(name: string, excludeId?: string) {
    const existing = await this.prisma.ward.findFirst({
      where: {
        name: { equals: name, mode: 'insensitive' },
        ...(excludeId ? { NOT: { id: excludeId } } : {}),
      },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException('A ward with this name already exists');
    }
  }

  private async ensureBedLabelAvailable(
    wardId: string,
    label: string,
    excludeId?: string,
  ) {
    const existing = await this.prisma.bed.findFirst({
      where: {
        wardId,
        label: { equals: label, mode: 'insensitive' },
        ...(excludeId ? { NOT: { id: excludeId } } : {}),
      },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException(
        'A bed with this label already exists in the ward',
      );
    }
  }

  private serializeDetail(admission: AdmissionDetailRecord) {
    return {
      ...this.serializeAdmission(admission),
      transfers: admission.transfers.map((transfer) => ({
        id: transfer.id,
        fromWardName: transfer.fromWardName,
        fromBedLabel: transfer.fromBedLabel,
        toWardName: transfer.toWardName,
        toBedLabel: transfer.toBedLabel,
        reason: transfer.reason,
        transferredAt: transfer.transferredAt.toISOString(),
      })),
      observations: admission.observations.map((observation) => ({
        id: observation.id,
        note: observation.note,
        recordedAt: observation.recordedAt.toISOString(),
        recordedByName: observation.recordedBy
          ? formatUserName(observation.recordedBy)
          : 'System',
        recordedByAvatarUrl: observation.recordedBy?.avatarUrl ?? null,
      })),
    };
  }

  private serializeAdmission(admission: AdmissionBaseRecord) {
    return {
      id: admission.id,
      status: admission.status,
      statusLabel:
        ADMISSION_STATUS_LABELS[admission.status] ??
        humanizeStatus(admission.status),
      roomNumber: admission.roomNumber,
      admissionDate: admission.admissionDate.toISOString(),
      expectedDischargeDate:
        admission.expectedDischargeDate?.toISOString() ?? null,
      dischargeDate: admission.dischargeDate?.toISOString() ?? null,
      dischargeSummary: admission.dischargeSummary,
      billingAmount:
        admission.billingAmount === null
          ? null
          : Number(admission.billingAmount),
      stayDays: calculateStayDays(
        admission.admissionDate,
        admission.dischargeDate ?? new Date(),
      ),
      reason: admission.reason,
      notes: admission.notes,
      patient: this.serializePatient(admission.patient),
      ward: admission.ward
        ? {
            id: admission.ward.id,
            name: admission.ward.name,
            type: admission.ward.type,
            typeLabel:
              WARD_TYPE_LABELS[admission.ward.type] ??
              humanizeStatus(admission.ward.type),
            floor: admission.ward.floor,
            dailyRate: Number(admission.ward.dailyRate),
          }
        : null,
      bed: admission.bed
        ? { id: admission.bed.id, label: admission.bed.label }
        : null,
      doctor: admission.doctor
        ? {
            id: admission.doctor.id,
            fullName: formatDoctorName(
              admission.doctor.firstName,
              admission.doctor.lastName,
              admission.doctor.user.email,
            ),
            avatarUrl: admission.doctor.user.avatarUrl,
            specialization: admission.doctor.specialization,
            department: admission.doctor.department.name,
          }
        : null,
    };
  }

  private serializeWard(ward: WardRecord) {
    const beds = ward.beds.map((bed) => {
      const occupant = bed.admissions[0];

      return {
        id: bed.id,
        label: bed.label,
        notes: bed.notes,
        isActive: bed.isActive,
        status: !bed.isActive
          ? 'INACTIVE'
          : occupant
            ? 'OCCUPIED'
            : 'AVAILABLE',
        occupant: occupant
          ? {
              admissionId: occupant.id,
              patient: this.serializePatient(occupant.patient),
            }
          : null,
      };
    });

    return {
      id: ward.id,
      name: ward.name,
      type: ward.type,
      typeLabel:
        WARD_TYPE_LABELS[ward.type] ?? humanizeStatus(ward.type),
      floor: ward.floor,
      description: ward.description,
      dailyRate: Number(ward.dailyRate),
      isActive: ward.isActive,
      bedCount: beds.filter((bed) => bed.isActive).length,
      occupiedBeds: beds.filter((bed) => bed.status === 'OCCUPIED').length,
      beds,
      createdAt: ward.createdAt.toISOString(),
      updatedAt: ward.updatedAt.toISOString(),
    };
  }

  private serializePatient(patient: {
    id: string;
    firstName: string;
    lastName: string;
    dateOfBirth: Date;
    gender: string;
    phone: string;
    photoUrl: string | null;
  }) {
    return {
      id: patient.id,
      firstName: patient.firstName,
      lastName: patient.lastName,
      fullName: `${patient.firstName} ${patient.lastName}`.trim(),
      dateOfBirth: patient.dateOfBirth.toISOString(),
      age: calculateAge(patient.dateOfBirth),
      gender: patient.gender,
      phone: patient.phone,
      photoUrl: patient.photoUrl,
    };
  }
}

function normalizeLabel(value: string) {
  return value.trim().replace(/\s+/g, ' ');
}

function cleanOptionalText(value: string | null | undefined) {
  if (!value) return null;

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function formatUserName(user: {
  firstName: string | null;
  lastName: string | null;
  email: string;
}) {
  const name = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  return name || user.email;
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

function addDays(date: Date, amount: number) {
  const value = new Date(date);
  value.setDate(value.getDate() + amount);
  return value;
}

function calculateStayDays(admissionDate: Date, endDate: Date) {
  const milliseconds = endDate.getTime() - admissionDate.getTime();
  return Math.max(1, Math.ceil(milliseconds / 86_400_000));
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
