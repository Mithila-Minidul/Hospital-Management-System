import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { AuditLogsService, parseAuditDateRange } from './audit-logs.service';

function createPrismaMock() {
  const mock = {
    auditLog: {
      count: jest.fn(),
      findMany: jest.fn(),
      aggregate: jest.fn(),
    },
  };
  return mock;
}

describe('parseAuditDateRange', () => {
  it('builds an inclusive local-day range', () => {
    const range = parseAuditDateRange('2026-01-01', '2026-01-03');

    expect(range.from?.getFullYear()).toBe(2026);
    expect(range.from?.getMonth()).toBe(0);
    expect(range.from?.getDate()).toBe(1);
    expect(range.toExclusive?.getFullYear()).toBe(2026);
    expect(range.toExclusive?.getMonth()).toBe(0);
    expect(range.toExclusive?.getDate()).toBe(4);
  });

  it('rejects impossible dates', () => {
    expect(() => parseAuditDateRange('2026-02-31')).toThrow(
      BadRequestException,
    );
    expect(() => parseAuditDateRange(undefined, '2026-13-01')).toThrow(
      BadRequestException,
    );
  });

  it('rejects a from date after the to date', () => {
    expect(() =>
      parseAuditDateRange('2026-02-01', '2026-01-01'),
    ).toThrow(BadRequestException);
  });
});

describe('AuditLogsService', () => {
  it('filters, paginates and serializes audit logs', async () => {
    const mock = createPrismaMock();
    const service = new AuditLogsService(mock as unknown as PrismaService);

    mock.auditLog.count.mockResolvedValue(1);
    mock.auditLog.findMany.mockResolvedValue([
      {
        id: 'log-1',
        action: 'USER_LOGIN',
        entity: 'User',
        entityId: 'user-1',
        timestamp: new Date('2026-01-02T08:00:00.000Z'),
        user: {
          id: 'user-1',
          email: 'demo.admin@medicore.test',
          firstName: 'Demo',
          lastName: 'Admin',
          role: { name: 'ADMIN' },
        },
      },
    ]);

    const result = await service.findAll({
      page: 1,
      pageSize: 20,
      search: 'login',
      action: 'USER_LOGIN',
      entity: 'User',
      from: '2026-01-01',
      to: '2026-01-31',
      sortOrder: 'desc',
    });

    const args = mock.auditLog.findMany.mock.calls[0][0];
    expect(args.where.action).toBe('USER_LOGIN');
    expect(args.where.entity).toBe('User');
    expect(args.where.timestamp.gte).toBeInstanceOf(Date);
    expect(args.where.timestamp.lt).toBeInstanceOf(Date);
    expect(args.where.OR).toEqual(
      expect.arrayContaining([
        { action: { contains: 'login', mode: 'insensitive' } },
        { entity: { contains: 'login', mode: 'insensitive' } },
      ]),
    );
    expect(args.orderBy).toEqual([
      { timestamp: 'desc' },
      { id: 'desc' },
    ]);
    expect(result.items[0]).toMatchObject({
      id: 'log-1',
      action: 'USER_LOGIN',
      user: {
        id: 'user-1',
        fullName: 'Demo Admin',
        role: 'ADMIN',
      },
    });
    expect(result.meta.total).toBe(1);
  });

  it('supports multi-word name searches across first and last name', async () => {
    const mock = createPrismaMock();
    const service = new AuditLogsService(mock as unknown as PrismaService);

    mock.auditLog.count.mockResolvedValue(0);
    mock.auditLog.findMany.mockResolvedValue([]);

    await service.findAll({ page: 1, pageSize: 20, search: 'Demo Admin' });

    const args = mock.auditLog.findMany.mock.calls[0][0];
    expect(args.where.OR).toEqual(
      expect.arrayContaining([
        {
          AND: [
            expect.objectContaining({
              OR: expect.arrayContaining([
                { action: { contains: 'Demo', mode: 'insensitive' } },
                {
                  user: {
                    is: {
                      firstName: { contains: 'Demo', mode: 'insensitive' },
                    },
                  },
                },
              ]),
            }),
            expect.objectContaining({
              OR: expect.arrayContaining([
                { action: { contains: 'Admin', mode: 'insensitive' } },
                {
                  user: {
                    is: {
                      lastName: { contains: 'Admin', mode: 'insensitive' },
                    },
                  },
                },
              ]),
            }),
          ],
        },
      ]),
    );
  });

  it('returns overview counts, options and latest timestamp', async () => {
    const mock = createPrismaMock();
    const service = new AuditLogsService(mock as unknown as PrismaService);
    const latestAt = new Date('2026-02-01T10:00:00.000Z');

    mock.auditLog.count
      .mockResolvedValueOnce(42)
      .mockResolvedValueOnce(3)
      .mockResolvedValueOnce(12);
    mock.auditLog.findMany
      .mockResolvedValueOnce([{ userId: 'u1' }, { userId: 'u2' }])
      .mockResolvedValueOnce([{ action: 'USER_LOGIN' }, { action: 'PATIENT_CREATED' }])
      .mockResolvedValueOnce([{ entity: 'Patient' }, { entity: 'User' }]);
    mock.auditLog.aggregate.mockResolvedValue({ _max: { timestamp: latestAt } });

    const overview = await service.getOverview();

    expect(overview).toEqual({
      total: 42,
      today: 3,
      last7Days: 12,
      distinctActors: 2,
      actions: ['USER_LOGIN', 'PATIENT_CREATED'],
      entities: ['Patient', 'User'],
      latestAt,
    });
  });
});
