import { Controller, Get, Query } from '@nestjs/common';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { AuditLogsService } from './audit-logs.service';
import { AuditLogQueryDto } from './dto/audit-log-query.dto';

@Controller('audit-logs')
export class AuditLogsController {
  constructor(private readonly auditLogs: AuditLogsService) {}

  @Get('overview')
  @RequirePermissions('audit:read')
  getOverview() {
    return this.auditLogs.getOverview();
  }

  @Get()
  @RequirePermissions('audit:read')
  findAll(@Query() query: AuditLogQueryDto) {
    return this.auditLogs.findAll(query);
  }
}
