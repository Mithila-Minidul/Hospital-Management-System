import type { Response } from 'express';
import {
  REFRESH_COOKIE_PATH,
  REFRESH_TOKEN_COOKIE,
  REFRESH_TOKEN_TTL_MS,
  REMEMBER_ME_COOKIE,
} from './auth.constants';
import { AuthController } from './auth.controller';
import type { AuthService } from './auth.service';

function createResponse() {
  return {
    cookie: jest.fn(),
    clearCookie: jest.fn(),
  };
}

function createController() {
  const auth = {
    login: jest.fn().mockResolvedValue({
      accessToken: 'access-1',
      refreshToken: 'refresh-1',
      user: { id: 'user-1' },
    }),
    refresh: jest.fn().mockResolvedValue({
      accessToken: 'access-2',
      refreshToken: 'refresh-2',
      user: { id: 'user-1' },
    }),
    logout: jest.fn().mockResolvedValue(undefined),
  };

  return {
    auth,
    controller: new AuthController(auth as unknown as AuthService),
  };
}

describe('AuthController remember me', () => {
  it('sets persistent cookies when remember me is checked', async () => {
    const { controller } = createController();
    const res = createResponse();

    await controller.login(
      { email: 'staff@medicore.test', password: 'secret', rememberMe: true },
      res as unknown as Response,
    );

    expect(res.cookie).toHaveBeenCalledWith(
      REFRESH_TOKEN_COOKIE,
      'refresh-1',
      expect.objectContaining({
        httpOnly: true,
        path: REFRESH_COOKIE_PATH,
        maxAge: REFRESH_TOKEN_TTL_MS,
      }),
    );
    expect(res.cookie).toHaveBeenCalledWith(
      REMEMBER_ME_COOKIE,
      '1',
      expect.objectContaining({ maxAge: REFRESH_TOKEN_TTL_MS }),
    );
  });

  it('uses browser-session cookies when remember me is not checked', async () => {
    const { controller } = createController();
    const res = createResponse();

    await controller.login(
      { email: 'staff@medicore.test', password: 'secret' },
      res as unknown as Response,
    );

    const refreshOptions = res.cookie.mock.calls[0]?.[2] as Record<
      string,
      unknown
    >;
    const rememberOptions = res.cookie.mock.calls[1]?.[2] as Record<
      string,
      unknown
    >;

    expect(res.cookie).toHaveBeenCalledWith(
      REFRESH_TOKEN_COOKIE,
      'refresh-1',
      expect.objectContaining({ path: REFRESH_COOKIE_PATH }),
    );
    expect(res.cookie).toHaveBeenCalledWith(
      REMEMBER_ME_COOKIE,
      '0',
      expect.any(Object),
    );
    expect(refreshOptions).not.toHaveProperty('maxAge');
    expect(rememberOptions).not.toHaveProperty('maxAge');
  });

  it('keeps the remembered cookie policy when rotating tokens', async () => {
    const { auth, controller } = createController();
    const res = createResponse();

    await controller.refresh(
      {
        cookies: {
          [REFRESH_TOKEN_COOKIE]: 'old-refresh',
          [REMEMBER_ME_COOKIE]: '1',
        },
      } as never,
      res as unknown as Response,
    );

    expect(auth.refresh).toHaveBeenCalledWith('old-refresh', true);
    expect(res.cookie).toHaveBeenCalledWith(
      REFRESH_TOKEN_COOKIE,
      'refresh-2',
      expect.objectContaining({ maxAge: REFRESH_TOKEN_TTL_MS }),
    );
  });

  it('clears both session cookies on logout', async () => {
    const { controller } = createController();
    const res = createResponse();

    await controller.logout(
      { cookies: { [REFRESH_TOKEN_COOKIE]: 'refresh-1' } } as never,
      res as unknown as Response,
    );

    expect(res.clearCookie).toHaveBeenCalledWith(REFRESH_TOKEN_COOKIE, {
      path: REFRESH_COOKIE_PATH,
    });
    expect(res.clearCookie).toHaveBeenCalledWith(REMEMBER_ME_COOKIE, {
      path: REFRESH_COOKIE_PATH,
    });
  });
});
