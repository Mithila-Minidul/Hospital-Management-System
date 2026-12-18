import { Reflector } from '@nestjs/core';
import { PERMISSIONS_KEY } from '../auth/require-permissions.decorator';
import { AuditLogsController } from './audit-logs.controller';

describe('AuditLogsController', () => {
  const reflector = new Reflector();

  it('requires audit:read on every route', () => {
    for (const handler of [
      AuditLogsController.prototype.getOverview,
      AuditLogsController.prototype.findAll,
    ]) {
      expect(reflector.get<string[]>(PERMISSIONS_KEY, handler)).toEqual([
        'audit:read',
      ]);
    }
  });
});
