import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { formatDoctorName } from '../common/format/person-name';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateDepartmentDto } from './dto/create-department.dto';
import type { UpdateDepartmentDto } from './dto/update-department.dto';

const departmentSummarySelect = {
  id: true,
  name: true,
  description: true,
  location: true,
  phone: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: {
      doctors: true,
      employees: true,
    },
  },
} satisfies Prisma.DepartmentSelect;

type DepartmentSummaryRecord = Prisma.DepartmentGetPayload<{
  select: typeof departmentSummarySelect;
}>;

@Injectable()
export class DepartmentsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    const departments = await this.prisma.department.findMany({
      orderBy: [{ name: 'asc' }],
      select: departmentSummarySelect,
    });

    return {
      items: departments.map((department) =>
        this.serializeDepartment(department),
      ),
    };
  }

  async findOne(id: string) {
    const department = await this.prisma.department.findUnique({
      where: { id },
      select: {
        ...departmentSummarySelect,
        doctors: {
          orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
          select: {
            id: true,
            firstName: true,
            lastName: true,
            specialization: true,
            user: { select: { email: true, status: true, avatarUrl: true } },
          },
        },
      },
    });

    if (!department) {
      throw new NotFoundException('Department not found');
    }

    const { doctors, ...summary } = department;

    return {
      ...this.serializeDepartment(summary),
      doctors: doctors.map((doctor) => ({
        id: doctor.id,
        name: formatDoctorName(
          doctor.firstName,
          doctor.lastName,
          doctor.user.email,
        ),
        email: doctor.user.email,
        avatarUrl: doctor.user.avatarUrl,
        status: doctor.user.status,
        specialization: doctor.specialization,
      })),
    };
  }

  async create(dto: CreateDepartmentDto) {
    const name = normalizeName(dto.name);
    await this.ensureNameAvailable(name);

    const department = await this.prisma.department.create({
      data: {
        name,
        description: dto.description ?? null,
        location: dto.location ?? null,
        phone: dto.phone ?? null,
      },
      select: { id: true },
    });

    return this.findSummary(department.id);
  }

  async update(id: string, dto: UpdateDepartmentDto) {
    const existing = await this.prisma.department.findUnique({
      where: { id },
      select: { id: true, name: true },
    });

    if (!existing) {
      throw new NotFoundException('Department not found');
    }

    const data: Prisma.DepartmentUpdateInput = {};

    if (dto.name !== undefined) {
      const name = normalizeName(dto.name);
      await this.ensureNameAvailable(name, id);
      data.name = name;
    }

    if (dto.description !== undefined) {
      data.description = cleanOptionalText(dto.description);
    }

    if (dto.location !== undefined) {
      data.location = cleanOptionalText(dto.location);
    }

    if (dto.phone !== undefined) {
      data.phone = cleanOptionalText(dto.phone);
    }

    if (Object.keys(data).length === 0) {
      throw new BadRequestException('No department changes were supplied');
    }

    await this.prisma.department.update({ where: { id }, data });

    return this.findSummary(id);
  }

  async remove(id: string) {
    const department = await this.prisma.department.findUnique({
      where: { id },
      select: {
        id: true,
        _count: { select: { doctors: true, employees: true } },
      },
    });

    if (!department) {
      throw new NotFoundException('Department not found');
    }

    if (department._count.doctors > 0 || department._count.employees > 0) {
      throw new ConflictException(
        'Move doctors and employees to another department before removing this department',
      );
    }

    await this.prisma.department.delete({ where: { id } });

    return { id, success: true };
  }

  private async findSummary(id: string) {
    const department = await this.prisma.department.findUnique({
      where: { id },
      select: departmentSummarySelect,
    });

    if (!department) {
      throw new NotFoundException('Department not found');
    }

    return this.serializeDepartment(department);
  }

  private async ensureNameAvailable(name: string, excludeId?: string) {
    const existing = await this.prisma.department.findFirst({
      where: {
        name: { equals: name, mode: 'insensitive' },
        ...(excludeId ? { NOT: { id: excludeId } } : {}),
      },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException('A department with this name already exists');
    }
  }

  private serializeDepartment(department: DepartmentSummaryRecord) {
    return {
      id: department.id,
      name: department.name,
      description: department.description,
      location: department.location,
      phone: department.phone,
      doctorCount: department._count.doctors,
      employeeCount: department._count.employees,
      createdAt: department.createdAt.toISOString(),
      updatedAt: department.updatedAt.toISOString(),
    };
  }
}

function normalizeName(value: string) {
  return value.trim().replace(/\s+/g, ' ');
}

function cleanOptionalText(value: string | null) {
  if (value === null) return null;

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}
