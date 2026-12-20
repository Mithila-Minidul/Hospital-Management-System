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
  ACTIVE_LAB_STATUSES,
  LAB_CATEGORY_LABELS,
  LAB_OVERDUE_HOURS,
  LAB_PRIORITY_LABELS,
  LAB_SAMPLE_TYPE_LABELS,
  LAB_STATUS_LABELS,
  type LabStatus,
} from './laboratory.constants';
import type { CancelLabTestDto } from './dto/cancel-lab-test.dto';
import type { CollectLabTestDto } from './dto/collect-lab-test.dto';
import type { CreateLabCatalogDto, UpdateLabCatalogDto } from './dto/lab-catalog.dto';
import type { CreateLabTestDto } from './dto/create-lab-test.dto';
import type { EnterLabResultDto } from './dto/enter-lab-result.dto';
import type { LabTestQueryDto } from './dto/lab-test-query.dto';
import type { UpdateLabTestDto } from './dto/update-lab-test.dto';

const patientSelect = {
  id: true,
  firstName: true,
  lastName: true,
  dateOfBirth: true,
  gender: true,
  phone: true,
  photoUrl: true,
} satisfies Prisma.PatientSelect;

const doctorSelect = {
  id: true,
  firstName: true,
  lastName: true,
  specialization: true,
  user: { select: { email: true, avatarUrl: true } },
  department: { select: { name: true } },
} satisfies Prisma.DoctorSelect;

const testSelect = {
  id: true,
  patientId: true,
  doctorId: true,
  catalogId: true,
  testName: true,
  category: true,
  sampleType: true,
  priority: true,
  status: true,
  notes: true,
  resultData: true,
  resultSummary: true,
  referenceRange: true,
  price: true,
  collectedAt: true,
  resultedAt: true,
  verifiedAt: true,
  cancelReason: true,
  cancelledAt: true,
  createdAt: true,
  updatedAt: true,
  patient: { select: patientSelect },
  doctor: { select: doctorSelect },
  catalog: { select: { id: true, name: true } },
  verifiedBy: {
    select: { id: true, firstName: true, lastName: true, email: true, avatarUrl: true },
  },
} satisfies Prisma.LabTestSelect;

const catalogSelect = {
  id: true,
  name: true,
  category: true,
  sampleType: true,
  price: true,
  turnaroundHours: true,
  referenceRange: true,
  description: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { tests: true } },
} satisfies Prisma.LabTestCatalogSelect;

type TestRecord = Prisma.LabTestGetPayload<{ select: typeof testSelect }>;
type CatalogRecord = Prisma.LabTestCatalogGetPayload<{
  select: typeof catalogSelect;
}>;
type WorkflowRecord = Prisma.LabTestGetPayload<{
  select: {
    id: true;
    status: true;
    sampleType: true;
    notes: true;
    referenceRange: true;
    collectedAt: true;
    createdAt: true;
  };
}>;

const RESULT_ENTRY_STATUSES: LabStatus[] = [
  'COLLECTED',
  'IN_PROGRESS',
  'COMPLETED',
];

@Injectable()
export class LaboratoryService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: LabTestQueryDto) {
    const pagination = getPagination(query);
    const searchTerms = (query.search ?? '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 5);

    const where: Prisma.LabTestWhereInput = {};

    if (query.status) where.status = query.status;
    if (query.priority) where.priority = query.priority;
    if (query.category) where.category = query.category;
    if (query.patientId) where.patientId = query.patientId;
    if (query.doctorId) where.doctorId = query.doctorId;
    if (query.catalogId) where.catalogId = query.catalogId;

    if (searchTerms.length > 0) {
      where.AND = searchTerms.map((term) => ({
        OR: [
          { testName: { contains: term, mode: 'insensitive' } },
          { catalog: { name: { contains: term, mode: 'insensitive' } } },
          { patient: { firstName: { contains: term, mode: 'insensitive' } } },
          { patient: { lastName: { contains: term, mode: 'insensitive' } } },
          { patient: { phone: { contains: term } } },
          { doctor: { firstName: { contains: term, mode: 'insensitive' } } },
          { doctor: { lastName: { contains: term, mode: 'insensitive' } } },
        ],
      }));
    }

    const sortBy = query.sortBy === 'testName' ? 'testName' : 'createdAt';
    const sortOrder: Prisma.SortOrder = query.sortBy
      ? query.sortOrder === 'asc'
        ? 'asc'
        : 'desc'
      : 'desc';

    const [total, tests] = await Promise.all([
      this.prisma.labTest.count({ where }),
      this.prisma.labTest.findMany({
        where,
        orderBy:
          sortBy === 'testName'
            ? [{ testName: sortOrder }, { createdAt: 'desc' }]
            : [{ createdAt: sortOrder }],
        skip: pagination.skip,
        take: pagination.take,
        select: testSelect,
      }),
    ]);

    return buildPaginatedResult(
      tests.map((test) => this.serializeTest(test)),
      total,
      pagination,
    );
  }

  async findOne(id: string) {
    const test = await this.prisma.labTest.findUnique({
      where: { id },
      select: testSelect,
    });

    if (!test) {
      throw new NotFoundException('Laboratory order not found');
    }

    return this.serializeTest(test);
  }

  async getSummary() {
    const now = new Date();
    const todayStart = startOfDay(now);
    const tomorrow = addDays(todayStart, 1);
    const overdueBefore = new Date(
      now.getTime() - LAB_OVERDUE_HOURS * 60 * 60 * 1000,
    );
    const activeWhere: Prisma.LabTestWhereInput = {
      status: { in: [...ACTIVE_LAB_STATUSES] },
    };

    const [
      statusGroups,
      releasedToday,
      stat,
      urgent,
      overdue,
      catalogSize,
    ] = await Promise.all([
      this.prisma.labTest.groupBy({
        by: ['status'],
        _count: { _all: true },
        where: activeWhere,
      }),
      this.prisma.labTest.count({
        where: {
          status: 'VERIFIED',
          verifiedAt: { gte: todayStart, lt: tomorrow },
        },
      }),
      this.prisma.labTest.count({
        where: { ...activeWhere, priority: 'STAT' },
      }),
      this.prisma.labTest.count({
        where: { ...activeWhere, priority: 'URGENT' },
      }),
      this.prisma.labTest.count({
        where: { ...activeWhere, createdAt: { lt: overdueBefore } },
      }),
      this.prisma.labTestCatalog.count({ where: { isActive: true } }),
    ]);

    const counts = new Map(
      statusGroups.map((entry) => [entry.status, entry._count._all]),
    );
    const requested = counts.get('REQUESTED') ?? 0;
    const collected = counts.get('COLLECTED') ?? 0;
    const inProgress = counts.get('IN_PROGRESS') ?? 0;
    const awaitingVerification = counts.get('COMPLETED') ?? 0;

    return {
      active: requested + collected + inProgress + awaitingVerification,
      requested,
      collected,
      inProgress,
      awaitingVerification,
      releasedToday,
      stat,
      urgent,
      overdue,
      catalogSize,
    };
  }

  async getWorklist() {
    const now = new Date();
    const todayStart = startOfDay(now);
    const tomorrow = addDays(todayStart, 1);

    const [summary, active, released] = await Promise.all([
      this.getSummary(),
      this.prisma.labTest.findMany({
        where: { status: { in: [...ACTIVE_LAB_STATUSES] } },
        orderBy: [{ createdAt: 'asc' }],
        take: 200,
        select: testSelect,
      }),
      this.prisma.labTest.findMany({
        where: {
          status: 'VERIFIED',
          verifiedAt: { gte: todayStart, lt: tomorrow },
        },
        orderBy: { verifiedAt: 'desc' },
        take: 12,
        select: testSelect,
      }),
    ]);

    return {
      summary,
      items: active.map((test) => this.serializeTest(test)),
      released: released.map((test) => this.serializeTest(test)),
    };
  }

  async create(dto: CreateLabTestDto) {
    const [patient, doctor] = await Promise.all([
      this.prisma.patient.findUnique({
        where: { id: dto.patientId },
        select: { id: true },
      }),
      this.prisma.doctor.findUnique({
        where: { id: dto.doctorId },
        select: { id: true },
      }),
    ]);

    if (!patient) {
      throw new BadRequestException('Select a valid patient');
    }

    if (!doctor) {
      throw new BadRequestException('Select a valid ordering doctor');
    }

    let catalog: {
      id: string;
      name: string;
      category: string;
      sampleType: string;
      price: Prisma.Decimal;
      referenceRange: string | null;
      isActive: boolean;
    } | null = null;

    if (dto.catalogId) {
      catalog = await this.prisma.labTestCatalog.findUnique({
        where: { id: dto.catalogId },
        select: {
          id: true,
          name: true,
          category: true,
          sampleType: true,
          price: true,
          referenceRange: true,
          isActive: true,
        },
      });

      if (!catalog || !catalog.isActive) {
        throw new BadRequestException(
          'Select an active test from the laboratory catalogue',
        );
      }
    }

    const testName = normalizeLabel(dto.testName ?? catalog?.name ?? '');

    if (!testName) {
      throw new BadRequestException('Select a test or enter a test name');
    }

    const test = await this.prisma.labTest.create({
      data: {
        patientId: dto.patientId,
        doctorId: dto.doctorId,
        catalogId: catalog?.id ?? null,
        testName,
        category: dto.category ?? catalog?.category ?? 'HAEMATOLOGY',
        sampleType: dto.sampleType ?? catalog?.sampleType ?? 'BLOOD',
        priority: dto.priority ?? 'ROUTINE',
        status: 'REQUESTED',
        notes: cleanOptionalText(dto.notes),
        price: dto.price ?? (catalog ? Number(catalog.price) : 0),
        referenceRange:
          cleanOptionalText(dto.referenceRange) ??
          catalog?.referenceRange ??
          null,
      },
      select: testSelect,
    });

    return this.serializeTest(test);
  }

  async update(id: string, dto: UpdateLabTestDto) {
    const existing = await this.loadForWorkflow(id);

    if (existing.status === 'VERIFIED' || existing.status === 'CANCELLED') {
      throw new ConflictException('This laboratory order is closed');
    }

    const data: Prisma.LabTestUncheckedUpdateInput = {};

    if (dto.doctorId !== undefined) {
      const doctor = await this.prisma.doctor.findUnique({
        where: { id: dto.doctorId },
        select: { id: true },
      });

      if (!doctor) {
        throw new BadRequestException('Select a valid ordering doctor');
      }

      data.doctorId = dto.doctorId;
    }

    if (dto.priority !== undefined) data.priority = dto.priority;
    if (dto.sampleType !== undefined) data.sampleType = dto.sampleType;
    if (dto.notes !== undefined) data.notes = cleanOptionalText(dto.notes);
    if (dto.referenceRange !== undefined) {
      data.referenceRange = cleanOptionalText(dto.referenceRange);
    }

    if (Object.keys(data).length === 0) {
      throw new BadRequestException('No laboratory order changes were supplied');
    }

    const test = await this.prisma.labTest.update({
      where: { id },
      data,
      select: testSelect,
    });

    return this.serializeTest(test);
  }

  async collect(id: string, dto: CollectLabTestDto) {
    const existing = await this.loadForWorkflow(id);

    if (existing.status !== 'REQUESTED') {
      throw new ConflictException(
        'This sample has already been collected or the order is closed',
      );
    }

    const data: Prisma.LabTestUncheckedUpdateInput = {
      status: 'COLLECTED',
      collectedAt: new Date(),
    };

    if (dto.sampleType !== undefined) data.sampleType = dto.sampleType;
    if (dto.notes !== undefined) data.notes = cleanOptionalText(dto.notes);

    const test = await this.prisma.labTest.update({
      where: { id },
      data,
      select: testSelect,
    });

    return this.serializeTest(test);
  }

  async startProcessing(id: string) {
    const existing = await this.loadForWorkflow(id);

    if (existing.status !== 'COLLECTED') {
      throw new ConflictException(
        'Collect the sample before starting the analysis',
      );
    }

    const test = await this.prisma.labTest.update({
      where: { id },
      data: {
        status: 'IN_PROGRESS',
        collectedAt: existing.collectedAt ?? new Date(),
      },
      select: testSelect,
    });

    return this.serializeTest(test);
  }

  async enterResult(id: string, dto: EnterLabResultDto) {
    const existing = await this.loadForWorkflow(id);

    if (!RESULT_ENTRY_STATUSES.includes(existing.status as LabStatus)) {
      throw new ConflictException(
        'Collect the sample before entering a result',
      );
    }

    const resultSummary = dto.resultSummary.trim();

    if (!resultSummary) {
      throw new BadRequestException('Enter a result summary');
    }

    const now = new Date();
    const test = await this.prisma.labTest.update({
      where: { id },
      data: {
        status: 'COMPLETED',
        resultSummary,
        resultData: cleanOptionalText(dto.resultData),
        referenceRange:
          cleanOptionalText(dto.referenceRange) ?? existing.referenceRange,
        notes:
          dto.notes !== undefined
            ? cleanOptionalText(dto.notes)
            : existing.notes,
        collectedAt: existing.collectedAt ?? now,
        resultedAt: now,
      },
      select: testSelect,
    });

    return this.serializeTest(test);
  }

  async verify(id: string, userId: string) {
    const existing = await this.loadForWorkflow(id);

    if (existing.status !== 'COMPLETED') {
      throw new ConflictException(
        'Only a result awaiting verification can be released',
      );
    }

    const test = await this.prisma.labTest.update({
      where: { id },
      data: {
        status: 'VERIFIED',
        verifiedAt: new Date(),
        verifiedById: userId,
      },
      select: testSelect,
    });

    return this.serializeTest(test);
  }

  async cancel(id: string, dto: CancelLabTestDto) {
    const existing = await this.loadForWorkflow(id);

    if (existing.status === 'VERIFIED') {
      throw new ConflictException('A released result cannot be cancelled');
    }

    if (existing.status === 'CANCELLED') {
      throw new ConflictException('This laboratory order is already cancelled');
    }

    const reason = dto.reason.trim();

    if (!reason) {
      throw new BadRequestException('Enter a cancellation reason');
    }

    const test = await this.prisma.labTest.update({
      where: { id },
      data: {
        status: 'CANCELLED',
        cancelReason: reason,
        cancelledAt: new Date(),
      },
      select: testSelect,
    });

    return this.serializeTest(test);
  }

  async listCatalog() {
    const entries = await this.prisma.labTestCatalog.findMany({
      orderBy: [{ isActive: 'desc' }, { category: 'asc' }, { name: 'asc' }],
      select: catalogSelect,
    });

    return { items: entries.map((entry) => this.serializeCatalog(entry)) };
  }

  async createCatalog(dto: CreateLabCatalogDto) {
    const name = normalizeLabel(dto.name);
    await this.ensureCatalogNameAvailable(name);

    const entry = await this.prisma.labTestCatalog.create({
      data: {
        name,
        category: dto.category,
        sampleType: dto.sampleType,
        price: dto.price ?? 0,
        turnaroundHours: dto.turnaroundHours ?? 24,
        referenceRange: cleanOptionalText(dto.referenceRange),
        description: cleanOptionalText(dto.description),
      },
      select: catalogSelect,
    });

    return this.serializeCatalog(entry);
  }

  async updateCatalog(id: string, dto: UpdateLabCatalogDto) {
    const existing = await this.prisma.labTestCatalog.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('Laboratory test not found');
    }

    const data: Prisma.LabTestCatalogUncheckedUpdateInput = {};

    if (dto.name !== undefined) {
      const name = normalizeLabel(dto.name);
      await this.ensureCatalogNameAvailable(name, id);
      data.name = name;
    }

    if (dto.category !== undefined) data.category = dto.category;
    if (dto.sampleType !== undefined) data.sampleType = dto.sampleType;
    if (dto.price !== undefined) data.price = dto.price;
    if (dto.turnaroundHours !== undefined) {
      data.turnaroundHours = dto.turnaroundHours;
    }
    if (dto.referenceRange !== undefined) {
      data.referenceRange = cleanOptionalText(dto.referenceRange);
    }
    if (dto.description !== undefined) {
      data.description = cleanOptionalText(dto.description);
    }
    if (dto.isActive !== undefined) data.isActive = dto.isActive;

    if (Object.keys(data).length === 0) {
      throw new BadRequestException('No catalogue changes were supplied');
    }

    const entry = await this.prisma.labTestCatalog.update({
      where: { id },
      data,
      select: catalogSelect,
    });

    return this.serializeCatalog(entry);
  }

  async removeCatalog(id: string) {
    const entry = await this.prisma.labTestCatalog.findUnique({
      where: { id },
      select: { id: true, _count: { select: { tests: true } } },
    });

    if (!entry) {
      throw new NotFoundException('Laboratory test not found');
    }

    if (entry._count.tests > 0) {
      throw new ConflictException(
        'This test has orders against it. Deactivate it instead of deleting it.',
      );
    }

    await this.prisma.labTestCatalog.delete({ where: { id } });

    return { id, success: true };
  }

  private async loadForWorkflow(id: string) {
    const test = await this.prisma.labTest.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        sampleType: true,
        notes: true,
        referenceRange: true,
        collectedAt: true,
        createdAt: true,
      },
    });

    if (!test) {
      throw new NotFoundException('Laboratory order not found');
    }

    return test as WorkflowRecord;
  }

  private async ensureCatalogNameAvailable(name: string, excludeId?: string) {
    const existing = await this.prisma.labTestCatalog.findFirst({
      where: {
        name: { equals: name, mode: 'insensitive' },
        ...(excludeId ? { NOT: { id: excludeId } } : {}),
      },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException(
        'A laboratory test with this name already exists',
      );
    }
  }

  private serializeTest(test: TestRecord) {
    return {
      id: test.id,
      testName: test.testName,
      category: test.category,
      categoryLabel:
        LAB_CATEGORY_LABELS[test.category] ?? humanizeStatus(test.category),
      sampleType: test.sampleType,
      sampleTypeLabel:
        LAB_SAMPLE_TYPE_LABELS[test.sampleType] ?? humanizeStatus(test.sampleType),
      priority: test.priority,
      priorityLabel:
        LAB_PRIORITY_LABELS[test.priority] ?? humanizeStatus(test.priority),
      status: test.status,
      statusLabel:
        LAB_STATUS_LABELS[test.status] ?? humanizeStatus(test.status),
      notes: test.notes,
      resultSummary: test.resultSummary,
      resultData: test.resultData,
      referenceRange: test.referenceRange,
      price: Number(test.price),
      collectedAt: test.collectedAt?.toISOString() ?? null,
      resultedAt: test.resultedAt?.toISOString() ?? null,
      verifiedAt: test.verifiedAt?.toISOString() ?? null,
      cancelledAt: test.cancelledAt?.toISOString() ?? null,
      cancelReason: test.cancelReason,
      createdAt: test.createdAt.toISOString(),
      updatedAt: test.updatedAt.toISOString(),
      patient: this.serializePatient(test.patient),
      doctor: {
        id: test.doctor.id,
        fullName: formatDoctorName(
          test.doctor.firstName,
          test.doctor.lastName,
          test.doctor.user.email,
        ),
        avatarUrl: test.doctor.user.avatarUrl,
        specialization: test.doctor.specialization,
        department: test.doctor.department.name,
      },
      catalog: test.catalog
        ? { id: test.catalog.id, name: test.catalog.name }
        : null,
      verifiedBy: test.verifiedBy
        ? formatUserName(test.verifiedBy)
        : null,
      verifiedByAvatarUrl: test.verifiedBy?.avatarUrl ?? null,
    };
  }

  private serializeCatalog(entry: CatalogRecord) {
    return {
      id: entry.id,
      name: entry.name,
      category: entry.category,
      categoryLabel:
        LAB_CATEGORY_LABELS[entry.category] ?? humanizeStatus(entry.category),
      sampleType: entry.sampleType,
      sampleTypeLabel:
        LAB_SAMPLE_TYPE_LABELS[entry.sampleType] ??
        humanizeStatus(entry.sampleType),
      price: Number(entry.price),
      turnaroundHours: entry.turnaroundHours,
      referenceRange: entry.referenceRange,
      description: entry.description,
      isActive: entry.isActive,
      testCount: entry._count.tests,
      createdAt: entry.createdAt.toISOString(),
      updatedAt: entry.updatedAt.toISOString(),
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

function humanizeStatus(status: string) {
  return status
    .toLowerCase()
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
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

function calculateAge(dateOfBirth: Date) {
  const now = new Date();
  let age = now.getFullYear() - dateOfBirth.getFullYear();
  const month = now.getMonth() - dateOfBirth.getMonth();

  if (month < 0 || (month === 0 && now.getDate() < dateOfBirth.getDate())) {
    age -= 1;
  }

  return Math.max(0, age);
}
