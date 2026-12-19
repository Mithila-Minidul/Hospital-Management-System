import { BadRequestException, Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client';
import { formatPersonName } from '../common/format/person-name';
import {
  buildPaginatedResult,
  getPagination,
} from '../common/pagination/pagination';
import { PrismaService } from '../prisma/prisma.service';
import type { AuditLogQueryDto } from './dto/audit-log-query.dto';

const auditSelect = {
  id: true,
  action: true,
  entity: true,
  entityId: true,
  timestamp: true,
  user: {
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      avatarUrl: true,
      role: { select: { name: true } },
    },
  },
} satisfies Prisma.AuditLogSelect;

type AuditRecord = Prisma.AuditLogGetPayload<{ select: typeof auditSelect }>;

@Injectable()
export class AuditLogsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: AuditLogQueryDto) {
    const pagination = getPagination(query);
    const where = buildAuditWhere(query);
    const sortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';

    const [total, logs] = await Promise.all([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        orderBy: [{ timestamp: sortOrder }, { id: sortOrder }],
        skip: pagination.skip,
        take: pagination.take,
        select: auditSelect,
      }),
    ]);

    return buildPaginatedResult(
      logs.map((log) => this.serialize(log)),
      total,
      pagination,
    );
  }

  async getOverview() {
    const now = new Date();
    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    );
    const last7DaysStart = new Date(startOfToday);
    last7DaysStart.setDate(last7DaysStart.getDate() - 6);

    const [
      total,
      today,
      last7Days,
      actorRows,
      actionRows,
      entityRows,
      latest,
    ] = await Promise.all([
      this.prisma.auditLog.count(),
      this.prisma.auditLog.count({
        where: { timestamp: { gte: startOfToday } },
      }),
      this.prisma.auditLog.count({
        where: { timestamp: { gte: last7DaysStart } },
      }),
      this.prisma.auditLog.findMany({
        distinct: ['userId'],
        select: { userId: true },
      }),
      this.prisma.auditLog.findMany({
        distinct: ['action'],
        select: { action: true },
        orderBy: { action: 'asc' },
      }),
      this.prisma.auditLog.findMany({
        distinct: ['entity'],
        select: { entity: true },
        orderBy: { entity: 'asc' },
      }),
      this.prisma.auditLog.aggregate({ _max: { timestamp: true } }),
    ]);

    return {
      total,
      today,
      last7Days,
      distinctActors: actorRows.length,
      actions: actionRows.map((row) => row.action),
      entities: entityRows.map((row) => row.entity),
      latestAt: latest._max.timestamp ?? null,
    };
  }

  private serialize(log: AuditRecord) {
    const fullName =
      [log.user.firstName, log.user.lastName]
        .map((part) => part?.trim())
        .filter(Boolean)
        .join(' ') || formatPersonName(log.user.email);

    return {
      id: log.id,
      action: log.action,
      entity: log.entity,
      entityId: log.entityId,
      timestamp: log.timestamp,
      user: {
        id: log.user.id,
        email: log.user.email,
        fullName,
        avatarUrl: log.user.avatarUrl,
        role: log.user.role.name,
      },
    };
  }
}

export function parseAuditDateRange(from?: string, to?: string) {
  const parseKey = (value: string) => {
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(year, month - 1, day);

    if (
      date.getFullYear() !== year ||
      date.getMonth() !== month - 1 ||
      date.getDate() !== day
    ) {
      throw new BadRequestException('from and to must be valid YYYY-MM-DD dates');
    }

    return date;
  };

  const start = from ? parseKey(from) : undefined;
  let endExclusive: Date | undefined;

  if (to) {
    const end = parseKey(to);
    endExclusive = new Date(end.getFullYear(), end.getMonth(), end.getDate() + 1);
  }

  if (start && endExclusive && start.getTime() >= endExclusive.getTime()) {
    throw new BadRequestException('from must be on or before to');
  }

  return { from: start, toExclusive: endExclusive };
}

function buildAuditWhere(query: AuditLogQueryDto): Prisma.AuditLogWhereInput {
  const where: Prisma.AuditLogWhereInput = {};
  const range = parseAuditDateRange(query.from, query.to);

  if (range.from || range.toExclusive) {
    const timestamp: Prisma.DateTimeFilter = {};
    if (range.from) timestamp.gte = range.from;
    if (range.toExclusive) timestamp.lt = range.toExclusive;
    where.timestamp = timestamp;
  }

  if (query.action?.trim()) where.action = query.action.trim();
  if (query.entity?.trim()) where.entity = query.entity.trim();
  if (query.userId?.trim()) where.userId = query.userId.trim();

  const search = query.search?.trim();
  if (search) {
    const tokens = search.split(/\s+/).filter(Boolean).slice(0, 5);
    where.OR = [
      { action: { contains: search, mode: 'insensitive' } },
      { entity: { contains: search, mode: 'insensitive' } },
      { entityId: { contains: search, mode: 'insensitive' } },
      { user: { is: { email: { contains: search, mode: 'insensitive' } } } },
      {
        user: {
          is: { firstName: { contains: search, mode: 'insensitive' } },
        },
      },
      {
        user: {
          is: { lastName: { contains: search, mode: 'insensitive' } },
        },
      },
      ...(tokens.length > 1
        ? [
            {
              AND: tokens.map(
                (token): Prisma.AuditLogWhereInput => ({
                  OR: [
                    { action: { contains: token, mode: 'insensitive' } },
                    { entity: { contains: token, mode: 'insensitive' } },
                    { entityId: { contains: token, mode: 'insensitive' } },
                    {
                      user: {
                        is: {
                          email: { contains: token, mode: 'insensitive' },
                        },
                      },
                    },
                    {
                      user: {
                        is: {
                          firstName: {
                            contains: token,
                            mode: 'insensitive',
                          },
                        },
                      },
                    },
                    {
                      user: {
                        is: {
                          lastName: { contains: token, mode: 'insensitive' },
                        },
                      },
                    },
                  ],
                }),
              ),
            },
          ]
        : []),
    ];
  }

  return where;
}
