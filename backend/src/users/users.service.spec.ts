import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { UsersService } from './users.service';
import type { CreateUserDto } from './dto/create-user.dto';

function userRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: 'user-1',
    email: 'staff@medicore.test',
    status: 'ACTIVE',
    firstName: 'Nimali',
    lastName: 'Silva',
    gender: 'FEMALE',
    avatarUrl: null,
    createdAt: new Date('2026-01-01T08:00:00.000Z'),
    updatedAt: new Date('2026-01-02T08:00:00.000Z'),
    role: { id: 'role-nurse', name: 'NURSE', description: 'Nursing staff' },
    doctorProfile: null,
    employeeProfile: null,
    ...overrides,
  };
}

function createPrismaMock() {
  const mock = {
    user: {
      count: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    role: {
      count: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
    },
    doctor: { update: jest.fn() },
    refreshToken: { updateMany: jest.fn() },
    medicalRecord: { deleteMany: jest.fn() },
    labTest: { deleteMany: jest.fn() },
    appointment: { deleteMany: jest.fn() },
    doctorSchedule: { deleteMany: jest.fn() },
    attendance: { deleteMany: jest.fn() },
    leaveRecord: { deleteMany: jest.fn() },
    auditLog: { deleteMany: jest.fn() },
    $transaction: jest.fn(),
  };

  mock.$transaction.mockImplementation(
    async (
      input:
        | ((tx: typeof mock) => Promise<unknown> | unknown)
        | Promise<unknown>[],
    ) => {
      if (typeof input === 'function') return input(mock);
      return Promise.all(input);
    },
  );

  return mock;
}

function createCloudinaryMock() {
  return { deleteImage: jest.fn().mockResolvedValue(undefined) };
}

function createService(mock = createPrismaMock()) {
  const cloudinary = createCloudinaryMock();
  return {
    mock,
    cloudinary,
    service: new UsersService(
      mock as unknown as PrismaService,
      cloudinary as never,
    ),
  };
}

const validCreate: CreateUserDto = {
  email: '  NIMALI@medicore.test ',
  password: 'password123',
  firstName: 'Nimali',
  lastName: 'Silva',
  gender: 'FEMALE',
  roleName: 'nurse',
};

describe('UsersService', () => {
  describe('create', () => {
    it('rejects duplicate email addresses', async () => {
      const { mock, service } = createService();
      mock.user.findUnique.mockResolvedValue({ id: 'existing' });
      mock.role.findUnique.mockResolvedValue({ id: 'role-nurse' });

      await expect(service.create(validCreate)).rejects.toThrow(
        ConflictException,
      );
      expect(mock.user.create).not.toHaveBeenCalled();
    });

    it('rejects the UNASSIGNED role', async () => {
      const { mock, service } = createService();

      await expect(
        service.create({ ...validCreate, roleName: 'unassigned' }),
      ).rejects.toThrow(BadRequestException);
      expect(mock.user.create).not.toHaveBeenCalled();
    });

    it('rejects creating doctor accounts outside the doctors workflow', async () => {
      const { mock, service } = createService();
      mock.user.findUnique.mockResolvedValue(null);
      mock.role.findUnique.mockResolvedValue({ id: 'role-doctor' });

      await expect(
        service.create({ ...validCreate, roleName: 'doctor' }),
      ).rejects.toThrow(BadRequestException);
      expect(mock.user.create).not.toHaveBeenCalled();
    });

    it('creates an active user with a hashed password', async () => {
      const { mock, service } = createService();
      mock.user.findUnique.mockResolvedValue(null);
      mock.role.findUnique.mockResolvedValue({ id: 'role-nurse' });
      mock.user.create.mockImplementation(
        ({ data }: { data: Record<string, unknown> }) =>
          Promise.resolve(
            userRecord({
              email: data.email,
              firstName: data.firstName,
              lastName: data.lastName,
              status: data.status,
            }),
          ),
      );

      const result = await service.create(validCreate);
      const createArgs = mock.user.create.mock.calls[0][0];

      expect(createArgs.data.email).toBe('nimali@medicore.test');
      expect(createArgs.data.status).toBe('ACTIVE');
      expect(createArgs.data.roleId).toBe('role-nurse');
      expect(createArgs.data.passwordHash).toMatch(/^\$argon2/);
      expect(createArgs.data.passwordHash).not.toBe(validCreate.password);
      expect(result.statusLabel).toBe('Active');
      expect(result.fullName).toBe('Nimali Silva');
    });
  });

  describe('findAll', () => {
    it('supports multi-word name searches across first and last name', async () => {
      const { mock, service } = createService();
      mock.user.count.mockResolvedValue(0);
      mock.user.findMany.mockResolvedValue([]);

      await service.findAll({ page: 1, pageSize: 20, search: 'Nimali Silva' });

      const args = mock.user.findMany.mock.calls[0][0];
      expect(args.where.OR).toEqual(
        expect.arrayContaining([
          {
            AND: [
              {
                OR: [
                  { email: { contains: 'Nimali', mode: 'insensitive' } },
                  { firstName: { contains: 'Nimali', mode: 'insensitive' } },
                  { lastName: { contains: 'Nimali', mode: 'insensitive' } },
                ],
              },
              {
                OR: [
                  { email: { contains: 'Silva', mode: 'insensitive' } },
                  { firstName: { contains: 'Silva', mode: 'insensitive' } },
                  { lastName: { contains: 'Silva', mode: 'insensitive' } },
                ],
              },
            ],
          },
        ]),
      );
    });
  });

  describe('update', () => {
    it('throws when the user does not exist', async () => {
      const { mock, service } = createService();
      mock.user.findUnique.mockResolvedValue(null);

      await expect(
        service.update('missing', { firstName: 'New' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('keeps doctor accounts on the DOCTOR role', async () => {
      const { mock, service } = createService();
      mock.user.findUnique.mockResolvedValue({
        id: 'doctor-user',
        status: 'ACTIVE',
        firstName: 'Anushka',
        lastName: 'Perera',
        gender: 'FEMALE',
        role: { name: 'DOCTOR' },
        doctorProfile: { id: 'doctor-1' },
      });

      await expect(
        service.update('doctor-user', { roleName: 'NURSE' }),
      ).rejects.toThrow(BadRequestException);
      expect(mock.user.update).not.toHaveBeenCalled();
    });

    it('blocks demoting the last active administrator', async () => {
      const { mock, service } = createService();
      mock.user.findUnique.mockResolvedValue({
        id: 'admin-user',
        status: 'ACTIVE',
        firstName: 'Admin',
        lastName: 'User',
        gender: 'MALE',
        role: { name: 'ADMIN' },
        doctorProfile: null,
      });
      mock.role.findUnique.mockResolvedValue({ id: 'role-nurse' });
      mock.user.count.mockResolvedValue(0);

      await expect(
        service.update('admin-user', { roleName: 'NURSE' }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('updateStatus', () => {
    it('prevents an administrator from suspending their own account', async () => {
      const { mock, service } = createService();
      mock.user.findUnique.mockResolvedValue({
        id: 'admin-user',
        status: 'ACTIVE',
        role: { name: 'ADMIN' },
      });

      await expect(
        service.updateStatus('admin-user', 'SUSPENDED', 'admin-user'),
      ).rejects.toThrow(BadRequestException);
    });

    it('suspends the account and revokes active refresh tokens', async () => {
      const { mock, service } = createService();
      mock.user.findUnique.mockResolvedValue({
        id: 'user-2',
        status: 'ACTIVE',
        role: { name: 'NURSE' },
      });
      mock.user.update.mockResolvedValue(
        userRecord({ id: 'user-2', status: 'SUSPENDED' }),
      );

      const result = await service.updateStatus(
        'user-2',
        'SUSPENDED',
        'admin-user',
      );

      expect(result.status).toBe('SUSPENDED');
      expect(mock.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { userId: 'user-2', revoked: false },
        data: { revoked: true },
      });
    });

    it('approves a pending account without revoking tokens', async () => {
      const { mock, service } = createService();
      mock.user.findUnique.mockResolvedValue({
        id: 'pending-user',
        status: 'PENDING',
        role: { name: 'NURSE' },
      });
      mock.user.update.mockResolvedValue(
        userRecord({ id: 'pending-user', status: 'ACTIVE' }),
      );

      const result = await service.updateStatus(
        'pending-user',
        'ACTIVE',
        'admin-user',
      );

      expect(result.status).toBe('ACTIVE');
      expect(mock.refreshToken.updateMany).not.toHaveBeenCalled();
    });

    it('requires a staff role before activating a self-registered account', async () => {
      const { mock, service } = createService();
      mock.user.findUnique.mockResolvedValue({
        id: 'pending-user',
        status: 'PENDING',
        role: { name: 'UNASSIGNED' },
      });

      await expect(
        service.updateStatus('pending-user', 'ACTIVE', 'admin-user'),
      ).rejects.toThrow(BadRequestException);
      expect(mock.user.update).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('requires the account to be suspended first', async () => {
      const { mock, service } = createService();
      mock.user.findUnique.mockResolvedValue({
        id: 'user-2',
        status: 'ACTIVE',
        avatarPublicId: null,
        doctorProfile: null,
        employeeProfile: null,
      });

      await expect(service.remove('user-2', 'admin-user')).rejects.toThrow(
        BadRequestException,
      );
      expect(mock.user.delete).not.toHaveBeenCalled();
    });

    it('allows pending accounts to be deleted without a role assignment', async () => {
      const { mock, service } = createService();
      mock.user.findUnique.mockResolvedValue({
        id: 'user-3',
        status: 'PENDING',
        avatarPublicId: null,
        doctorProfile: null,
        employeeProfile: null,
      });
      mock.user.delete.mockResolvedValue({ id: 'user-3' });

      await service.remove('user-3', 'admin-user');

      expect(mock.user.delete).toHaveBeenCalledWith({
        where: { id: 'user-3' },
      });
    });

    it('prevents an administrator from deleting their own account', async () => {
      const { mock, service } = createService();

      await expect(
        service.remove('admin-user', 'admin-user'),
      ).rejects.toThrow(BadRequestException);
      expect(mock.user.findUnique).not.toHaveBeenCalled();
    });

    it('deletes linked staff records, audit logs and the Cloudinary photo', async () => {
      const { mock, cloudinary, service } = createService();
      mock.user.findUnique.mockResolvedValue({
        id: 'user-2',
        status: 'SUSPENDED',
        avatarPublicId: 'Hospital MS/avatars/photo-1',
        doctorProfile: { id: 'doctor-1' },
        employeeProfile: { id: 'employee-1' },
      });
      mock.user.delete.mockResolvedValue({ id: 'user-2' });

      const result = await service.remove('user-2', 'admin-user');

      expect(mock.medicalRecord.deleteMany).toHaveBeenCalledWith({
        where: { doctorId: 'doctor-1' },
      });
      expect(mock.labTest.deleteMany).toHaveBeenCalledWith({
        where: { doctorId: 'doctor-1' },
      });
      expect(mock.appointment.deleteMany).toHaveBeenCalledWith({
        where: { doctorId: 'doctor-1' },
      });
      expect(mock.doctorSchedule.deleteMany).toHaveBeenCalledWith({
        where: { doctorId: 'doctor-1' },
      });
      expect(mock.attendance.deleteMany).toHaveBeenCalledWith({
        where: { employeeId: 'employee-1' },
      });
      expect(mock.leaveRecord.deleteMany).toHaveBeenCalledWith({
        where: { employeeId: 'employee-1' },
      });
      expect(mock.auditLog.deleteMany).toHaveBeenCalledWith({
        where: { userId: 'user-2' },
      });
      expect(mock.user.delete).toHaveBeenCalledWith({
        where: { id: 'user-2' },
      });
      expect(cloudinary.deleteImage).toHaveBeenCalledWith(
        'Hospital MS/avatars/photo-1',
      );
      expect(result.id).toBe('user-2');
    });

    it('throws when the account does not exist', async () => {
      const { mock, service } = createService();
      mock.user.findUnique.mockResolvedValue(null);

      await expect(service.remove('missing', 'admin-user')).rejects.toThrow(
        NotFoundException,
      );
      expect(mock.user.delete).not.toHaveBeenCalled();
    });
  });

  describe('resetPassword', () => {
    it('hashes the new password and revokes sessions', async () => {
      const { mock, service } = createService();
      mock.user.findUnique.mockResolvedValue({ id: 'user-1' });
      mock.user.update.mockResolvedValue({});
      mock.refreshToken.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.resetPassword('user-1', {
        newPassword: 'newpassword123',
      });

      expect(result.id).toBe('user-1');
      const updateArgs = mock.user.update.mock.calls[0][0];
      expect(updateArgs.data.passwordHash).toMatch(/^\$argon2/);
      expect(updateArgs.data.passwordHash).not.toBe('newpassword123');
      expect(mock.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { userId: 'user-1', revoked: false },
        data: { revoked: true },
      });
    });

    it('throws when resetting a missing account', async () => {
      const { mock, service } = createService();
      mock.user.findUnique.mockResolvedValue(null);

      await expect(
        service.resetPassword('missing', { newPassword: 'newpassword123' }),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
