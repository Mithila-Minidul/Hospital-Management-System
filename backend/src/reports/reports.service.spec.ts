import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/auth.types';
import type { PrismaService } from '../prisma/prisma.service';
import { ReportsService, parsePeriod } from './reports.service';

function userWith(permissions: string[]): AuthenticatedUser {
  return {
    id: 'user-1',
    email: 'test@hms.test',
    role: 'DOCTOR',
    status: 'ACTIVE',
    permissions,
    firstName: 'Test',
    lastName: 'User',
    gender: 'MALE',
    avatarUrl: null,
  };
}

describe('parsePeriod', () => {
  it('defaults to the last 30 days including today', () => {
    const period = parsePeriod({});
    expect(period.days).toBe(30);
    expect(period.toKey).toBe(period.fromKey >= period.toKey ? period.toKey : period.toKey);
    expect(period.toExclusive.getTime() - period.from.getTime()).toBe(
      30 * 86_400_000,
    );
  });

  it('parses explicit from/to as inclusive days', () => {
    const period = parsePeriod({ from: '2026-01-01', to: '2026-01-07' });
    expect(period.days).toBe(7);
    expect(period.fromKey).toBe('2026-01-01');
    expect(period.toKey).toBe('2026-01-07');
  });

  it('rejects from after to', () => {
    expect(() =>
      parsePeriod({ from: '2026-02-01', to: '2026-01-01' }),
    ).toThrow(BadRequestException);
  });

  it('rejects impossible calendar dates', () => {
    expect(() =>
      parsePeriod({ from: '2026-02-31', to: '2026-03-05' }),
    ).toThrow(BadRequestException);
    expect(() =>
      parsePeriod({ from: '2026-01-01', to: '2026-13-01' }),
    ).toThrow(BadRequestException);
  });

  it('rejects ranges longer than 366 days', () => {
    expect(() =>
      parsePeriod({ from: '2025-01-01', to: '2026-12-31' }),
    ).toThrow(BadRequestException);
  });
});

describe('ReportsService permissions', () => {
  const service = new ReportsService({} as PrismaService);

  it('allows the owning report permission', () => {
    expect(service.canView(userWith(['reports:revenue']), 'revenue')).toBe(true);
    expect(service.canView(userWith(['reports:revenue']), 'patients')).toBe(false);
  });

  it('reports:all unlocks every report including staff', () => {
    const admin = userWith(['reports:all']);
    expect(service.canView(admin, 'staff')).toBe(true);
    expect(service.canView(admin, 'pharmacy')).toBe(true);
  });

  it('rejects a forbidden report before querying', async () => {
    await expect(
      service.getRevenue(userWith(['reports:clinical']), {}),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects the staff report without reports:all', async () => {
    await expect(
      service.getStaff(userWith(['reports:clinical']), {}),
    ).rejects.toThrow(ForbiddenException);
  });
});
