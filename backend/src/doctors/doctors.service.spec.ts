import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { DoctorsService } from './doctors.service';
import type { DoctorQueryDto } from './dto/doctor-query.dto';

const DOCTOR_ID = 'doctor-1';

function doctorRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: DOCTOR_ID,
    firstName: 'Anushka',
    lastName: 'Perera',
    phone: '+94 77 230 4108',
    specialization: 'Consultant Cardiologist',
    licenseNumber: 'SLMC-DEMO-42871',
    bio: 'Preventive cardiology',
    createdAt: new Date('2026-01-01T08:00:00.000Z'),
    updatedAt: new Date('2026-01-02T08:00:00.000Z'),
    department: { id: 'department-1', name: 'Cardiology' },
    user: { email: 'anushka@example.test', status: 'ACTIVE' },
    _count: { schedules: 2, appointments: 3, medicalRecords: 1 },
    ...overrides,
  };
}

function scheduleRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: 'schedule-1',
    doctorId: DOCTOR_ID,
    dayOfWeek: 1,
    startTime: '09:00',
    endTime: '12:00',
    slotMinutes: 15,
    room: 'Room 3',
    isActive: true,
    createdAt: new Date('2026-01-03T08:00:00.000Z'),
    updatedAt: new Date('2026-01-04T08:00:00.000Z'),
    ...overrides,
  };
}

function createPrismaMock() {
  const mock = {
    user: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    doctor: {
      count: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    doctorSchedule: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    department: { findUnique: jest.fn() },
    role: { findUnique: jest.fn() },
    refreshToken: { updateMany: jest.fn() },
    $transaction: jest.fn(),
  };

  mock.$transaction.mockImplementation(
    async (callback: (tx: typeof mock) => unknown) => callback(mock),
  );

  return mock;
}

function createService(mock = createPrismaMock()) {
  return {
    mock,
    service: new DoctorsService(mock as unknown as PrismaService),
  };
}

const validDoctor = {
  email: '  ANUSHKA@example.test ',
  password: '123456789',
  firstName: '  Anushka ',
  lastName: 'Perera',
  gender: 'FEMALE',
  phone: '+94 77 230 4108',
  departmentId: 'department-1',
  specialization: 'Consultant Cardiologist',
  licenseNumber: 'SLMC-NEW-1001',
  bio: 'Preventive cardiology',
};

describe('DoctorsService', () => {
  describe('findAll', () => {
    it('searches, filters and attaches schedules when requested', async () => {
      const { mock, service } = createService();
      mock.doctor.count.mockResolvedValue(1);
      mock.doctor.findMany.mockResolvedValue([doctorRecord()]);
      mock.doctorSchedule.findMany.mockResolvedValue([scheduleRecord()]);

      const result = await service.findAll({
        search: 'anushka cardiology',
        departmentId: 'department-1',
        status: 'ACTIVE',
        withSchedules: true,
        sortBy: 'name',
        sortOrder: 'asc',
        page: 1,
        pageSize: 10,
      } as DoctorQueryDto);

      const args = mock.doctor.findMany.mock.calls[0][0] as {
        where: { AND: { OR: unknown[] }[]; departmentId: string };
        orderBy: unknown;
      };

      expect(args.where.departmentId).toBe('department-1');
      expect(args.where.AND).toHaveLength(2);
      expect(args.where.AND[0].OR).toEqual(
        expect.arrayContaining([
          { firstName: { contains: 'anushka', mode: 'insensitive' } },
          { user: { email: { contains: 'anushka', mode: 'insensitive' } } },
        ]),
      );
      expect(args.orderBy).toEqual([{ firstName: 'asc' }, { lastName: 'asc' }]);
      expect(result.items[0].fullName).toBe('Anushka Perera');
      expect(result.items[0].schedules?.[0]).toEqual({
        id: 'schedule-1',
        doctorId: DOCTOR_ID,
        dayOfWeek: 1,
        dayName: 'Monday',
        startTime: '09:00',
        endTime: '12:00',
        slotMinutes: 15,
        room: 'Room 3',
        isActive: true,
        createdAt: '2026-01-03T08:00:00.000Z',
        updatedAt: '2026-01-04T08:00:00.000Z',
      });
    });
  });

  describe('findOne', () => {
    it('throws when the doctor does not exist', async () => {
      const { mock, service } = createService();
      mock.doctor.findUnique.mockResolvedValue(null);

      await expect(service.findOne(DOCTOR_ID)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('returns schedule and activity counts', async () => {
      const { mock, service } = createService();
      mock.doctor.findUnique.mockResolvedValue(doctorRecord());
      mock.doctorSchedule.findMany.mockResolvedValue([scheduleRecord()]);

      const result = await service.findOne(DOCTOR_ID);

      expect(result).toEqual(
        expect.objectContaining({
          id: DOCTOR_ID,
          fullName: 'Anushka Perera',
          email: 'anushka@example.test',
          scheduleCount: 2,
          appointmentCount: 3,
          medicalRecordCount: 1,
        }),
      );
      expect(result.schedules).toHaveLength(1);
    });
  });

  describe('create', () => {
    it('creates a linked doctor account with a hashed password', async () => {
      const { mock, service } = createService();
      mock.user.findUnique.mockResolvedValue(null);
      mock.doctor.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(doctorRecord());
      mock.department.findUnique.mockResolvedValue({ id: 'department-1' });
      mock.role.findUnique.mockResolvedValue({ id: 'role-doctor' });
      mock.user.create.mockResolvedValue({ id: 'user-1' });
      mock.doctor.create.mockResolvedValue({ id: DOCTOR_ID });
      mock.doctorSchedule.findMany.mockResolvedValue([]);

      const result = await service.create(validDoctor);

      expect(mock.user.create).toHaveBeenCalledWith({
        data: {
          email: 'anushka@example.test',
          passwordHash: expect.stringMatching(/^\$argon2/),
          status: 'ACTIVE',
          roleId: 'role-doctor',
          firstName: 'Anushka',
          lastName: 'Perera',
          gender: 'FEMALE',
        },
        select: { id: true },
      });
      expect(mock.doctor.create).toHaveBeenCalledWith({
        data: {
          userId: 'user-1',
          departmentId: 'department-1',
          firstName: 'Anushka',
          lastName: 'Perera',
          phone: '+94 77 230 4108',
          specialization: 'Consultant Cardiologist',
          licenseNumber: 'SLMC-NEW-1001',
          consultationFee: 0,
          bio: 'Preventive cardiology',
        },
        select: { id: true },
      });
      expect(result.id).toBe(DOCTOR_ID);
    });

    it('rejects duplicate emails and license numbers', async () => {
      const { mock, service } = createService();
      mock.user.findUnique.mockResolvedValue({ id: 'user-1' });
      mock.doctor.findUnique.mockResolvedValue(null);
      mock.department.findUnique.mockResolvedValue({ id: 'department-1' });
      mock.role.findUnique.mockResolvedValue({ id: 'role-doctor' });

      await expect(service.create(validDoctor)).rejects.toThrow(
        'A user with this email already exists',
      );

      mock.user.findUnique.mockResolvedValue(null);
      mock.doctor.findUnique.mockResolvedValue({ id: DOCTOR_ID });

      await expect(service.create(validDoctor)).rejects.toThrow(
        'A doctor with this license number already exists',
      );
      expect(mock.doctor.create).not.toHaveBeenCalled();
    });

    it('requires a valid department', async () => {
      const { mock, service } = createService();
      mock.user.findUnique.mockResolvedValue(null);
      mock.doctor.findUnique.mockResolvedValue(null);
      mock.department.findUnique.mockResolvedValue(null);
      mock.role.findUnique.mockResolvedValue({ id: 'role-doctor' });

      await expect(service.create(validDoctor)).rejects.toThrow(
        new BadRequestException('Select a valid department'),
      );
    });
  });

  describe('update', () => {
    it('rejects an empty update', async () => {
      const { mock, service } = createService();
      mock.doctor.findUnique.mockResolvedValue({
        id: DOCTOR_ID,
        userId: 'user-1',
        licenseNumber: 'SLMC-DEMO-42871',
        user: { email: 'anushka@example.test', status: 'ACTIVE' },
      });

      await expect(service.update(DOCTOR_ID, {})).rejects.toThrow(
        new BadRequestException('No doctor changes were supplied'),
      );
    });

    it('suspends the account and revokes refresh tokens', async () => {
      const { mock, service } = createService();
      mock.doctor.findUnique
        .mockResolvedValueOnce({
          id: DOCTOR_ID,
          userId: 'user-1',
          licenseNumber: 'SLMC-DEMO-42871',
          user: { email: 'anushka@example.test', status: 'ACTIVE' },
        })
        .mockResolvedValueOnce(doctorRecord());
      mock.user.update.mockResolvedValue({});
      mock.refreshToken.updateMany.mockResolvedValue({ count: 1 });
      mock.doctorSchedule.findMany.mockResolvedValue([]);

      await service.update(DOCTOR_ID, { status: 'SUSPENDED' });

      expect(mock.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: { status: 'SUSPENDED' },
      });
      expect(mock.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { userId: 'user-1', revoked: false },
        data: { revoked: true },
      });
    });

    it('validates department and license uniqueness', async () => {
      const { mock, service } = createService();
      mock.doctor.findUnique.mockResolvedValue({
        id: DOCTOR_ID,
        userId: 'user-1',
        licenseNumber: 'SLMC-DEMO-42871',
        user: { email: 'anushka@example.test', status: 'ACTIVE' },
      });
      mock.department.findUnique.mockResolvedValue(null);

      await expect(
        service.update(DOCTOR_ID, { departmentId: 'missing' }),
      ).rejects.toThrow('Select a valid department');

      mock.department.findUnique.mockResolvedValue({ id: 'department-2' });
      mock.doctor.findFirst.mockResolvedValue({ id: 'other-doctor' });

      await expect(
        service.update(DOCTOR_ID, { licenseNumber: 'SLMC-OTHER-2' }),
      ).rejects.toThrow('A doctor with this license number already exists');
    });
  });

  describe('schedules', () => {
    it('rejects invalid time ranges before creating a block', async () => {
      const { mock, service } = createService();
      mock.doctor.findUnique.mockResolvedValue({ id: DOCTOR_ID });

      await expect(
        service.addSchedule(DOCTOR_ID, {
          dayOfWeek: 1,
          startTime: '12:00',
          endTime: '09:00',
          slotMinutes: 15,
          isActive: true,
        }),
      ).rejects.toThrow('End time must be after start time');

      await expect(
        service.addSchedule(DOCTOR_ID, {
          dayOfWeek: 1,
          startTime: '09:00',
          endTime: '09:10',
          slotMinutes: 15,
          isActive: true,
        }),
      ).rejects.toThrow('at least one appointment slot');
      expect(mock.doctorSchedule.create).not.toHaveBeenCalled();
    });

    it('rejects overlapping schedule blocks', async () => {
      const { mock, service } = createService();
      mock.doctor.findUnique.mockResolvedValue({ id: DOCTOR_ID });
      mock.doctorSchedule.findMany.mockResolvedValue([
        { startTime: '09:00', endTime: '12:00' },
      ]);

      await expect(
        service.addSchedule(DOCTOR_ID, {
          dayOfWeek: 1,
          startTime: '11:00',
          endTime: '13:00',
          slotMinutes: 15,
          isActive: true,
        }),
      ).rejects.toThrow('overlaps an existing schedule block');
    });

    it('creates and serializes a schedule block', async () => {
      const { mock, service } = createService();
      mock.doctor.findUnique.mockResolvedValue({ id: DOCTOR_ID });
      mock.doctorSchedule.findMany.mockResolvedValue([]);
      mock.doctorSchedule.create.mockResolvedValue(scheduleRecord());

      const result = await service.addSchedule(DOCTOR_ID, {
        dayOfWeek: 1,
        startTime: '09:00',
        endTime: '12:00',
        slotMinutes: 15,
        room: 'Room 3',
        isActive: true,
      });

      expect(mock.doctorSchedule.create).toHaveBeenCalledWith({
        data: {
          doctorId: DOCTOR_ID,
          dayOfWeek: 1,
          startTime: '09:00',
          endTime: '12:00',
          slotMinutes: 15,
          room: 'Room 3',
          isActive: true,
        },
        select: expect.any(Object),
      });
      expect(result.dayName).toBe('Monday');
    });

    it('updates a schedule while ignoring itself during overlap checks', async () => {
      const { mock, service } = createService();
      mock.doctorSchedule.findFirst.mockResolvedValue(scheduleRecord());
      mock.doctorSchedule.findMany.mockResolvedValue([]);
      mock.doctorSchedule.update.mockResolvedValue(
        scheduleRecord({ endTime: '13:00' }),
      );

      const result = await service.updateSchedule(DOCTOR_ID, 'schedule-1', {
        endTime: '13:00',
        room: null,
      });

      expect(mock.doctorSchedule.findMany).toHaveBeenCalledWith({
        where: {
          doctorId: DOCTOR_ID,
          dayOfWeek: 1,
          NOT: { id: 'schedule-1' },
        },
        select: { startTime: true, endTime: true },
      });
      expect(mock.doctorSchedule.update).toHaveBeenCalledWith({
        where: { id: 'schedule-1' },
        data: { endTime: '13:00', room: null },
        select: expect.any(Object),
      });
      expect(result.endTime).toBe('13:00');
    });

    it('removes an existing schedule block', async () => {
      const { mock, service } = createService();
      mock.doctorSchedule.findFirst.mockResolvedValue({ id: 'schedule-1' });
      mock.doctorSchedule.delete.mockResolvedValue({});

      await expect(
        service.removeSchedule(DOCTOR_ID, 'schedule-1'),
      ).resolves.toEqual({ id: 'schedule-1', success: true });
    });

    it('throws when a schedule block is missing', async () => {
      const { mock, service } = createService();
      mock.doctorSchedule.findFirst.mockResolvedValue(null);

      await expect(
        service.removeSchedule(DOCTOR_ID, 'missing'),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
