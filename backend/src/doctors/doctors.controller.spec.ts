import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionsGuard } from '../auth/permissions.guard';
import { PERMISSIONS_KEY } from '../auth/require-permissions.decorator';
import { AUDIT_KEY } from '../common/audit/audit.decorator';
import { DoctorsController } from './doctors.controller';

describe('DoctorsController', () => {
  const reflector = new Reflector();

  it('protects doctor and schedule reads with doctors:read', () => {
    for (const handler of [
      DoctorsController.prototype.findAll,
      DoctorsController.prototype.findOne,
      DoctorsController.prototype.findSchedules,
    ]) {
      expect(reflector.get<string[]>(PERMISSIONS_KEY, handler)).toEqual([
        'doctors:read',
      ]);
    }
  });

  it('protects doctor and schedule writes with doctors:write', () => {
    for (const handler of [
      DoctorsController.prototype.create,
      DoctorsController.prototype.update,
      DoctorsController.prototype.addSchedule,
      DoctorsController.prototype.updateSchedule,
      DoctorsController.prototype.removeSchedule,
    ]) {
      expect(reflector.get<string[]>(PERMISSIONS_KEY, handler)).toEqual([
        'doctors:write',
      ]);
    }
  });

  it('audits doctor and schedule mutations', () => {
    expect(
      reflector.get(AUDIT_KEY, DoctorsController.prototype.create),
    ).toEqual({ action: 'DOCTOR_CREATED', entity: 'Doctor' });
    expect(
      reflector.get(AUDIT_KEY, DoctorsController.prototype.update),
    ).toEqual({ action: 'DOCTOR_UPDATED', entity: 'Doctor' });
    expect(
      reflector.get(AUDIT_KEY, DoctorsController.prototype.addSchedule),
    ).toEqual({
      action: 'DOCTOR_SCHEDULE_CREATED',
      entity: 'DoctorSchedule',
    });
    expect(
      reflector.get(AUDIT_KEY, DoctorsController.prototype.updateSchedule),
    ).toEqual({
      action: 'DOCTOR_SCHEDULE_UPDATED',
      entity: 'DoctorSchedule',
    });
    expect(
      reflector.get(AUDIT_KEY, DoctorsController.prototype.removeSchedule),
    ).toEqual({
      action: 'DOCTOR_SCHEDULE_DELETED',
      entity: 'DoctorSchedule',
    });
  });

  it('blocks doctors from managing doctor records', () => {
    const guard = new PermissionsGuard(reflector);
    const context = {
      getHandler: () => DoctorsController.prototype.create,
      getClass: () => DoctorsController,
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
