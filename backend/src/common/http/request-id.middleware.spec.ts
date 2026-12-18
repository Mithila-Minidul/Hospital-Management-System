import type { NextFunction, Request, Response } from 'express';
import { REQUEST_ID_HEADER, requestIdMiddleware } from './request-id.middleware';

function createResponse() {
  return {
    locals: {} as Record<string, unknown>,
    setHeader: jest.fn(),
  } as unknown as Response;
}

describe('requestIdMiddleware', () => {
  it('reuses a valid client request id', () => {
    const request = {
      headers: { [REQUEST_ID_HEADER]: 'client-request-123' },
    } as unknown as Request;
    const response = createResponse();
    const next = jest.fn() as NextFunction;

    requestIdMiddleware(request, response, next);

    expect(response.locals.requestId).toBe('client-request-123');
    expect(response.setHeader).toHaveBeenCalledWith(
      REQUEST_ID_HEADER,
      'client-request-123',
    );
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('generates a uuid when the header is missing', () => {
    const request = { headers: {} } as unknown as Request;
    const response = createResponse();
    const next = jest.fn() as NextFunction;

    requestIdMiddleware(request, response, next);

    expect(response.locals.requestId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
    expect(next).toHaveBeenCalledTimes(1);
  });
});