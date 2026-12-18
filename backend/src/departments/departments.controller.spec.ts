import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionsGuard } from '../auth/permissions.guard';
import { PERMISSIONS_KEY } from '../auth/require-permissions.decorator';
import { AUDIT_KEY } from '../common/audit/audit.decorator';
import { DepartmentsController } from './departments.controller';

describe('DepartmentsController', () => {
  const reflector = new Reflector();

  it('protects read routes with doctors:read', () => {
    for (const handler of [
      DepartmentsController.prototype.findAll,
      DepartmentsController.prototype.findOne,
    ]) {
      expect(reflector.get<string[]>(PERMISSIONS_KEY, handler)).toEqual([
        'doctors:read',
      ]);
    }
  });

  it('protects write routes with doctors:write', () => {
    for (const handler of [
      DepartmentsController.prototype.create,
      DepartmentsController.prototype.update,
      DepartmentsController.prototype.remove,
    ]) {
      expect(reflector.get<string[]>(PERMISSIONS_KEY, handler)).toEqual([
        'doctors:write',
      ]);
    }
  });

  it('audits department mutations', () => {
    expect(
      reflector.get(AUDIT_KEY, DepartmentsController.prototype.create),
    ).toEqual({ action: 'DEPARTMENT_CREATED', entity: 'Department' });
    expect(
      reflector.get(AUDIT_KEY, DepartmentsController.prototype.update),
    ).toEqual({ action: 'DEPARTMENT_UPDATED', entity: 'Department' });
    expect(
      reflector.get(AUDIT_KEY, DepartmentsController.prototype.remove),
    ).toEqual({ action: 'DEPARTMENT_DELETED', entity: 'Department' });
  });

  it('blocks doctors from department administration', () => {
    const guard = new PermissionsGuard(reflector);
    const context = {
      getHandler: () => DepartmentsController.prototype.create,
      getClass: () => DepartmentsController,
      switchToHttp: () => ({
        getRequest: () => ({
          user: {
            id: 'user-1',
            email: 'doctor@example.test',
            role: 'DOCTOR',
            status: 'ACTIVE',
            permissions: ['doctors:read'],
          },
        }),
      }),
    } as unknown as ExecutionContext;

    expect(() => guard.canActivate(context)).toThrow(
      'Missing required permission: doctors:write',
    );
  });
});
