import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionsGuard } from './permissions.guard';

function createContext(user?: { permissions: string[] }) {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  } as unknown as ExecutionContext;
}

function createGuard(required?: string[]) {
  const reflector = {
    getAllAndOverride: jest.fn().mockReturnValue(required),
  } as unknown as Reflector;

  return new PermissionsGuard(reflector);
}

describe('PermissionsGuard', () => {
  it('allows routes with no required permissions', () => {
    expect(createGuard().canActivate(createContext())).toBe(true);
  });

  it('allows a user with every required permission', () => {
    const guard = createGuard(['patients:read', 'patients:write']);

    expect(
      guard.canActivate(
        createContext({ permissions: ['patients:read', 'patients:write'] }),
      ),
    ).toBe(true);
  });

  it('rejects a user missing a permission', () => {
    const guard = createGuard(['users:manage']);

    expect(() =>
      guard.canActivate(createContext({ permissions: ['patients:read'] })),
    ).toThrow('Missing required permission: users:manage');
  });
});