import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import type { Prisma } from '../../generated/prisma/client';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { formatPersonName } from '../common/format/person-name';
import {
  buildPaginatedResult,
  getPagination,
} from '../common/pagination/pagination';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateUserDto } from './dto/create-user.dto';
import type { ResetUserPasswordDto } from './dto/reset-user-password.dto';
import type { UpdateUserDto } from './dto/update-user.dto';
import type { UserQueryDto } from './dto/user-query.dto';

export const USER_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pending approval',
  ACTIVE: 'Active',
  SUSPENDED: 'Suspended',
};

const userSelect = {
  id: true,
  email: true,
  status: true,
  firstName: true,
  lastName: true,
  gender: true,
  avatarUrl: true,
  createdAt: true,
  updatedAt: true,
  role: { select: { id: true, name: true, description: true } },
  doctorProfile: { select: { id: true } },
  employeeProfile: { select: { id: true } },
} satisfies Prisma.UserSelect;

type UserRecord = Prisma.UserGetPayload<{ select: typeof userSelect }>;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinary: CloudinaryService,
  ) {}

  async findAll(query: UserQueryDto) {
    const pagination = getPagination(query);
    const where: Prisma.UserWhereInput = {};
    const roleName = query.role?.trim().toUpperCase();

    if (query.status) {
      where.status = query.status;
    }

    if (roleName) {
      where.role = { is: { name: roleName } };
    }

    const search = query.search?.trim();
    if (search) {
      const tokens = search.split(/\s+/).filter(Boolean).slice(0, 5);
      where.OR = [
        { email: { contains: search, mode: 'insensitive' } },
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
        ...(tokens.length > 1
          ? [
              {
                AND: tokens.map(
                  (token): Prisma.UserWhereInput => ({
                    OR: [
                      { email: { contains: token, mode: 'insensitive' } },
                      { firstName: { contains: token, mode: 'insensitive' } },
                      { lastName: { contains: token, mode: 'insensitive' } },
                    ],
                  }),
                ),
              },
            ]
          : []),
      ];
    }

    const sortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';
    const sortBy = query.sortBy ?? 'createdAt';
    const orderBy: Prisma.UserOrderByWithRelationInput =
      sortBy === 'email'
        ? { email: sortOrder }
        : sortBy === 'firstName'
          ? { firstName: sortOrder }
          : sortBy === 'status'
            ? { status: sortOrder }
            : { createdAt: sortOrder };

    const [total, users] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        orderBy,
        skip: pagination.skip,
        take: pagination.take,
        select: userSelect,
      }),
    ]);

    return buildPaginatedResult(
      users.map((user) => this.serializeUser(user)),
      total,
      pagination,
    );
  }

  async getSummary() {
    const [total, active, pending, suspended, roles] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { status: 'ACTIVE' } }),
      this.prisma.user.count({ where: { status: 'PENDING' } }),
      this.prisma.user.count({ where: { status: 'SUSPENDED' } }),
      this.prisma.role.count(),
    ]);

    return { total, active, pending, suspended, roles };
  }

  async getRoles() {
    const roles = await this.prisma.role.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        description: true,
        _count: { select: { users: true, permissions: true } },
        permissions: {
          select: { permission: { select: { action: true } } },
        },
      },
    });

    return {
      items: roles.map((role) => ({
        id: role.id,
        name: role.name,
        description: role.description,
        userCount: role._count.users,
        permissionCount: role._count.permissions,
        permissions: role.permissions
          .map((entry) => entry.permission.action)
          .sort(),
        assignable: role.name !== 'UNASSIGNED' && role.name !== 'DOCTOR',
      })),
    };
  }

  async create(dto: CreateUserDto) {
    const email = dto.email.trim().toLowerCase();
    const roleName = dto.roleName.trim().toUpperCase();

    if (roleName === 'UNASSIGNED') {
      throw new BadRequestException(
        'Assign a staff role; UNASSIGNED is reserved for self-registered accounts',
      );
    }

    const [existing, role] = await Promise.all([
      this.prisma.user.findUnique({
        where: { email },
        select: { id: true },
      }),
      this.prisma.role.findUnique({
        where: { name: roleName },
        select: { id: true },
      }),
    ]);

    if (existing) {
      throw new ConflictException('Email is already registered');
    }

    if (!role) {
      throw new BadRequestException('Select a valid role');
    }

    if (roleName === 'DOCTOR') {
      throw new BadRequestException(
        'Doctor accounts must be created from Staff > Doctors so a clinical profile exists',
      );
    }

    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
    });

    const user = await this.prisma.user.create({
      data: {
        email,
        passwordHash,
        status: 'ACTIVE',
        roleId: role.id,
        firstName: dto.firstName.trim(),
        lastName: dto.lastName.trim(),
        gender: dto.gender ?? null,
      },
      select: userSelect,
    });

    return this.serializeUser(user);
  }

  async update(id: string, dto: UpdateUserDto) {
    const existing = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        firstName: true,
        lastName: true,
        gender: true,
        role: { select: { name: true } },
        doctorProfile: { select: { id: true } },
      },
    });

    if (!existing) {
      throw new NotFoundException('User not found');
    }

    const data: Prisma.UserUpdateInput = {};
    const doctorData: Prisma.DoctorUpdateInput = {};

    if (dto.firstName !== undefined && dto.firstName !== existing.firstName) {
      data.firstName = dto.firstName;
      if (existing.doctorProfile) doctorData.firstName = dto.firstName;
    }

    if (dto.lastName !== undefined && dto.lastName !== existing.lastName) {
      data.lastName = dto.lastName;
      if (existing.doctorProfile) doctorData.lastName = dto.lastName;
    }

    if (dto.gender !== undefined && dto.gender !== existing.gender) {
      data.gender = dto.gender;
    }

    if (dto.roleName !== undefined) {
      const nextRoleName = dto.roleName.trim().toUpperCase();

      if (nextRoleName !== existing.role.name) {
        if (nextRoleName === 'UNASSIGNED') {
          throw new BadRequestException(
            'Assign a staff role; UNASSIGNED is reserved for self-registered accounts',
          );
        }

        if (existing.doctorProfile && existing.role.name === 'DOCTOR') {
          throw new BadRequestException(
            'Doctor accounts must keep the DOCTOR role. Manage the doctor profile under Staff > Doctors.',
          );
        }

        if (nextRoleName === 'DOCTOR' && !existing.doctorProfile) {
          throw new BadRequestException(
            'Doctor access requires a clinical profile. Create doctors from Staff > Doctors.',
          );
        }

        const role = await this.prisma.role.findUnique({
          where: { name: nextRoleName },
          select: { id: true },
        });

        if (!role) {
          throw new BadRequestException('Select a valid role');
        }

        if (existing.role.name === 'ADMIN' && existing.status === 'ACTIVE') {
          await this.assertAnotherActiveAdmin(existing.id);
        }

        data.role = { connect: { id: role.id } };
      }
    }

    if (
      Object.keys(data).length === 0 &&
      Object.keys(doctorData).length === 0
    ) {
      throw new BadRequestException('No user changes were supplied');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (existing.doctorProfile && Object.keys(doctorData).length > 0) {
        await tx.doctor.update({
          where: { id: existing.doctorProfile.id },
          data: doctorData,
        });
      }

      return tx.user.update({
        where: { id },
        data,
        select: userSelect,
      });
    });

    return this.serializeUser(updated);
  }

  async updateStatus(
    id: string,
    status: 'ACTIVE' | 'SUSPENDED',
    actorId: string,
  ) {
    const existing = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        role: { select: { name: true } },
      },
    });

    if (!existing) {
      throw new NotFoundException('User not found');
    }

    if (status === 'SUSPENDED') {
      if (id === actorId) {
        throw new BadRequestException('You cannot suspend your own account');
      }

      if (existing.role.name === 'ADMIN' && existing.status === 'ACTIVE') {
        await this.assertAnotherActiveAdmin(id);
      }
    }

    if (status === 'ACTIVE' && existing.role.name === 'UNASSIGNED') {
      throw new BadRequestException(
        'Assign a staff role before activating this account',
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id },
        data: { status },
        select: userSelect,
      });

      if (status === 'SUSPENDED') {
        await tx.refreshToken.updateMany({
          where: { userId: id, revoked: false },
          data: { revoked: true },
        });
      }

      return user;
    });

    return this.serializeUser(updated);
  }

  async remove(id: string, actorId: string) {
    if (id === actorId) {
      throw new BadRequestException('You cannot delete your own account');
    }

    const existing = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        avatarPublicId: true,
        doctorProfile: { select: { id: true } },
        employeeProfile: { select: { id: true } },
      },
    });

    if (!existing) {
      throw new NotFoundException('User not found');
    }

    if (existing.status !== 'SUSPENDED' && existing.status !== 'PENDING') {
      throw new BadRequestException(
        'Suspend the account before deleting it',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      if (existing.doctorProfile) {
        const doctorId = existing.doctorProfile.id;

        // Required doctor relations must be cleared before the profile can go.
        await tx.medicalRecord.deleteMany({ where: { doctorId } });
        await tx.labTest.deleteMany({ where: { doctorId } });
        await tx.appointment.deleteMany({ where: { doctorId } });
        await tx.doctorSchedule.deleteMany({ where: { doctorId } });
      }

      if (existing.employeeProfile) {
        const employeeId = existing.employeeProfile.id;

        await tx.attendance.deleteMany({ where: { employeeId } });
        await tx.leaveRecord.deleteMany({ where: { employeeId } });
      }

      // Audit logs reference the account directly, so they cannot outlive it.
      await tx.auditLog.deleteMany({ where: { userId: id } });
      await tx.user.delete({ where: { id } });
    });

    // The profile photo lives outside the database; remove it after the
    // transaction so a Cloudinary failure cannot leave a half-deleted account.
    await this.cloudinary.deleteImage(existing.avatarPublicId);

    return {
      id,
      message: 'All linked records and the profile photo were removed.',
    };
  }

  async resetPassword(id: string, dto: ResetUserPasswordDto) {
    const existing = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('User not found');
    }

    const passwordHash = await argon2.hash(dto.newPassword, {
      type: argon2.argon2id,
    });

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id },
        data: { passwordHash },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId: id, revoked: false },
        data: { revoked: true },
      }),
    ]);

    return {
      id,
      message:
        'Password reset. The user must sign in again with the new password.',
    };
  }

  private async assertAnotherActiveAdmin(excludeUserId: string) {
    const others = await this.prisma.user.count({
      where: {
        id: { not: excludeUserId },
        status: 'ACTIVE',
        role: { is: { name: 'ADMIN' } },
      },
    });

    if (others === 0) {
      throw new BadRequestException(
        'At least one active administrator is required',
      );
    }
  }

  private serializeUser(user: UserRecord) {
    const fullName =
      [user.firstName, user.lastName]
        .map((part) => part?.trim())
        .filter(Boolean)
        .join(' ') || formatPersonName(user.email);

    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      fullName,
      gender: user.gender,
      avatarUrl: user.avatarUrl,
      status: user.status,
      statusLabel: USER_STATUS_LABELS[user.status] ?? user.status,
      role: user.role,
      isDoctor: Boolean(user.doctorProfile),
      isEmployee: Boolean(user.employeeProfile),
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
