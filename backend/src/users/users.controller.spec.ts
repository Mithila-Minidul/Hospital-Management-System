import { Reflector } from '@nestjs/core';
import { PERMISSIONS_KEY } from '../auth/require-permissions.decorator';
import { AUDIT_KEY } from '../common/audit/audit.decorator';
import { UsersController } from './users.controller';

describe('UsersController', () => {
  const reflector = new Reflector();

  it('requires users:manage on every route', () => {
    for (const handler of [
      UsersController.prototype.getSummary,
      UsersController.prototype.getRoles,
      UsersController.prototype.findAll,
      UsersController.prototype.create,
      UsersController.prototype.update,
      UsersController.prototype.updateStatus,
      UsersController.prototype.resetPassword,
      UsersController.prototype.remove,
    ]) {
      expect(reflector.get<string[]>(PERMISSIONS_KEY, handler)).toEqual([
        'users:manage',
      ]);
    }
  });

  it('audits user mutations', () => {
    expect(
      reflector.get(AUDIT_KEY, UsersController.prototype.create),
    ).toEqual({ action: 'USER_CREATED', entity: 'User' });
    expect(
      reflector.get(AUDIT_KEY, UsersController.prototype.update),
    ).toEqual({ action: 'USER_UPDATED', entity: 'User' });
    expect(
      reflector.get(AUDIT_KEY, UsersController.prototype.updateStatus),
    ).toEqual({ action: 'USER_STATUS_CHANGED', entity: 'User' });
    expect(
      reflector.get(AUDIT_KEY, UsersController.prototype.resetPassword),
    ).toEqual({ action: 'USER_PASSWORD_RESET', entity: 'User' });
    expect(
      reflector.get(AUDIT_KEY, UsersController.prototype.remove),
    ).toEqual({ action: 'USER_DELETED', entity: 'User' });
  });
});
