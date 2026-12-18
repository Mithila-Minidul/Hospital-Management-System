import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import { formatDoctorName } from '../common/format/person-name';
import { CloudinaryService, type ImageUpload } from '../cloudinary/cloudinary.service';
import {
  buildPaginatedResult,
  getPagination,
} from '../common/pagination/pagination';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  DOCTOR_DAY_NAMES,
  type DoctorSortField,
  DOCTOR_SORT_FIELDS,
} from './doctors.constants';
import type { CreateDoctorDto } from './dto/create-doctor.dto';
import type { CreateDoctorScheduleDto } from './dto/create-doctor-schedule.dto';
import type { DoctorQueryDto } from './dto/doctor-query.dto';
import type { UpdateDoctorDto } from './dto/update-doctor.dto';
import type { UpdateDoctorScheduleDto } from './dto/update-doctor-schedule.dto';

const doctorBaseSelect = {
  id: true,
  firstName: true,
  lastName: true,
  phone: true,
  specialization: true,
  licenseNumber: true,
  consultationFee: true,
  bio: true,
  createdAt: true,
  updatedAt: true,
  department: {
    select: { id: true, name: true },
  },
  user: {
    select: { email: true, status: true, avatarUrl: true, gender: true },
  },
  _count: {
    select: {
      schedules: true,
      appointments: true,
      medicalRecords: true,
    },
  },
} satisfies Prisma.DoctorSelect;

const scheduleSelect = {
  id: true,
  doctorId: true,
  dayOfWeek: true,
  startTime: true,
  endTime: true,
  slotMinutes: true,
  room: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.DoctorScheduleSelect;

type DoctorBaseRecord = Prisma.DoctorGetPayload<{
  select: typeof doctorBaseSelect;
}>;

type ScheduleRecord = Prisma.DoctorScheduleGetPayload<{
  select: typeof scheduleSelect;
}>;

@Injectable()
export class DoctorsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinary: CloudinaryService,
  ) {}

  async findAll(query: DoctorQueryDto) {
    const pagination = getPagination(query);
    const searchTerms = (query.search ?? '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 5);

    const where: Prisma.DoctorWhereInput = {};

    if (query.departmentId) {
      where.departmentId = query.departmentId;
    }

    if (query.status) {
      where.user = { status: query.status };
    }

    if (searchTerms.length > 0) {
      where.AND = searchTerms.map((term) => ({
        OR: [
          { firstName: { contains: term, mode: 'insensitive' } },
          { lastName: { contains: term, mode: 'insensitive' } },
          { specialization: { contains: term, mode: 'insensitive' } },
          { licenseNumber: { contains: term, mode: 'insensitive' } },
          { user: { email: { contains: term, mode: 'insensitive' } } },
        ],
      }));
    }

    const sortBy: DoctorSortField = DOCTOR_SORT_FIELDS.includes(query.sortBy)
      ? query.sortBy
      : 'name';
    const sortOrder = query.sortOrder === 'desc' ? 'desc' : 'asc';
    const orderBy: Prisma.DoctorOrderByWithRelationInput[] =
      sortBy === 'createdAt'
        ? [{ createdAt: sortOrder }]
        : [{ firstName: sortOrder }, { lastName: sortOrder }];

    const [total, doctors] = await Promise.all([
      this.prisma.doctor.count({ where }),
      this.prisma.doctor.findMany({
        where,
        orderBy,
        skip: pagination.skip,
        take: pagination.take,
        select: doctorBaseSelect,
      }),
    ]);

    let schedulesByDoctor: Map<string, ScheduleRecord[]> | null = null;

    if (query.withSchedules && doctors.length > 0) {
      const schedules = await this.prisma.doctorSchedule.findMany({
        where: { doctorId: { in: doctors.map((doctor) => doctor.id) } },
        orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
        select: scheduleSelect,
      });

      schedulesByDoctor = new Map();

      for (const schedule of schedules) {
        const current = schedulesByDoctor.get(schedule.doctorId) ?? [];
        current.push(schedule);
        schedulesByDoctor.set(schedule.doctorId, current);
      }
    }

    return buildPaginatedResult(
      doctors.map((doctor) =>
        this.serializeDoctor(
          doctor,
          schedulesByDoctor
            ? (schedulesByDoctor.get(doctor.id) ?? [])
            : undefined,
        ),
      ),
      total,
      pagination,
    );
  }

  async findOne(id: string) {
    const doctor = await this.prisma.doctor.findUnique({
      where: { id },
      select: doctorBaseSelect,
    });

    if (!doctor) {
      throw new NotFoundException('Doctor not found');
    }

    const schedules = await this.prisma.doctorSchedule.findMany({
      where: { doctorId: id },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
      select: scheduleSelect,
    });

    return this.serializeDoctor(doctor, schedules);
  }

  async create(dto: CreateDoctorDto) {
    const email = dto.email.trim().toLowerCase();
    const licenseNumber = dto.licenseNumber.trim();

    const [existingUser, existingLicense, department, doctorRole] =
      await Promise.all([
        this.prisma.user.findUnique({
          where: { email },
          select: { id: true },
        }),
        this.prisma.doctor.findUnique({
          where: { licenseNumber },
          select: { id: true },
        }),
        this.prisma.department.findUnique({
          where: { id: dto.departmentId },
          select: { id: true },
        }),
        this.prisma.role.findUnique({
          where: { name: 'DOCTOR' },
          select: { id: true },
        }),
      ]);

    if (existingUser) {
      throw new ConflictException('A user with this email already exists');
    }

    if (existingLicense) {
      throw new ConflictException(
        'A doctor with this license number already exists',
      );
    }

    if (!department) {
      throw new BadRequestException('Select a valid department');
    }

    if (!doctorRole) {
      throw new InternalServerErrorException(
        'The DOCTOR role is missing from the database',
      );
    }

    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
    });

    const doctor = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          passwordHash,
          status: 'ACTIVE',
          roleId: doctorRole.id,
          firstName: normalizeName(dto.firstName),
          lastName: normalizeName(dto.lastName),
          gender: dto.gender,
        },
        select: { id: true },
      });

      return tx.doctor.create({
        data: {
          userId: user.id,
          departmentId: dto.departmentId,
          firstName: normalizeName(dto.firstName),
          lastName: normalizeName(dto.lastName),
          phone: dto.phone ?? null,
          specialization: dto.specialization.trim(),
          licenseNumber,
          consultationFee: dto.consultationFee ?? 0,
          bio: dto.bio?.trim() || null,
        },
        select: { id: true },
      });
    });

    return this.findOne(doctor.id);
  }

  async update(id: string, dto: UpdateDoctorDto) {
    const existing = await this.prisma.doctor.findUnique({
      where: { id },
      select: {
        id: true,
        userId: true,
        licenseNumber: true,
        user: {
          select: { email: true, status: true },
        },
      },
    });

    if (!existing) {
      throw new NotFoundException('Doctor not found');
    }

    const userData: Prisma.UserUpdateInput = {};
    const doctorData: Prisma.DoctorUpdateInput = {};

    if (dto.email !== undefined) {
      const email = dto.email.trim().toLowerCase();

      if (email !== existing.user.email) {
        const inUse = await this.prisma.user.findFirst({
          where: { email, NOT: { id: existing.userId } },
          select: { id: true },
        });

        if (inUse) {
          throw new ConflictException('A user with this email already exists');
        }

        userData.email = email;
      }
    }

    if (dto.status !== undefined && dto.status !== existing.user.status) {
      userData.status = dto.status;
    }

    if (dto.firstName !== undefined) {
      doctorData.firstName = normalizeName(dto.firstName);
      userData.firstName = normalizeName(dto.firstName);
    }
    if (dto.lastName !== undefined) {
      doctorData.lastName = normalizeName(dto.lastName);
      userData.lastName = normalizeName(dto.lastName);
    }
    if (dto.gender !== undefined) {
      userData.gender = dto.gender;
    }
    if (dto.phone !== undefined) doctorData.phone = dto.phone?.trim() || null;
    if (dto.specialization !== undefined) {
      doctorData.specialization = dto.specialization.trim();
    }
    if (dto.consultationFee !== undefined) {
      doctorData.consultationFee = dto.consultationFee;
    }
    if (dto.bio !== undefined) doctorData.bio = dto.bio?.trim() || null;

    if (dto.licenseNumber !== undefined) {
      const licenseNumber = dto.licenseNumber.trim();

      if (licenseNumber !== existing.licenseNumber) {
        const inUse = await this.prisma.doctor.findFirst({
          where: { licenseNumber, NOT: { id } },
          select: { id: true },
        });

        if (inUse) {
          throw new ConflictException(
            'A doctor with this license number already exists',
          );
        }

        doctorData.licenseNumber = licenseNumber;
      }
    }

    if (dto.departmentId !== undefined) {
      const department = await this.prisma.department.findUnique({
        where: { id: dto.departmentId },
        select: { id: true },
      });

      if (!department) {
        throw new BadRequestException('Select a valid department');
      }

      doctorData.department = { connect: { id: dto.departmentId } };
    }

    if (
      Object.keys(userData).length === 0 &&
      Object.keys(doctorData).length === 0
    ) {
      throw new BadRequestException('No doctor changes were supplied');
    }

    await this.prisma.$transaction(async (tx) => {
      if (Object.keys(userData).length > 0) {
        await tx.user.update({
          where: { id: existing.userId },
          data: userData,
        });
      }

      if (Object.keys(doctorData).length > 0) {
        await tx.doctor.update({ where: { id }, data: doctorData });
      }

      if (userData.status === 'SUSPENDED') {
        await tx.refreshToken.updateMany({
          where: { userId: existing.userId, revoked: false },
          data: { revoked: true },
        });
      }
    });

    return this.findOne(id);
  }

  async updateAvatar(id: string, file?: ImageUpload) {
    const existing = await this.prisma.doctor.findUnique({
      where: { id },
      select: {
        userId: true,
        user: { select: { avatarPublicId: true } },
      },
    });

    if (!existing) {
      throw new NotFoundException('Doctor not found');
    }

    const image = await this.cloudinary.uploadAvatar(file, 'avatars');

    await this.prisma.user.update({
      where: { id: existing.userId },
      data: { avatarUrl: image.url, avatarPublicId: image.publicId },
    });

    await this.cloudinary.deleteImage(existing.user.avatarPublicId);

    return this.findOne(id);
  }

  async removeAvatar(id: string) {
    const existing = await this.prisma.doctor.findUnique({
      where: { id },
      select: {
        userId: true,
        user: { select: { avatarPublicId: true } },
      },
    });

    if (!existing) {
      throw new NotFoundException('Doctor not found');
    }

    await this.prisma.user.update({
      where: { id: existing.userId },
      data: { avatarUrl: null, avatarPublicId: null },
    });

    await this.cloudinary.deleteImage(existing.user.avatarPublicId);

    return this.findOne(id);
  }

  async findSchedules(doctorId: string) {
    await this.ensureDoctorExists(doctorId);

    const schedules = await this.prisma.doctorSchedule.findMany({
      where: { doctorId },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
      select: scheduleSelect,
    });

    return {
      items: schedules.map((schedule) => this.serializeSchedule(schedule)),
    };
  }

  async addSchedule(doctorId: string, dto: CreateDoctorScheduleDto) {
    await this.ensureDoctorExists(doctorId);

    const slotMinutes = dto.slotMinutes ?? 15;
    validateScheduleTimes(dto.startTime, dto.endTime, slotMinutes);
    await this.ensureNoOverlap(
      doctorId,
      dto.dayOfWeek,
      dto.startTime,
      dto.endTime,
    );

    const schedule = await this.prisma.doctorSchedule.create({
      data: {
        doctorId,
        dayOfWeek: dto.dayOfWeek,
        startTime: dto.startTime,
        endTime: dto.endTime,
        slotMinutes,
        room: dto.room ?? null,
        isActive: dto.isActive ?? true,
      },
      select: scheduleSelect,
    });

    return this.serializeSchedule(schedule);
  }

  async updateSchedule(
    doctorId: string,
    scheduleId: string,
    dto: UpdateDoctorScheduleDto,
  ) {
    const existing = await this.prisma.doctorSchedule.findFirst({
      where: { id: scheduleId, doctorId },
      select: scheduleSelect,
    });

    if (!existing) {
      throw new NotFoundException('Schedule block not found');
    }

    const dayOfWeek = dto.dayOfWeek ?? existing.dayOfWeek;
    const startTime = dto.startTime ?? existing.startTime;
    const endTime = dto.endTime ?? existing.endTime;
    const slotMinutes = dto.slotMinutes ?? existing.slotMinutes;

    const data: Prisma.DoctorScheduleUpdateInput = {};

    if (dto.dayOfWeek !== undefined) data.dayOfWeek = dto.dayOfWeek;
    if (dto.startTime !== undefined) data.startTime = dto.startTime;
    if (dto.endTime !== undefined) data.endTime = dto.endTime;
    if (dto.slotMinutes !== undefined) data.slotMinutes = dto.slotMinutes;
    if (dto.room !== undefined) data.room = dto.room;
    if (dto.isActive !== undefined) data.isActive = dto.isActive;

    if (Object.keys(data).length === 0) {
      throw new BadRequestException('No schedule changes were supplied');
    }

    validateScheduleTimes(startTime, endTime, slotMinutes);
    await this.ensureNoOverlap(
      doctorId,
      dayOfWeek,
      startTime,
      endTime,
      scheduleId,
    );

    const schedule = await this.prisma.doctorSchedule.update({
      where: { id: scheduleId },
      data,
      select: scheduleSelect,
    });

    return this.serializeSchedule(schedule);
  }

  async removeSchedule(doctorId: string, scheduleId: string) {
    const schedule = await this.prisma.doctorSchedule.findFirst({
      where: { id: scheduleId, doctorId },
      select: { id: true },
    });

    if (!schedule) {
      throw new NotFoundException('Schedule block not found');
    }

    await this.prisma.doctorSchedule.delete({ where: { id: schedule.id } });

    return { id: schedule.id, success: true };
  }

  private async ensureDoctorExists(doctorId: string) {
    const doctor = await this.prisma.doctor.findUnique({
      where: { id: doctorId },
      select: { id: true },
    });

    if (!doctor) {
      throw new NotFoundException('Doctor not found');
    }
  }

  private async ensureNoOverlap(
    doctorId: string,
    dayOfWeek: number,
    startTime: string,
    endTime: string,
    excludeScheduleId?: string,
  ) {
    const existing = await this.prisma.doctorSchedule.findMany({
      where: {
        doctorId,
        dayOfWeek,
        ...(excludeScheduleId ? { NOT: { id: excludeScheduleId } } : {}),
      },
      select: { startTime: true, endTime: true },
    });

    const overlaps = existing.some(
      (schedule) =>
        startTime < schedule.endTime && endTime > schedule.startTime,
    );

    if (overlaps) {
      throw new ConflictException(
        'This time range overlaps an existing schedule block',
      );
    }
  }

  private serializeDoctor(
    doctor: DoctorBaseRecord,
    schedules?: ScheduleRecord[],
  ) {
    return {
      id: doctor.id,
      firstName: doctor.firstName,
      lastName: doctor.lastName,
      fullName: formatDoctorName(
        doctor.firstName,
        doctor.lastName,
        doctor.user.email,
      ),
      email: doctor.user.email,
      phone: doctor.phone,
      status: doctor.user.status,
      avatarUrl: doctor.user.avatarUrl,
      gender: doctor.user.gender,
      specialization: doctor.specialization,
      licenseNumber: doctor.licenseNumber,
      consultationFee: Number(doctor.consultationFee ?? 0),
      bio: doctor.bio,
      department: doctor.department,
      scheduleCount: doctor._count.schedules,
      appointmentCount: doctor._count.appointments,
      medicalRecordCount: doctor._count.medicalRecords,
      createdAt: doctor.createdAt.toISOString(),
      updatedAt: doctor.updatedAt.toISOString(),
      ...(schedules
        ? {
            schedules: schedules.map((schedule) =>
              this.serializeSchedule(schedule),
            ),
          }
        : {}),
    };
  }

  private serializeSchedule(schedule: ScheduleRecord) {
    return {
      id: schedule.id,
      doctorId: schedule.doctorId,
      dayOfWeek: schedule.dayOfWeek,
      dayName: DOCTOR_DAY_NAMES[schedule.dayOfWeek - 1] ?? 'Day',
      startTime: schedule.startTime,
      endTime: schedule.endTime,
      slotMinutes: schedule.slotMinutes,
      room: schedule.room,
      isActive: schedule.isActive,
      createdAt: schedule.createdAt.toISOString(),
      updatedAt: schedule.updatedAt.toISOString(),
    };
  }
}

function normalizeName(value: string) {
  return value.trim().replace(/\s+/g, ' ');
}

function timeToMinutes(value: string) {
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}

function validateScheduleTimes(
  startTime: string,
  endTime: string,
  slotMinutes: number,
) {
  const start = timeToMinutes(startTime);
  const end = timeToMinutes(endTime);

  if (end <= start) {
    throw new BadRequestException('End time must be after start time');
  }

  if (end - start < slotMinutes) {
    throw new BadRequestException(
      'The schedule block must be at least one appointment slot long',
    );
  }
}
