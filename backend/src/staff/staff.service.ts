import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import type { Prisma } from '../../generated/prisma/client';
import type { AuthenticatedUser } from '../auth/auth.types';
import { formatDoctorName } from '../common/format/person-name';
import {
  buildPaginatedResult,
  getPagination,
  type PaginatedResult,
} from '../common/pagination/pagination';
import { PrismaService } from '../prisma/prisma.service';
import type {
  AttendanceQueryDto,
  CreateAttendanceDto,
  UpdateAttendanceDto,
} from './dto/attendance.dto';
import type { CreateEmployeeDto } from './dto/create-employee.dto';
import type { EmployeeQueryDto } from './dto/employee-query.dto';
import type {
  CreateLeaveDto,
  CreateOwnLeaveDto,
  LeaveQueryDto,
  UpdateLeaveDto,
} from './dto/leave.dto';
import type { UpdateEmployeeDto } from './dto/update-employee.dto';
import {
  ATTENDANCE_STATUS_LABELS,
  LEAVE_STATUS_LABELS,
  type EmployeeSortField,
} from './staff.constants';

const employeeSelect = {
  id: true,
  userId: true,
  designation: true,
  department: { select: { id: true, name: true } },
  user: {
    select: {
      id: true,
      email: true,
      status: true,
      firstName: true,
      lastName: true,
      gender: true,
      avatarUrl: true,
      role: { select: { id: true, name: true } },
    },
  },
  _count: {
    select: { attendances: true, leaves: true },
  },
} satisfies Prisma.EmployeeSelect;

const employeeBriefSelect = {
  id: true,
  designation: true,
  department: { select: { id: true, name: true } },
  user: {
    select: {
      email: true,
      firstName: true,
      lastName: true,
      avatarUrl: true,
      role: { select: { name: true } },
    },
  },
} satisfies Prisma.EmployeeSelect;

const attendanceSelect = {
  id: true,
  employeeId: true,
  date: true,
  clockIn: true,
  clockOut: true,
  status: true,
  employee: { select: employeeBriefSelect },
} satisfies Prisma.AttendanceSelect;

const leaveSelect = {
  id: true,
  employeeId: true,
  startDate: true,
  endDate: true,
  reason: true,
  status: true,
  employee: { select: employeeBriefSelect },
} satisfies Prisma.LeaveRecordSelect;

type EmployeeRecord = Prisma.EmployeeGetPayload<{
  select: typeof employeeSelect;
}>;
type AttendanceRecord = Prisma.AttendanceGetPayload<{
  select: typeof attendanceSelect;
}>;
type LeaveRecord = Prisma.LeaveRecordGetPayload<{
  select: typeof leaveSelect;
}>;

const DAY_MS = 86_400_000;

@Injectable()
export class StaffService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllEmployees(query: EmployeeQueryDto) {
    const pagination = getPagination(query);
    const searchTerms = (query.search ?? '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 5);

    const where: Prisma.EmployeeWhereInput = {};

    if (query.departmentId) where.departmentId = query.departmentId;

    const userWhere: Prisma.UserWhereInput = {};
    if (query.role) userWhere.role = { name: query.role };
    if (query.status) userWhere.status = query.status;
    if (Object.keys(userWhere).length > 0) where.user = userWhere;

    if (searchTerms.length > 0) {
      where.AND = searchTerms.map((term) => ({
        OR: [
          { designation: { contains: term, mode: 'insensitive' } },
          { department: { name: { contains: term, mode: 'insensitive' } } },
          { user: { firstName: { contains: term, mode: 'insensitive' } } },
          { user: { lastName: { contains: term, mode: 'insensitive' } } },
          { user: { email: { contains: term, mode: 'insensitive' } } },
        ],
      }));
    }

    const sortBy: EmployeeSortField = query.sortBy ?? 'name';
    const sign = query.sortOrder === 'desc' ? 'desc' : 'asc';
    const orderBy: Prisma.EmployeeOrderByWithRelationInput[] =
      sortBy === 'role'
        ? [{ user: { role: { name: sign } } }, { id: 'asc' }]
        : sortBy === 'department'
          ? [{ department: { name: sign } }, { id: 'asc' }]
          : [{ user: { firstName: sign } }, { user: { lastName: sign } }];

    const [total, employees] = await Promise.all([
      this.prisma.employee.count({ where }),
      this.prisma.employee.findMany({
        where,
        orderBy,
        skip: pagination.skip,
        take: pagination.take,
        select: employeeSelect,
      }),
    ]);

    return buildPaginatedResult(
      employees.map((employee) => this.serializeEmployee(employee)),
      total,
      pagination,
    );
  }

  async findOneEmployee(id: string) {
    const employee = await this.prisma.employee.findUnique({
      where: { id },
      select: employeeSelect,
    });

    if (!employee) throw new NotFoundException('Employee not found');

    return this.serializeEmployee(employee);
  }

  async createEmployee(dto: CreateEmployeeDto) {
    const email = dto.email.trim().toLowerCase();

    const [existingUser, department, role] = await Promise.all([
      this.prisma.user.findUnique({
        where: { email },
        select: { id: true },
      }),
      this.prisma.department.findUnique({
        where: { id: dto.departmentId },
        select: { id: true },
      }),
      this.prisma.role.findUnique({
        where: { name: dto.role },
        select: { id: true },
      }),
    ]);

    if (existingUser) {
      throw new ConflictException('A user with this email already exists');
    }

    if (!department) {
      throw new BadRequestException('Select a valid department');
    }

    if (!role) {
      throw new InternalServerErrorException(
        `The ${dto.role} role is missing from the database`,
      );
    }

    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
    });

    const employee = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          passwordHash,
          status: 'ACTIVE',
          roleId: role.id,
          firstName: dto.firstName.trim(),
          lastName: dto.lastName.trim(),
          gender: dto.gender,
        },
        select: { id: true },
      });

      return tx.employee.create({
        data: {
          userId: user.id,
          departmentId: dto.departmentId,
          designation: dto.designation.trim(),
        },
        select: { id: true },
      });
    });

    return this.findOneEmployee(employee.id);
  }

  async updateEmployee(id: string, dto: UpdateEmployeeDto) {
    const existing = await this.prisma.employee.findUnique({
      where: { id },
      select: {
        id: true,
        userId: true,
        departmentId: true,
        designation: true,
        user: {
          select: {
            email: true,
            status: true,
            role: { select: { name: true } },
          },
        },
      },
    });

    if (!existing) throw new NotFoundException('Employee not found');

    const userData: Prisma.UserUpdateInput = {};
    const employeeData: Prisma.EmployeeUpdateInput = {};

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

    if (dto.firstName !== undefined) {
      userData.firstName = dto.firstName.trim();
    }
    if (dto.lastName !== undefined) {
      userData.lastName = dto.lastName.trim();
    }
    if (dto.gender !== undefined) {
      userData.gender = dto.gender;
    }

    if (dto.role !== undefined && dto.role !== existing.user.role.name) {
      if (
        existing.user.role.name === 'DOCTOR' ||
        existing.user.role.name === 'ADMIN'
      ) {
        throw new BadRequestException(
          'Doctor and administrator roles are managed outside staff records',
        );
      }

      const role = await this.prisma.role.findUnique({
        where: { name: dto.role },
        select: { id: true },
      });

      if (!role) {
        throw new BadRequestException('Select a valid staff role');
      }

      userData.role = { connect: { id: role.id } };
    }

    if (dto.status !== undefined && dto.status !== existing.user.status) {
      userData.status = dto.status;
    }

    if (dto.departmentId !== undefined) {
      const department = await this.prisma.department.findUnique({
        where: { id: dto.departmentId },
        select: { id: true },
      });
      if (!department) {
        throw new BadRequestException('Select a valid department');
      }
      if (department.id !== existing.departmentId) {
        employeeData.department = { connect: { id: dto.departmentId } };
      }
    }

    if (dto.designation !== undefined) {
      const designation = dto.designation.trim();
      if (designation !== existing.designation) {
        employeeData.designation = designation;
      }
    }

    if (
      Object.keys(userData).length === 0 &&
      Object.keys(employeeData).length === 0
    ) {
      throw new BadRequestException('No employee changes were supplied');
    }

    await this.prisma.$transaction(async (tx) => {
      if (Object.keys(userData).length > 0) {
        await tx.user.update({
          where: { id: existing.userId },
          data: userData,
        });
      }

      if (Object.keys(employeeData).length > 0) {
        await tx.employee.update({ where: { id }, data: employeeData });
      }

      if (userData.status === 'SUSPENDED') {
        await tx.refreshToken.updateMany({
          where: { userId: existing.userId, revoked: false },
          data: { revoked: true },
        });
      }
    });

    return this.findOneEmployee(id);
  }

  async findAttendance(query: AttendanceQueryDto) {
    return this.listAttendance(query);
  }

  async getAttendanceSummary(dateKey?: string) {
    const key = dateKey ?? formatDateKey(new Date());
    const dayStart = parseDateKey(key, 'date');
    const dayEnd = new Date(dayStart.getTime() + DAY_MS);

    const [groups, open] = await Promise.all([
      this.prisma.attendance.groupBy({
        by: ['status'],
        where: { date: { gte: dayStart, lt: dayEnd } },
        _count: { _all: true },
      }),
      this.prisma.attendance.count({
        where: {
          date: { gte: dayStart, lt: dayEnd },
          clockOut: null,
        },
      }),
    ]);

    const counts = new Map(
      groups.map((group) => [group.status, group._count._all]),
    );

    return {
      date: key,
      total: groups.reduce((total, group) => total + group._count._all, 0),
      present: counts.get('PRESENT') ?? 0,
      late: counts.get('LATE') ?? 0,
      absent: counts.get('ABSENT') ?? 0,
      onLeave: counts.get('ON_LEAVE') ?? 0,
      open,
    };
  }

  async createAttendance(dto: CreateAttendanceDto) {
    const employee = await this.prisma.employee.findUnique({
      where: { id: dto.employeeId },
      select: { id: true },
    });

    if (!employee) throw new BadRequestException('Select a valid employee');

    const date = parseDateKey(dto.date, 'date');
    const clockIn = parseDateTime(dto.clockIn, 'Clock-in time');
    const clockOut = dto.clockOut
      ? parseDateTime(dto.clockOut, 'Clock-out time')
      : null;

    if (clockOut && clockOut.getTime() < clockIn.getTime()) {
      throw new BadRequestException('Clock-out must be after clock-in');
    }

    await this.ensureNoAttendanceOnDate(employee.id, date);

    const attendance = await this.prisma.attendance.create({
      data: {
        employeeId: employee.id,
        date,
        clockIn,
        clockOut,
        status: dto.status ?? 'PRESENT',
      },
      select: attendanceSelect,
    });

    return this.serializeAttendance(attendance);
  }

  async updateAttendance(id: string, dto: UpdateAttendanceDto) {
    const existing = await this.prisma.attendance.findUnique({
      where: { id },
      select: {
        id: true,
        employeeId: true,
        date: true,
        clockIn: true,
        clockOut: true,
      },
    });

    if (!existing) throw new NotFoundException('Attendance record not found');

    const data: Prisma.AttendanceUpdateInput = {};

    const nextDate = dto.date ? parseDateKey(dto.date, 'date') : null;
    const nextClockIn = dto.clockIn
      ? parseDateTime(dto.clockIn, 'Clock-in time')
      : null;
    const nextClockOut = dto.clockOut
      ? parseDateTime(dto.clockOut, 'Clock-out time')
      : null;

    if (nextClockOut) {
      const clockIn = nextClockIn ?? existing.clockIn;
      if (nextClockOut.getTime() < clockIn.getTime()) {
        throw new BadRequestException('Clock-out must be after clock-in');
      }
    } else if (nextClockIn && existing.clockOut) {
      if (existing.clockOut.getTime() < nextClockIn.getTime()) {
        throw new BadRequestException('Clock-out must be after clock-in');
      }
    }

    if (nextDate && nextDate.getTime() !== existing.date.getTime()) {
      await this.ensureNoAttendanceOnDate(existing.employeeId, nextDate, id);
      data.date = nextDate;
    }

    if (nextClockIn) data.clockIn = nextClockIn;
    if (nextClockOut) data.clockOut = nextClockOut;
    if (dto.status !== undefined) data.status = dto.status;

    if (Object.keys(data).length === 0) {
      throw new BadRequestException('No attendance changes were supplied');
    }

    const attendance = await this.prisma.attendance.update({
      where: { id },
      data,
      select: attendanceSelect,
    });

    return this.serializeAttendance(attendance);
  }

  async findOwnAttendance(user: AuthenticatedUser, query: AttendanceQueryDto) {
    const employee = await this.prisma.employee.findUnique({
      where: { userId: user.id },
      select: { id: true },
    });

    if (!employee) {
      const pagination = getPagination(query);
      return buildPaginatedResult([], 0, pagination);
    }

    return this.listAttendance(query, employee.id);
  }

  async clockIn(user: AuthenticatedUser) {
    const employee = await this.ensureEmployeeForUser(user);
    const now = new Date();
    const dateKey = formatDateKey(now);
    const dayStart = parseDateKey(dateKey, 'date');

    await this.ensureNoAttendanceOnDate(employee.id, dayStart);

    const attendance = await this.prisma.attendance.create({
      data: {
        employeeId: employee.id,
        date: dayStart,
        clockIn: now,
        status: 'PRESENT',
      },
      select: attendanceSelect,
    });

    return this.serializeAttendance(attendance);
  }

  async clockOut(user: AuthenticatedUser) {
    const employee = await this.prisma.employee.findUnique({
      where: { userId: user.id },
      select: { id: true },
    });

    if (!employee) {
      throw new BadRequestException(
        'Clock in first to start your attendance record',
      );
    }

    const open = await this.prisma.attendance.findFirst({
      where: { employeeId: employee.id, clockOut: null },
      orderBy: { clockIn: 'desc' },
      select: { id: true },
    });

    if (!open) {
      throw new BadRequestException('No open clock-in was found');
    }

    const attendance = await this.prisma.attendance.update({
      where: { id: open.id },
      data: { clockOut: new Date() },
      select: attendanceSelect,
    });

    return this.serializeAttendance(attendance);
  }

  async findLeaves(query: LeaveQueryDto) {
    return this.listLeaves(query);
  }

  async createLeave(dto: CreateLeaveDto) {
    const employee = await this.prisma.employee.findUnique({
      where: { id: dto.employeeId },
      select: { id: true },
    });

    if (!employee) throw new BadRequestException('Select a valid employee');

    const status = dto.status ?? 'PENDING';
    const leave = await this.createLeaveRecord(employee.id, dto, status);

    return leave;
  }

  async updateLeave(id: string, dto: UpdateLeaveDto) {
    const existing = await this.prisma.leaveRecord.findUnique({
      where: { id },
      select: {
        id: true,
        employeeId: true,
        startDate: true,
        endDate: true,
        status: true,
      },
    });

    if (!existing) throw new NotFoundException('Leave record not found');

    const nextStart = dto.startDate
      ? parseDateKey(dto.startDate, 'Start date')
      : existing.startDate;
    const nextEnd = dto.endDate
      ? parseDateKey(dto.endDate, 'End date')
      : existing.endDate;

    if (nextEnd.getTime() < nextStart.getTime()) {
      throw new BadRequestException('End date must be on or after start date');
    }

    const nextStatus = dto.status ?? existing.status;

    if (nextStatus === 'PENDING' || nextStatus === 'APPROVED') {
      await this.ensureNoLeaveOverlap(
        existing.employeeId,
        nextStart,
        nextEnd,
        id,
      );
    }

    const data: Prisma.LeaveRecordUpdateInput = {};
    if (dto.startDate !== undefined) data.startDate = nextStart;
    if (dto.endDate !== undefined) data.endDate = nextEnd;
    if (dto.reason !== undefined) data.reason = dto.reason.trim();
    if (dto.status !== undefined) data.status = dto.status;

    if (Object.keys(data).length === 0) {
      throw new BadRequestException('No leave changes were supplied');
    }

    const leave = await this.prisma.leaveRecord.update({
      where: { id },
      data,
      select: leaveSelect,
    });

    return this.serializeLeave(leave);
  }

  async findOwnLeaves(user: AuthenticatedUser, query: LeaveQueryDto) {
    const employee = await this.prisma.employee.findUnique({
      where: { userId: user.id },
      select: { id: true },
    });

    if (!employee) {
      const pagination = getPagination(query);
      return buildPaginatedResult([], 0, pagination);
    }

    return this.listLeaves(query, employee.id);
  }

  async createOwnLeave(user: AuthenticatedUser, dto: CreateOwnLeaveDto) {
    const employee = await this.ensureEmployeeForUser(user);
    return this.createLeaveRecord(employee.id, dto, 'PENDING');
  }

  async getMe(user: AuthenticatedUser) {
    const employee = await this.prisma.employee.findUnique({
      where: { userId: user.id },
      select: employeeSelect,
    });

    return {
      employee: employee ? this.serializeEmployee(employee) : null,
    };
  }

  private async listAttendance(
    query: AttendanceQueryDto,
    forcedEmployeeId?: string,
  ): Promise<PaginatedResult<ReturnType<StaffService['serializeAttendance']>>> {
    const pagination = getPagination(query);
    const searchTerms = (query.search ?? '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 5);

    const where: Prisma.AttendanceWhereInput = {};
    const employeeId = forcedEmployeeId ?? query.employeeId;
    if (employeeId) where.employeeId = employeeId;
    if (query.status) where.status = query.status;

    if (query.from || query.to) {
      const dateFilter: Prisma.DateTimeFilter = {};
      if (query.from) dateFilter.gte = parseDateKey(query.from, 'from');
      if (query.to) {
        const to = parseDateKey(query.to, 'to');
        dateFilter.lt = new Date(to.getTime() + DAY_MS);
      }
      where.date = dateFilter;
    }

    if (query.from && query.to) {
      const from = parseDateKey(query.from, 'from');
      const to = parseDateKey(query.to, 'to');
      if (from.getTime() > to.getTime()) {
        throw new BadRequestException('from must be on or before to');
      }
    }

    if (searchTerms.length > 0) {
      where.AND = searchTerms.map((term) => ({
        OR: [
          { employee: { designation: { contains: term, mode: 'insensitive' } } },
          {
            employee: {
              user: { firstName: { contains: term, mode: 'insensitive' } },
            },
          },
          {
            employee: {
              user: { lastName: { contains: term, mode: 'insensitive' } },
            },
          },
          {
            employee: {
              user: { email: { contains: term, mode: 'insensitive' } },
            },
          },
        ],
      }));
    }

    const [total, records] = await Promise.all([
      this.prisma.attendance.count({ where }),
      this.prisma.attendance.findMany({
        where,
        orderBy: [{ date: 'desc' }, { clockIn: 'desc' }],
        skip: pagination.skip,
        take: pagination.take,
        select: attendanceSelect,
      }),
    ]);

    return buildPaginatedResult(
      records.map((record) => this.serializeAttendance(record)),
      total,
      pagination,
    );
  }

  private async listLeaves(
    query: LeaveQueryDto,
    forcedEmployeeId?: string,
  ): Promise<PaginatedResult<ReturnType<StaffService['serializeLeave']>>> {
    const pagination = getPagination(query);
    const searchTerms = (query.search ?? '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 5);

    const where: Prisma.LeaveRecordWhereInput = {};
    const employeeId = forcedEmployeeId ?? query.employeeId;
    if (employeeId) where.employeeId = employeeId;
    if (query.status) where.status = query.status;

    if (query.from) {
      where.endDate = { gte: parseDateKey(query.from, 'from') };
    }
    if (query.to) {
      where.startDate = { lte: parseDateKey(query.to, 'to') };
    }

    if (searchTerms.length > 0) {
      where.AND = searchTerms.map((term) => ({
        OR: [
          { reason: { contains: term, mode: 'insensitive' } },
          { employee: { designation: { contains: term, mode: 'insensitive' } } },
          {
            employee: {
              user: { firstName: { contains: term, mode: 'insensitive' } },
            },
          },
          {
            employee: {
              user: { lastName: { contains: term, mode: 'insensitive' } },
            },
          },
        ],
      }));
    }

    const [total, records] = await Promise.all([
      this.prisma.leaveRecord.count({ where }),
      this.prisma.leaveRecord.findMany({
        where,
        orderBy: [{ startDate: 'desc' }, { id: 'desc' }],
        skip: pagination.skip,
        take: pagination.take,
        select: leaveSelect,
      }),
    ]);

    return buildPaginatedResult(
      records.map((record) => this.serializeLeave(record)),
      total,
      pagination,
    );
  }

  private async createLeaveRecord(
    employeeId: string,
    dto: CreateOwnLeaveDto,
    status: string,
  ) {
    const startDate = parseDateKey(dto.startDate, 'Start date');
    const endDate = parseDateKey(dto.endDate, 'End date');

    if (endDate.getTime() < startDate.getTime()) {
      throw new BadRequestException('End date must be on or after start date');
    }

    await this.ensureNoLeaveOverlap(employeeId, startDate, endDate);

    const leave = await this.prisma.leaveRecord.create({
      data: {
        employeeId,
        startDate,
        endDate,
        reason: dto.reason.trim(),
        status,
      },
      select: leaveSelect,
    });

    return this.serializeLeave(leave);
  }

  private async ensureNoAttendanceOnDate(
    employeeId: string,
    date: Date,
    excludeId?: string,
  ) {
    const existing = await this.prisma.attendance.findFirst({
      where: {
        employeeId,
        date,
        ...(excludeId ? { NOT: { id: excludeId } } : {}),
      },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException(
        'Attendance is already recorded for this employee on this date',
      );
    }
  }

  private async ensureNoLeaveOverlap(
    employeeId: string,
    startDate: Date,
    endDate: Date,
    excludeId?: string,
  ) {
    const overlap = await this.prisma.leaveRecord.findFirst({
      where: {
        employeeId,
        status: { in: ['PENDING', 'APPROVED'] },
        startDate: { lte: endDate },
        endDate: { gte: startDate },
        ...(excludeId ? { NOT: { id: excludeId } } : {}),
      },
      select: { id: true },
    });

    if (overlap) {
      throw new ConflictException(
        'This employee already has leave booked for the selected dates',
      );
    }
  }

  private async ensureEmployeeForUser(user: AuthenticatedUser) {
    const existing = await this.prisma.employee.findUnique({
      where: { userId: user.id },
      select: employeeSelect,
    });

    if (existing) return existing;

    const doctor = await this.prisma.doctor.findUnique({
      where: { userId: user.id },
      select: { departmentId: true },
    });

    let departmentId = doctor?.departmentId ?? null;
    if (!departmentId) {
      const department = await this.prisma.department.findFirst({
        orderBy: { name: 'asc' },
        select: { id: true },
      });
      if (!department) {
        throw new BadRequestException(
          'No department is configured yet. Ask an administrator to create a department before using staff attendance.',
        );
      }
      departmentId = department.id;
    }

    const roleLabel = user.role
      ? `${user.role.charAt(0)}${user.role.slice(1).toLowerCase()}`
      : 'Staff';

    const created = await this.prisma.employee.create({
      data: {
        userId: user.id,
        departmentId,
        designation: doctor ? 'Doctor' : roleLabel,
      },
      select: employeeSelect,
    });

    return created;
  }

  private serializeEmployee(employee: EmployeeRecord) {
    return {
      id: employee.id,
      userId: employee.userId,
      firstName: employee.user.firstName,
      lastName: employee.user.lastName,
      fullName: formatDoctorName(
        employee.user.firstName,
        employee.user.lastName,
        employee.user.email,
      ),
      email: employee.user.email,
      gender: employee.user.gender,
      avatarUrl: employee.user.avatarUrl,
      status: employee.user.status,
      role: employee.user.role.name,
      designation: employee.designation,
      department: employee.department,
      attendanceCount: employee._count.attendances,
      leaveCount: employee._count.leaves,
    };
  }

  private serializeEmployeeBrief(employee: {
    id: string;
    designation: string;
    department: { id: string; name: string };
    user: {
      email: string;
      firstName: string | null;
      lastName: string | null;
      avatarUrl: string | null;
      role: { name: string };
    };
  }) {
    return {
      id: employee.id,
      fullName: formatDoctorName(
        employee.user.firstName,
        employee.user.lastName,
        employee.user.email,
      ),
      email: employee.user.email,
      avatarUrl: employee.user.avatarUrl,
      role: employee.user.role.name,
      designation: employee.designation,
      department: employee.department,
    };
  }

  private serializeAttendance(record: AttendanceRecord) {
    return {
      id: record.id,
      employeeId: record.employeeId,
      employee: this.serializeEmployeeBrief(record.employee),
      date: formatDateKey(record.date),
      clockIn: record.clockIn.toISOString(),
      clockOut: record.clockOut ? record.clockOut.toISOString() : null,
      status: record.status,
      statusLabel:
        ATTENDANCE_STATUS_LABELS[record.status] ?? titleCase(record.status),
    };
  }

  private serializeLeave(record: LeaveRecord) {
    return {
      id: record.id,
      employeeId: record.employeeId,
      employee: this.serializeEmployeeBrief(record.employee),
      startDate: formatDateKey(record.startDate),
      endDate: formatDateKey(record.endDate),
      days:
        Math.round(
          (record.endDate.getTime() - record.startDate.getTime()) / DAY_MS,
        ) + 1,
      reason: record.reason,
      status: record.status,
      statusLabel:
        LEAVE_STATUS_LABELS[record.status] ?? titleCase(record.status),
    };
  }
}

function formatDateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function parseDateKey(value: string, label: string) {
  const date = new Date(`${value}T00:00:00.000Z`);
  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new BadRequestException(`${label} must be a valid YYYY-MM-DD date`);
  }
  return date;
}

function parseDateTime(value: string, label: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new BadRequestException(`${label} must be a valid date and time`);
  }
  return date;
}

function titleCase(value: string) {
  return value
    .toLowerCase()
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
    .join(' ');
}
