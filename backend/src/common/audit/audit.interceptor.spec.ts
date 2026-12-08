import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { firstValueFrom, of } from 'rxjs';
import { PrismaService } from '../../prisma/prisma.service';
import { AUDIT_KEY } from './audit.decorator';
import { AuditInterceptor } from './audit.interceptor';
import { SKIP_AUDIT_KEY } from './skip-audit.decorator';

function createContext(request: Record<string, unknown>) {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as unknown as ExecutionContext;
}

function createReflector(options?: {
  skip?: boolean;
  metadata?: { action: string; entity: string };
}) {
  return {
    getAllAndOverride: jest.fn((key: string) => {
      if (key === SKIP_AUDIT_KEY) return options?.skip ?? false;
      if (key === AUDIT_KEY) return options?.metadata;
      return undefined;
    }),
  } as unknown as Reflector;
}

function createPrisma() {
  return {
    auditLog: {
      create: jest.fn().mockResolvedValue({}),
    },
  } as unknown as PrismaService;
}

describe('AuditInterceptor', () => {
  it('writes a log for a successful mutation', async () => {
    const prisma = createPrisma();
    const interceptor = new AuditInterceptor(
      prisma,
      createReflector({
        metadata: { action: 'PATIENT_CREATED', entity: 'Patient' },
      }),
    );
    const response = { id: 'patient-1', firstName: 'Amara' };
    const next: CallHandler = { handle: () => of(response) };

    const result = await firstValueFrom(
      interceptor.intercept(
        createContext({
          method: 'POST',
          path: '/api/patients',
          params: {},
          user: { id: 'user-1' },
        }),
        next,
      ),
    );

    expect(result).toEqual(response);
    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: {
        userId: 'user-1',
        action: 'PATIENT_CREATED',
        entity: 'Patient',
        entityId: 'patient-1',
      },
    });
  });

  it('skips routes marked with @SkipAudit', async () => {
    const prisma = createPrisma();
    const interceptor = new AuditInterceptor(
      prisma,
      createReflector({ skip: true }),
    );

    await firstValueFrom(
      interceptor.intercept(
        createContext({
          method: 'POST',
          path: '/api/auth/login',
          params: {},
          user: { id: 'user-1' },
        }),
        { handle: () => of({ success: true }) } as CallHandler,
      ),
    );

    expect(prisma.auditLog.create).not.toHaveBeenCalled();
  });

  it('ignores non-mutating requests', async () => {
    const prisma = createPrisma();
    const interceptor = new AuditInterceptor(prisma, createReflector());

    await firstValueFrom(
      interceptor.intercept(
        createContext({
          method: 'GET',
          path: '/api/patients',
          params: {},
          user: { id: 'user-1' },
        }),
        { handle: () => of([]) } as CallHandler,
      ),
    );

    expect(prisma.auditLog.create).not.toHaveBeenCalled();
  });

  it('falls back to the route when no @Audit metadata is present', async () => {
    const prisma = createPrisma();
    const interceptor = new AuditInterceptor(prisma, createReflector());

    await firstValueFrom(
      interceptor.intercept(
        createContext({
          method: 'POST',
          path: '/api/patients',
          params: {},
          user: { id: 'user-1' },
        }),
        { handle: () => of({ id: 'patient-2' }) } as CallHandler,
      ),
    );

    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: {
        userId: 'user-1',
        action: 'POST /api/patients',
        entity: 'Patients',
        entityId: 'patient-2',
      },
    });
  });
});