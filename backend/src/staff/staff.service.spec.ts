import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/auth.types';
import type { PrismaService } from '../prisma/prisma.service';
import { StaffService } from './staff.service';

const user: AuthenticatedUser = {
  id: 'user-1',
  email: 'nurse@example.test',
  role: 'NURSE',
  status: 'ACTIVE',
  permissions: ['staff:self'],
  firstName: 'Nimali',
  lastName: 'Silva',
  gender: 'FEMALE',
  avatarUrl: null,
};

function employeeRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: 'emp-1',
    userId: 'user-1',
    designation: 'Senior Staff Nurse',
    department: { id: 'dept-1', name: 'Cardiology' },
    user: {
      id: 'user-1',
      email: 'nurse@example.test',
      status: 'ACTIVE',
      firstName: 'Nimali',
      lastName: 'Silva',
      gender: 'FEMALE',
      avatarUrl: null,
      role: { id: 'role-nurse', name: 'NURSE' },
    },
    _count: { attendances: 3, leaves: 1 },
    ...overrides,
  };
}

function employeeBrief(overrides: Record<string, unknown> = {}) {
  return {
    id: 'emp-1',
    designation: 'Senior Staff Nurse',
    department: { id: 'dept-1', name: 'Cardiology' },
    user: {
      email: 'nurse@example.test',
      firstName: 'Nimali',
      lastName: 'Silva',
      avatarUrl: null,
      role: { name: 'NURSE' },
    },
    ...overrides,
  };
}

function attendanceRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: 'att-1',
    employeeId: 'emp-1',
    date: new Date('2026-05-04T00:00:00.000Z'),
    clockIn: new Date('2026-05-04T08:00:00.000Z'),
    clockOut: new Date('2026-05-04T16:30:00.000Z'),
    status: 'PRESENT',
    employee: employeeBrief(),
    ...overrides,
  };
}

function leaveRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: 'leave-1',
    employeeId: 'emp-1',
    startDate: new Date('2026-05-10T00:00:00.000Z'),
    endDate: new Date('2026-05-12T00:00:00.000Z'),
    reason: 'Family wedding',
    status: 'PENDING',
    employee: employeeBrief(),
    ...overrides,
  };
}

function createPrismaMock() {
  const mock = {
    employee: {
      count: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    department: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
    },
    doctor: {
      findUnique: jest.fn(),
    },
    role: {
      findUnique: jest.fn(),
    },
    user: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    attendance: {
      count: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      groupBy: jest.fn(),
    },
    leaveRecord: {
      count: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    refreshToken: {
      updateMany: jest.fn(),
    },
    $transaction: jest.fn(async (callback: (tx: typeof mock) => unknown) =>
      callback(mock),
    ),
  };

  return mock;
}

function createService(mock = createPrismaMock()) {
  return {
    mock,
    service: new StaffService(mock as unknown as PrismaService),
  };
}

describe('StaffService employees', () => {
  it('lists employees with attendance and leave counts', async () => {
    const { mock, service } = createService();
    mock.employee.count.mockResolvedValue(1);
    mock.employee.findMany.mockResolvedValue([employeeRecord()]);

    const result = await service.findAllEmployees({ page: 1, pageSize: 12 });

    expect(result.meta.total).toBe(1);
    expect(result.items[0]).toEqual({
      id: 'emp-1',
      userId: 'user-1',
      firstName: 'Nimali',
      lastName: 'Silva',
      fullName: 'Nimali Silva',
      email: 'nurse@example.test',
      gender: 'FEMALE',
      avatarUrl: null,
      status: 'ACTIVE',
      role: 'NURSE',
      designation: 'Senior Staff Nurse',
      department: { id: 'dept-1', name: 'Cardiology' },
      attendanceCount: 3,
      leaveCount: 1,
    });
  });

  it('throws when an employee is missing', async () => {
    const { mock, service } = createService();
    mock.employee.findUnique.mockResolvedValue(null);

    await expect(service.findOneEmployee('missing')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('rejects duplicate emails when registering an employee', async () => {
    const { mock, service } = createService();
    mock.user.findUnique.mockResolvedValue({ id: 'existing-user' });
    mock.department.findUnique.mockResolvedValue({ id: 'dept-1' });
    mock.role.findUnique.mockResolvedValue({ id: 'role-nurse' });

    await expect(
      service.createEmployee({
        email: ' Nurse@Example.Test ',
        password: 'password123',
        firstName: 'New',
        lastName: 'Nurse',
        gender: 'FEMALE',
        role: 'NURSE',
        departmentId: 'dept-1',
        designation: 'Staff Nurse',
      }),
    ).rejects.toThrow(ConflictException);
    expect(mock.user.create).not.toHaveBeenCalled();
  });

  it('rejects an unknown department when registering an employee', async () => {
    const { mock, service } = createService();
    mock.user.findUnique.mockResolvedValue(null);
    mock.department.findUnique.mockResolvedValue(null);
    mock.role.findUnique.mockResolvedValue({ id: 'role-nurse' });

    await expect(
      service.createEmployee({
        email: 'new.nurse@example.test',
        password: 'password123',
        firstName: 'New',
        lastName: 'Nurse',
        gender: 'FEMALE',
        role: 'NURSE',
        departmentId: 'missing',
        designation: 'Staff Nurse',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('creates a user with a hashed password and an employee profile', async () => {
    const { mock, service } = createService();
    mock.user.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValue({ id: 'user-1', email: 'new.nurse@example.test' });
    mock.department.findUnique.mockResolvedValue({ id: 'dept-1' });
    mock.role.findUnique.mockResolvedValue({ id: 'role-nurse' });
    mock.user.create.mockResolvedValue({ id: 'user-1' });
    mock.employee.create.mockResolvedValue({ id: 'emp-1' });
    mock.employee.findUnique.mockResolvedValue(employeeRecord());

    const result = await service.createEmployee({
      email: ' New.Nurse@Example.Test ',
      password: 'password123',
      firstName: ' Nimali ',
      lastName: ' Silva ',
      gender: 'FEMALE',
      role: 'NURSE',
      departmentId: 'dept-1',
      designation: ' Senior Staff Nurse ',
    });

    expect(result.fullName).toBe('Nimali Silva');
    const createUserArgs = mock.user.create.mock.calls[0][0];
    expect(createUserArgs.data.email).toBe('new.nurse@example.test');
    expect(createUserArgs.data.passwordHash).toMatch(/^\$argon2/);
    expect(createUserArgs.data.passwordHash).not.toBe('password123');
    expect(mock.employee.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          userId: 'user-1',
          departmentId: 'dept-1',
          designation: 'Senior Staff Nurse',
        },
      }),
    );
  });

  it('prevents changing the role of doctor and admin accounts', async () => {
    const { mock, service } = createService();
    mock.employee.findUnique.mockResolvedValue({
      id: 'emp-1',
      userId: 'user-1',
      departmentId: 'dept-1',
      designation: 'Doctor',
      user: {
        email: 'doctor@example.test',
        status: 'ACTIVE',
        role: { name: 'DOCTOR' },
      },
    });

    await expect(
      service.updateEmployee('emp-1', { role: 'NURSE' }),
    ).rejects.toThrow(BadRequestException);
    expect(mock.$transaction).not.toHaveBeenCalled();
  });

  it('rejects empty updates', async () => {
    const { mock, service } = createService();
    mock.employee.findUnique.mockResolvedValue({
      id: 'emp-1',
      userId: 'user-1',
      departmentId: 'dept-1',
      designation: 'Nurse',
      user: {
        email: 'nurse@example.test',
        status: 'ACTIVE',
        role: { name: 'NURSE' },
      },
    });

    await expect(service.updateEmployee('emp-1', {})).rejects.toThrow(
      BadRequestException,
    );
  });

  it('revokes refresh tokens when an employee is suspended', async () => {
    const { mock, service } = createService();
    mock.employee.findUnique
      .mockResolvedValueOnce({
        id: 'emp-1',
        userId: 'user-1',
        departmentId: 'dept-1',
        designation: 'Senior Staff Nurse',
        user: {
          email: 'nurse@example.test',
          status: 'ACTIVE',
          role: { name: 'NURSE' },
        },
      })
      .mockResolvedValueOnce(employeeRecord());
    mock.user.update.mockResolvedValue({ id: 'user-1' });

    const result = await service.updateEmployee('emp-1', {
      status: 'SUSPENDED',
    });

    expect(result.id).toBe('emp-1');
    expect(mock.user.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: { status: 'SUSPENDED' },
    });
    expect(mock.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { userId: 'user-1', revoked: false },
      data: { revoked: true },
    });
  });
});

describe('StaffService attendance', () => {
  it('lists attendance with serialized date keys', async () => {
    const { mock, service } = createService();
    mock.attendance.count.mockResolvedValue(1);
    mock.attendance.findMany.mockResolvedValue([attendanceRecord()]);

    const result = await service.findAttendance({ page: 1, pageSize: 15 });

    expect(result.meta.total).toBe(1);
    expect(result.items[0]).toMatchObject({
      id: 'att-1',
      date: '2026-05-04',
      clockIn: '2026-05-04T08:00:00.000Z',
      clockOut: '2026-05-04T16:30:00.000Z',
      status: 'PRESENT',
      statusLabel: 'Present',
      employee: { id: 'emp-1', fullName: 'Nimali Silva' },
    });
  });

  it('aggregates the attendance summary for a date', async () => {
    const { mock, service } = createService();
    mock.attendance.groupBy.mockResolvedValue([
      { status: 'PRESENT', _count: { _all: 4 } },
      { status: 'LATE', _count: { _all: 1 } },
      { status: 'ON_LEAVE', _count: { _all: 2 } },
    ]);
    mock.attendance.count.mockResolvedValue(2);

    const result = await service.getAttendanceSummary('2026-05-04');

    expect(result).toEqual({
      date: '2026-05-04',
      total: 7,
      present: 4,
      late: 1,
      absent: 0,
      onLeave: 2,
      open: 2,
    });
  });

  it('rejects invalid date ranges', async () => {
    const { mock, service } = createService();

    await expect(
      service.findAttendance({ from: '2026-05-10', to: '2026-05-01' }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.findAttendance({ from: '2026-02-31' }),
    ).rejects.toThrow(BadRequestException);
    expect(mock.attendance.findMany).not.toHaveBeenCalled();
  });

  it('rejects clock-out times before clock-in', async () => {
    const { mock, service } = createService();
    mock.employee.findUnique.mockResolvedValue({ id: 'emp-1' });

    await expect(
      service.createAttendance({
        employeeId: 'emp-1',
        date: '2026-05-04',
        clockIn: '2026-05-04T16:00:00.000Z',
        clockOut: '2026-05-04T08:00:00.000Z',
      }),
    ).rejects.toThrow(BadRequestException);
    expect(mock.attendance.create).not.toHaveBeenCalled();
  });

  it('prevents duplicate attendance for the same employee and date', async () => {
    const { mock, service } = createService();
    mock.employee.findUnique.mockResolvedValue({ id: 'emp-1' });
    mock.attendance.findFirst.mockResolvedValue({ id: 'att-existing' });

    await expect(
      service.createAttendance({
        employeeId: 'emp-1',
        date: '2026-05-04',
        clockIn: '2026-05-04T08:00:00.000Z',
      }),
    ).rejects.toThrow(ConflictException);
    expect(mock.attendance.create).not.toHaveBeenCalled();
  });

  it('creates an attendance record', async () => {
    const { mock, service } = createService();
    mock.employee.findUnique.mockResolvedValue({ id: 'emp-1' });
    mock.attendance.findFirst.mockResolvedValue(null);
    mock.attendance.create.mockResolvedValue(attendanceRecord());

    const result = await service.createAttendance({
      employeeId: 'emp-1',
      date: '2026-05-04',
      clockIn: '2026-05-04T08:00:00.000Z',
      clockOut: '2026-05-04T16:30:00.000Z',
      status: 'PRESENT',
    });

    expect(result.id).toBe('att-1');
    expect(result.statusLabel).toBe('Present');
  });

  it('auto-creates an employee profile on first clock-in', async () => {
    const { mock, service } = createService();
    mock.employee.findUnique.mockResolvedValue(null);
    mock.doctor.findUnique.mockResolvedValue(null);
    mock.department.findFirst.mockResolvedValue({ id: 'dept-1' });
    mock.employee.create.mockResolvedValue(employeeRecord());
    mock.attendance.findFirst.mockResolvedValue(null);
    mock.attendance.create.mockResolvedValue(
      attendanceRecord({
        clockOut: null,
        date: new Date('2026-05-04T00:00:00.000Z'),
      }),
    );

    const result = await service.clockIn(user);

    expect(mock.employee.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          userId: 'user-1',
          departmentId: 'dept-1',
          designation: 'Nurse',
        },
      }),
    );
    expect(result.clockOut).toBeNull();
  });

  it('requires an open clock-in before clocking out', async () => {
    const { mock, service } = createService();
    mock.employee.findUnique.mockResolvedValue({ id: 'emp-1' });
    mock.attendance.findFirst.mockResolvedValue(null);

    await expect(service.clockOut(user)).rejects.toThrow(BadRequestException);
    expect(mock.attendance.update).not.toHaveBeenCalled();
  });

  it('clocks out the open attendance record', async () => {
    const { mock, service } = createService();
    mock.employee.findUnique.mockResolvedValue({ id: 'emp-1' });
    mock.attendance.findFirst.mockResolvedValue({ id: 'att-1' });
    mock.attendance.update.mockResolvedValue(attendanceRecord());

    const result = await service.clockOut(user);

    expect(mock.attendance.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'att-1' },
        data: expect.objectContaining({ clockOut: expect.any(Date) }),
      }),
    );
    expect(result.clockOut).toBe('2026-05-04T16:30:00.000Z');
  });

  it('returns an empty history when the user has no employee profile', async () => {
    const { mock, service } = createService();
    mock.employee.findUnique.mockResolvedValue(null);

    const result = await service.findOwnAttendance(user, {
      page: 1,
      pageSize: 7,
    });

    expect(result.items).toEqual([]);
    expect(result.meta.total).toBe(0);
  });
});

describe('StaffService leave', () => {
  it('lists leave records with inclusive day counts', async () => {
    const { mock, service } = createService();
    mock.leaveRecord.count.mockResolvedValue(1);
    mock.leaveRecord.findMany.mockResolvedValue([leaveRecord()]);

    const result = await service.findLeaves({ page: 1, pageSize: 15 });

    expect(result.items[0]).toMatchObject({
      id: 'leave-1',
      startDate: '2026-05-10',
      endDate: '2026-05-12',
      days: 3,
      status: 'PENDING',
      statusLabel: 'Pending',
    });
  });

  it('rejects an end date before the start date', async () => {
    const { mock, service } = createService();
    mock.employee.findUnique.mockResolvedValue({ id: 'emp-1' });

    await expect(
      service.createLeave({
        employeeId: 'emp-1',
        startDate: '2026-05-12',
        endDate: '2026-05-10',
        reason: 'Trip',
      }),
    ).rejects.toThrow(BadRequestException);
    expect(mock.leaveRecord.create).not.toHaveBeenCalled();
  });

  it('rejects overlapping pending or approved leave', async () => {
    const { mock, service } = createService();
    mock.employee.findUnique.mockResolvedValue({ id: 'emp-1' });
    mock.leaveRecord.findFirst.mockResolvedValue({ id: 'leave-existing' });

    await expect(
      service.createOwnLeave(user, {
        startDate: '2026-05-11',
        endDate: '2026-05-13',
        reason: 'Family event',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('submits self-service leave requests as PENDING', async () => {
    const { mock, service } = createService();
    mock.employee.findUnique.mockResolvedValue(employeeRecord());
    mock.leaveRecord.findFirst.mockResolvedValue(null);
    mock.leaveRecord.create.mockResolvedValue(leaveRecord());

    const result = await service.createOwnLeave(user, {
      startDate: '2026-05-10',
      endDate: '2026-05-12',
      reason: ' Family wedding ',
    });

    expect(mock.leaveRecord.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          employeeId: 'emp-1',
          reason: 'Family wedding',
          status: 'PENDING',
        }),
      }),
    );
    expect(result.status).toBe('PENDING');
    expect(result.days).toBe(3);
  });

  it('rejects approving leave that overlaps another active leave', async () => {
    const { mock, service } = createService();
    mock.leaveRecord.findUnique.mockResolvedValue({
      id: 'leave-1',
      employeeId: 'emp-1',
      startDate: new Date('2026-05-10T00:00:00.000Z'),
      endDate: new Date('2026-05-12T00:00:00.000Z'),
      status: 'PENDING',
    });
    mock.leaveRecord.findFirst.mockResolvedValue({ id: 'leave-existing' });

    await expect(
      service.updateLeave('leave-1', { status: 'APPROVED' }),
    ).rejects.toThrow(ConflictException);
    expect(mock.leaveRecord.update).not.toHaveBeenCalled();
  });

  it('approves a pending leave request', async () => {
    const { mock, service } = createService();
    mock.leaveRecord.findUnique.mockResolvedValue({
      id: 'leave-1',
      employeeId: 'emp-1',
      startDate: new Date('2026-05-10T00:00:00.000Z'),
      endDate: new Date('2026-05-12T00:00:00.000Z'),
      status: 'PENDING',
    });
    mock.leaveRecord.findFirst.mockResolvedValue(null);
    mock.leaveRecord.update.mockResolvedValue(
      leaveRecord({ status: 'APPROVED' }),
    );

    const result = await service.updateLeave('leave-1', {
      status: 'APPROVED',
    });

    expect(result.status).toBe('APPROVED');
    expect(result.statusLabel).toBe('Approved');
  });

  it('throws when a leave record is missing', async () => {
    const { mock, service } = createService();
    mock.leaveRecord.findUnique.mockResolvedValue(null);

    await expect(
      service.updateLeave('missing', { status: 'APPROVED' }),
    ).rejects.toThrow(NotFoundException);
  });
});
