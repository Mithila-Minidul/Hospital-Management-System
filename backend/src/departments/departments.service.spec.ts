import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { DepartmentsService } from './departments.service';

function departmentRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: 'department-1',
    name: 'Cardiology',
    description: 'Heart care',
    location: 'Level 3',
    phone: '+94 11 245 8110',
    createdAt: new Date('2026-01-01T08:00:00.000Z'),
    updatedAt: new Date('2026-01-02T08:00:00.000Z'),
    _count: { doctors: 2, employees: 1 },
    ...overrides,
  };
}

function createPrismaMock() {
  return {
    department: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };
}

function createService(mock = createPrismaMock()) {
  return {
    mock,
    service: new DepartmentsService(mock as unknown as PrismaService),
  };
}

describe('DepartmentsService', () => {
  it('lists departments with doctor and employee counts', async () => {
    const { mock, service } = createService();
    mock.department.findMany.mockResolvedValue([departmentRecord()]);

    const result = await service.findAll();

    expect(result.items[0]).toEqual({
      id: 'department-1',
      name: 'Cardiology',
      description: 'Heart care',
      location: 'Level 3',
      phone: '+94 11 245 8110',
      doctorCount: 2,
      employeeCount: 1,
      createdAt: '2026-01-01T08:00:00.000Z',
      updatedAt: '2026-01-02T08:00:00.000Z',
    });
  });

  it('returns department doctors with display names', async () => {
    const { mock, service } = createService();
    mock.department.findUnique.mockResolvedValue(
      departmentRecord({
        doctors: [
          {
            id: 'doctor-1',
            firstName: 'Anushka',
            lastName: 'Perera',
            specialization: 'Consultant Cardiologist',
            user: { email: 'anushka@example.test', status: 'ACTIVE' },
          },
        ],
      }),
    );

    const result = await service.findOne('department-1');

    expect(result.doctors).toEqual([
      {
        id: 'doctor-1',
        name: 'Anushka Perera',
        email: 'anushka@example.test',
        status: 'ACTIVE',
        specialization: 'Consultant Cardiologist',
      },
    ]);
  });

  it('throws when a department is missing', async () => {
    const { mock, service } = createService();
    mock.department.findUnique.mockResolvedValue(null);

    await expect(service.findOne('missing')).rejects.toThrow(NotFoundException);
  });

  it('normalizes names and rejects duplicates case-insensitively', async () => {
    const { mock, service } = createService();
    mock.department.findFirst.mockResolvedValue({ id: 'existing' });

    await expect(
      service.create({ name: '  Heart   Care  ', description: '  ' }),
    ).rejects.toThrow(ConflictException);

    expect(mock.department.findFirst).toHaveBeenCalledWith({
      where: {
        name: { equals: 'Heart Care', mode: 'insensitive' },
      },
      select: { id: true },
    });
    expect(mock.department.create).not.toHaveBeenCalled();
  });

  it('creates a department with optional fields', async () => {
    const { mock, service } = createService();
    mock.department.findFirst.mockResolvedValue(null);
    mock.department.create.mockResolvedValue({ id: 'department-1' });
    mock.department.findUnique.mockResolvedValue(
      departmentRecord({ description: null, phone: null }),
    );

    const result = await service.create({
      name: '  Cardiology  ',
      location: 'Level 3',
    });

    expect(mock.department.create).toHaveBeenCalledWith({
      data: {
        name: 'Cardiology',
        description: null,
        location: 'Level 3',
        phone: null,
      },
      select: { id: true },
    });
    expect(result.id).toBe('department-1');
  });

  it('rejects an update without changes', async () => {
    const { mock, service } = createService();
    mock.department.findUnique.mockResolvedValue({
      id: 'department-1',
      name: 'Cardiology',
    });

    await expect(service.update('department-1', {})).rejects.toThrow(
      new BadRequestException('No department changes were supplied'),
    );
    expect(mock.department.update).not.toHaveBeenCalled();
  });

  it('clears optional department fields', async () => {
    const { mock, service } = createService();
    mock.department.findUnique
      .mockResolvedValueOnce({ id: 'department-1', name: 'Cardiology' })
      .mockResolvedValueOnce(departmentRecord({ description: null }));
    mock.department.update.mockResolvedValue({});

    await service.update('department-1', { description: null });

    expect(mock.department.update).toHaveBeenCalledWith({
      where: { id: 'department-1' },
      data: { description: null },
    });
  });

  it('prevents removing a department with staff assigned', async () => {
    const { mock, service } = createService();
    mock.department.findUnique.mockResolvedValue({
      id: 'department-1',
      _count: { doctors: 1, employees: 0 },
    });

    await expect(service.remove('department-1')).rejects.toThrow(
      ConflictException,
    );
    expect(mock.department.delete).not.toHaveBeenCalled();
  });

  it('removes an empty department', async () => {
    const { mock, service } = createService();
    mock.department.findUnique.mockResolvedValue({
      id: 'department-1',
      _count: { doctors: 0, employees: 0 },
    });
    mock.department.delete.mockResolvedValue({});

    await expect(service.remove('department-1')).resolves.toEqual({
      id: 'department-1',
      success: true,
    });
  });
});
