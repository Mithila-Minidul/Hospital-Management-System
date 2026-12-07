import { ArgumentsHost, Logger, UnauthorizedException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AllExceptionsFilter } from './all-exceptions.filter';

function createHost(request: Partial<Request>, response: Partial<Response>) {
  return {
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => response,
    }),
  } as unknown as ArgumentsHost;
}

function createResponse(requestId = 'request-1') {
  return {
    locals: { requestId },
    status: jest.fn().mockReturnThis(),
    json: jest.fn(),
  } as unknown as Response;
}

describe('AllExceptionsFilter', () => {
  let errorSpy: jest.SpyInstance;

  beforeEach(() => {
    errorSpy = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
  });

  afterEach(() => {
    errorSpy.mockRestore();
  });

  it('keeps the http exception message and adds request context', () => {
    const response = createResponse('request-1');
    const host = createHost(
      { method: 'GET', path: '/api/auth/me' },
      response,
    );

    new AllExceptionsFilter().catch(
      new UnauthorizedException('Missing bearer token'),
      host,
    );

    expect(response.status).toHaveBeenCalledWith(401);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 401,
        message: 'Missing bearer token',
        requestId: 'request-1',
        path: '/api/auth/me',
      }),
    );
  });

  it('does not leak internal error details', () => {
    const response = createResponse('request-2');
    const host = createHost(
      { method: 'POST', path: '/api/patients' },
      response,
    );

    new AllExceptionsFilter().catch(new Error('database exploded'), host);

    expect(response.status).toHaveBeenCalledWith(500);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 500,
        message: 'Internal server error',
        requestId: 'request-2',
      }),
    );
  });
});