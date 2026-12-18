import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { mergeMap } from 'rxjs';
import { PrismaService } from '../../prisma/prisma.service';
import { AUDIT_KEY, type AuditMetadata } from './audit.decorator';
import { SKIP_AUDIT_KEY } from './skip-audit.decorator';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

type RequestWithUser = Request & {
  user?: { id: string };
};

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditInterceptor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler) {
    const request = context.switchToHttp().getRequest<RequestWithUser>();

    if (!MUTATING_METHODS.has(request.method)) {
      return next.handle();
    }

    const skip = this.reflector.getAllAndOverride<boolean>(SKIP_AUDIT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (skip) {
      return next.handle();
    }

    const userId = request.user?.id;

    if (!userId) {
      this.logger.warn(
        `Skipping audit log for unauthenticated ${request.method} ${request.path}`,
      );
      return next.handle();
    }

    const metadata = this.reflector.getAllAndOverride<AuditMetadata>(
      AUDIT_KEY,
      [context.getHandler(), context.getClass()],
    );

    return next.handle().pipe(
      mergeMap(async (response) => {
        await this.record(userId, metadata, request, response);
        return response;
      }),
    );
  }

  private async record(
    userId: string,
    metadata: AuditMetadata | undefined,
    request: RequestWithUser,
    response: unknown,
  ) {
    const action = metadata?.action ?? `${request.method} ${request.path}`;
    const entity = metadata?.entity ?? this.inferEntity(request);
    const entityId = this.extractEntityId(request, response);

    try {
      await this.prisma.auditLog.create({
        data: {
          userId,
          action,
          entity,
          entityId,
        },
      });
    } catch (error) {
      this.logger.error(
        `Failed to write audit log for ${action}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  private extractEntityId(request: RequestWithUser, response: unknown) {
    if (
      response &&
      typeof response === 'object' &&
      'id' in response &&
      typeof (response as { id?: unknown }).id === 'string'
    ) {
      return (response as { id: string }).id;
    }

    return typeof request.params?.id === 'string' ? request.params.id : null;
  }

  private inferEntity(request: RequestWithUser) {
    const segments = request.path.split('/').filter(Boolean);
    const resource = segments[0] === 'api' ? segments[1] : segments[0];

    if (!resource) return 'Unknown';

    return resource.charAt(0).toUpperCase() + resource.slice(1);
  }
}