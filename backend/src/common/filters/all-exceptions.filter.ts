import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

const logger = new Logger('Exceptions');

type MulterErrorLike = Error & {
  name: 'MulterError';
  code?: string;
};

function isMulterError(exception: unknown): exception is MulterErrorLike {
  return exception instanceof Error && exception.name === 'MulterError';
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();
    const multerError = isMulterError(exception);

    const status = multerError
      ? exception.code === 'LIMIT_FILE_SIZE'
        ? HttpStatus.PAYLOAD_TOO_LARGE
        : HttpStatus.BAD_REQUEST
      : exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const payload =
      exception instanceof HttpException ? exception.getResponse() : null;

    let message: string | string[] = 'Internal server error';
    let error: string | undefined;

    if (multerError) {
      message =
        exception.code === 'LIMIT_FILE_SIZE'
          ? 'The uploaded file is too large'
          : 'The file could not be uploaded';
      error = 'Bad Request';
    } else if (typeof payload === 'string') {
      message = payload;
    } else if (payload && typeof payload === 'object') {
      const body = payload as { message?: string | string[]; error?: string };

      if (body.message) message = body.message;
      if (body.error) error = body.error;
    }

    const requestId =
      typeof response.locals.requestId === 'string'
        ? response.locals.requestId
        : null;

    if (status >= 500) {
      logger.error(
        JSON.stringify({
          requestId,
          method: request.method,
          path: request.path,
          statusCode: status,
          message: Array.isArray(message) ? message.join(', ') : message,
          stack:
            exception instanceof Error ? exception.stack : String(exception),
        }),
      );
    }

    response.status(status).json({
      statusCode: status,
      message,
      error,
      requestId,
      timestamp: new Date().toISOString(),
      path: request.path,
    });
  }
}
