import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/auth.types';
import { formatDoctorName } from '../common/format/person-name';
import { PrismaService } from '../prisma/prisma.service';
import { stockStatusFor } from '../pharmacy/pharmacy.constants';
import { ReportQueryDto } from './dto/report-query.dto';
import {
  APPOINTMENT_STATUS_LABELS,
  INVOICE_CATEGORY_LABELS,
  INVOICE_STATUS_LABELS,
  LAB_STATUS_LABELS,
  MAX_REPORT_DAYS,
  MOVEMENT_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  PRESCRIPTION_STATUS_LABELS,
  REPORT_KINDS,
  REPORT_META,
  type ReportKind,
} from './reports.constants';

export type ReportValueFormat = 'number' | 'currency' | 'percent' | 'hours';

export type ReportSummaryItem = {
  key: string;
  label: string;
  value: number;
  format: ReportValueFormat;
};

export type ReportColumn = {
  key: string;
  label: string;
  format: ReportValueFormat | 'text';
  align?: 'right';
};

export type ReportBreakdown = {
  title: string;
  subtitle?: string;
  columns: ReportColumn[];
  rows: Record<string, string | number>[];
};

export type ReportSeries = {
  title: string;
  metrics: { key: string; label: string; format: ReportValueFormat }[];
  points: { date: string; label: string; values: Record<string, number> }[];
};

export type ReportPayload = {
  kind: ReportKind;
  title: string;
  description: string;
  generatedAt: string;
  period: { from: string; to: string; days: number };
  summary: ReportSummaryItem[];
  series: ReportSeries | null;
  breakdowns: ReportBreakdown[];
};

export type ReportPeriod = {
  from: Date;
  toExclusive: Date;
  fromKey: string;
  toKey: string;
  days: number;
};

const DEFAULT_DAYS = 30;

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview(user: AuthenticatedUser, query: ReportQueryDto) {
    const period = parsePeriod(query);
    const kinds = REPORT_KINDS.filter((kind) => this.canView(user, kind));
    const sections = await Promise.all(
      kinds.map(async (kind) => {
        const report = await this.buildReport(kind, period);
        return {
          kind,
          title: report.title,
          description: report.description,
          href: REPORT_META[kind].href,
          headline: report.summary.slice(0, 3),
        };
      }),
    );

    return {
      generatedAt: new Date().toISOString(),
      period: { from: period.fromKey, to: period.toKey, days: period.days },
      sections,
    };
  }

  getPatients(user: AuthenticatedUser, query: ReportQueryDto) {
    return this.guarded('patients', user, query);
  }

  getAppointments(user: AuthenticatedUser, query: ReportQueryDto) {
    return this.guarded('appointments', user, query);
  }

  getRevenue(user: AuthenticatedUser, query: ReportQueryDto) {
    return this.guarded('revenue', user, query);
  }

  getLaboratory(user: AuthenticatedUser, query: ReportQueryDto) {
    return this.guarded('laboratory', user, query);
  }

  getPharmacy(user: AuthenticatedUser, query: ReportQueryDto) {
    return this.guarded('pharmacy', user, query);
  }

  getStaff(user: AuthenticatedUser, query: ReportQueryDto) {
    return this.guarded('staff', user, query);
  }

  canView(user: AuthenticatedUser, kind: ReportKind) {
    const required = REPORT_META[kind].permission;
    return (
      user.permissions.includes('reports:all') ||
      user.permissions.includes(required)
    );
  }

  private async guarded(
    kind: ReportKind,
    user: AuthenticatedUser,
    query: ReportQueryDto,
  ): Promise<ReportPayload> {
    if (!this.canView(user, kind)) {
      throw new ForbiddenException(
        `You do not have permission to view the ${REPORT_META[kind].title.toLowerCase()}`,
      );
    }
    return this.buildReport(kind, parsePeriod(query));
  }

  private async buildReport(
    kind: ReportKind,
    period: ReportPeriod,
  ): Promise<ReportPayload> {
    switch (kind) {
      case 'patients':
        return this.buildPatients(period);
      case 'appointments':
        return this.buildAppointments(period);
      case 'revenue':
        return this.buildRevenue(period);
      case 'laboratory':
        return this.buildLaboratory(period);
      case 'pharmacy':
        return this.buildPharmacy(period);
      case 'staff':
        return this.buildStaff(period);
    }
  }

  private base(kind: ReportKind, period: ReportPeriod): ReportPayload {
    return {
      kind,
      title: REPORT_META[kind].title,
      description: REPORT_META[kind].description,
      generatedAt: new Date().toISOString(),
      period: { from: period.fromKey, to: period.toKey, days: period.days },
      summary: [],
      series: null,
      breakdowns: [],
    };
  }

  private async buildPatients(period: ReportPeriod): Promise<ReportPayload> {
    const inRange = { gte: period.from, lt: period.toExclusive };
    const [registered, totalAtEnd, genderGroups] = await Promise.all([
      this.prisma.patient.findMany({
        where: { createdAt: inRange },
        select: { createdAt: true, dateOfBirth: true },
      }),
      this.prisma.patient.count({
        where: { createdAt: { lt: period.toExclusive } },
      }),
      this.prisma.patient.groupBy({
        by: ['gender'],
        where: { createdAt: inRange },
        _count: { _all: true },
      }),
    ]);

    const genderLabel = (raw: string) => {
      const g = raw.trim().toLowerCase();
      if (g.startsWith('m')) return 'Male';
      if (g.startsWith('f')) return 'Female';
      return 'Other / unspecified';
    };
    const genderCounts = new Map<string, number>();
    for (const row of genderGroups) {
      const label = genderLabel(row.gender);
      genderCounts.set(label, (genderCounts.get(label) ?? 0) + row._count._all);
    }
    const male = genderCounts.get('Male') ?? 0;
    const female = genderCounts.get('Female') ?? 0;
    const other = registered.length - male - female;

    const ageBands = ['0–17', '18–35', '36–50', '51–65', '66+'];
    const ageCounts = ageBands.map(() => 0);
    for (const patient of registered) {
      const age = ageAt(patient.dateOfBirth, period.toExclusive);
      const idx = age < 18 ? 0 : age < 36 ? 1 : age < 51 ? 2 : age < 66 ? 3 : 4;
      ageCounts[idx] += 1;
    }

    const report = this.base('patients', period);
    report.summary = [
      { key: 'new', label: 'New registrations', value: registered.length, format: 'number' },
      { key: 'total', label: 'Total patients', value: totalAtEnd, format: 'number' },
      { key: 'male', label: 'Male (new)', value: male, format: 'number' },
      { key: 'female', label: 'Female (new)', value: female, format: 'number' },
    ];
    report.series = dailySeries(
      period,
      'Registrations per day',
      [{ key: 'registrations', label: 'Registrations', format: 'number' }],
      registered.map((p) => ({ date: p.createdAt, values: { registrations: 1 } })),
    );
    report.breakdowns = [
      {
        title: 'Registrations by gender',
        columns: [
          { key: 'label', label: 'Gender', format: 'text' },
          { key: 'count', label: 'Patients', format: 'number', align: 'right' },
          { key: 'share', label: 'Share', format: 'percent', align: 'right' },
        ],
        rows: ['Male', 'Female', 'Other / unspecified'].map((label) => ({
          label,
          count:
            label === 'Male' ? male : label === 'Female' ? female : other,
          share: percent(
            label === 'Male' ? male : label === 'Female' ? female : other,
            registered.length,
          ),
        })),
      },
      {
        title: 'New patients by age band',
        subtitle: 'Age at the end of the selected period.',
        columns: [
          { key: 'label', label: 'Age band', format: 'text' },
          { key: 'count', label: 'Patients', format: 'number', align: 'right' },
          { key: 'share', label: 'Share', format: 'percent', align: 'right' },
        ],
        rows: ageBands.map((label, i) => ({
          label,
          count: ageCounts[i],
          share: percent(ageCounts[i], registered.length),
        })),
      },
    ];
    return report;
  }

  private async buildAppointments(
    period: ReportPeriod,
  ): Promise<ReportPayload> {
    const rows = await this.prisma.appointment.findMany({
      where: {
        dateTime: { gte: period.from, lt: period.toExclusive },
      },
      select: {
        dateTime: true,
        status: true,
        doctor: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            user: { select: { email: true } },
            department: { select: { name: true } },
          },
        },
      },
    });

    const total = rows.length;
    const countOf = (status: string) =>
      rows.filter((r) => r.status === status).length;
    const completed = countOf('COMPLETED');
    const noShow = countOf('NO_SHOW');

    type DeptAgg = { total: number; completed: number };
    const byDepartment = new Map<string, DeptAgg>();
    const byDoctor = new Map<string, DeptAgg & { department: string; name: string }>();
    for (const row of rows) {
      const dept = row.doctor.department.name;
      const d = byDepartment.get(dept) ?? { total: 0, completed: 0 };
      d.total += 1;
      if (row.status === 'COMPLETED') d.completed += 1;
      byDepartment.set(dept, d);

      const name = formatDoctorName(
        row.doctor.firstName,
        row.doctor.lastName,
        row.doctor.user.email,
      );
      const doc = byDoctor.get(row.doctor.id) ?? {
        total: 0,
        completed: 0,
        department: dept,
        name,
      };
      doc.total += 1;
      if (row.status === 'COMPLETED') doc.completed += 1;
      byDoctor.set(row.doctor.id, doc);
    }

    const report = this.base('appointments', period);
    report.summary = [
      { key: 'total', label: 'Appointments', value: total, format: 'number' },
      { key: 'completed', label: 'Completed', value: completed, format: 'number' },
      { key: 'completionRate', label: 'Completion rate', value: percent(completed, total), format: 'percent' },
      { key: 'noShowRate', label: 'No-show rate', value: percent(noShow, total), format: 'percent' },
    ];
    report.series = dailySeries(
      period,
      'Appointments per day',
      [
        { key: 'total', label: 'Total', format: 'number' },
        { key: 'completed', label: 'Completed', format: 'number' },
      ],
      rows.map((r) => ({
        date: r.dateTime,
        values: { total: 1, completed: r.status === 'COMPLETED' ? 1 : 0 },
      })),
    );
    report.breakdowns = [
      {
        title: 'By outcome',
        columns: [
          { key: 'label', label: 'Status', format: 'text' },
          { key: 'count', label: 'Appointments', format: 'number', align: 'right' },
          { key: 'share', label: 'Share', format: 'percent', align: 'right' },
        ],
        rows: ['COMPLETED', 'SCHEDULED', 'CANCELLED', 'NO_SHOW']
          .map((status) => ({
            label: APPOINTMENT_STATUS_LABELS[status] ?? status,
            count: countOf(status),
            share: percent(countOf(status), total),
          }))
          .filter((row) => row.count > 0),
      },
      {
        title: 'By department',
        columns: [
          { key: 'label', label: 'Department', format: 'text' },
          { key: 'total', label: 'Appointments', format: 'number', align: 'right' },
          { key: 'completed', label: 'Completed', format: 'number', align: 'right' },
          { key: 'rate', label: 'Completion', format: 'percent', align: 'right' },
        ],
        rows: [...byDepartment.entries()]
          .map(([label, agg]) => ({
            label,
            total: agg.total,
            completed: agg.completed,
            rate: percent(agg.completed, agg.total),
          }))
          .sort((a, b) => b.total - a.total),
      },
      {
        title: 'Busiest doctors',
        subtitle: 'Top 10 by appointments in the period.',
        columns: [
          { key: 'label', label: 'Doctor', format: 'text' },
          { key: 'department', label: 'Department', format: 'text' },
          { key: 'total', label: 'Appointments', format: 'number', align: 'right' },
          { key: 'completed', label: 'Completed', format: 'number', align: 'right' },
        ],
        rows: [...byDoctor.values()]
          .map((agg) => ({
            label: agg.name,
            department: agg.department,
            total: agg.total,
            completed: agg.completed,
          }))
          .sort((a, b) => b.total - a.total)
          .slice(0, 10),
      },
    ];
    return report;
  }

  private async buildRevenue(period: ReportPeriod): Promise<ReportPayload> {
    const inRange = { gte: period.from, lt: period.toExclusive };
    const [invoices, payments, categoryRows] = await Promise.all([
      this.prisma.invoice.findMany({
        where: { createdAt: inRange },
        select: {
          createdAt: true,
          totalAmount: true,
          status: true,
          payments: { select: { amount: true } },
        },
      }),
      this.prisma.payment.findMany({
        where: { paidAt: inRange },
        select: { paidAt: true, amount: true, paymentMethod: true },
      }),
      this.prisma.invoiceItem.groupBy({
        by: ['category'],
        where: {
          invoice: { createdAt: inRange, status: { not: 'CANCELLED' } },
        },
        _sum: { amount: true },
      }),
    ]);

    const activeInvoices = invoices.filter((i) => i.status !== 'CANCELLED');
    const invoiced = sum(activeInvoices.map((i) => Number(i.totalAmount)));
    const collected = sum(payments.map((p) => Number(p.amount)));
    const outstanding = activeInvoices
      .filter((i) => i.status === 'UNPAID')
      .reduce((acc, i) => {
        const paid = sum(i.payments.map((p) => Number(p.amount)));
        return acc + Math.max(0, Number(i.totalAmount) - paid);
      }, 0);
    const paidCount = activeInvoices.filter((i) => i.status === 'PAID').length;

    const byMethod = new Map<string, { count: number; amount: number }>();
    for (const p of payments) {
      const label = PAYMENT_METHOD_LABELS[p.paymentMethod] ?? p.paymentMethod;
      const agg = byMethod.get(label) ?? { count: 0, amount: 0 };
      agg.count += 1;
      agg.amount += Number(p.amount);
      byMethod.set(label, agg);
    }

    const byStatus = new Map<string, { count: number; amount: number }>();
    for (const i of invoices) {
      const label = INVOICE_STATUS_LABELS[i.status] ?? i.status;
      const agg = byStatus.get(label) ?? { count: 0, amount: 0 };
      agg.count += 1;
      agg.amount += Number(i.totalAmount);
      byStatus.set(label, agg);
    }

    const categoryTotal = sum(categoryRows.map((r) => Number(r._sum.amount ?? 0)));

    const report = this.base('revenue', period);
    report.summary = [
      { key: 'invoiced', label: 'Amount invoiced', value: invoiced, format: 'currency' },
      { key: 'collected', label: 'Amount collected', value: collected, format: 'currency' },
      { key: 'outstanding', label: 'Outstanding balance', value: outstanding, format: 'currency' },
      { key: 'invoices', label: 'Invoices issued', value: activeInvoices.length, format: 'number' },
      { key: 'average', label: 'Average invoice', value: activeInvoices.length ? invoiced / activeInvoices.length : 0, format: 'currency' },
      { key: 'paid', label: 'Fully paid', value: paidCount, format: 'number' },
    ];
    report.series = dailySeries(
      period,
      'Invoiced vs collected per day',
      [
        { key: 'invoiced', label: 'Invoiced', format: 'currency' },
        { key: 'collected', label: 'Collected', format: 'currency' },
      ],
      [
        ...activeInvoices.map((i) => ({
          date: i.createdAt,
          values: { invoiced: Number(i.totalAmount), collected: 0 },
        })),
        ...payments.map((p) => ({
          date: p.paidAt,
          values: { invoiced: 0, collected: Number(p.amount) },
        })),
      ],
    );
    report.breakdowns = [
      {
        title: 'Revenue by category',
        subtitle: 'Charge lines on invoices issued in the period.',
        columns: [
          { key: 'label', label: 'Category', format: 'text' },
          { key: 'amount', label: 'Amount', format: 'currency', align: 'right' },
          { key: 'share', label: 'Share', format: 'percent', align: 'right' },
        ],
        rows: categoryRows
          .map((r) => ({
            label: INVOICE_CATEGORY_LABELS[r.category] ?? r.category,
            amount: Number(r._sum.amount ?? 0),
            share: percent(Number(r._sum.amount ?? 0), categoryTotal),
          }))
          .sort((a, b) => b.amount - a.amount),
      },
      {
        title: 'Collections by payment method',
        columns: [
          { key: 'label', label: 'Method', format: 'text' },
          { key: 'count', label: 'Payments', format: 'number', align: 'right' },
          { key: 'amount', label: 'Amount', format: 'currency', align: 'right' },
        ],
        rows: [...byMethod.entries()]
          .map(([label, agg]) => ({ label, count: agg.count, amount: agg.amount }))
          .sort((a, b) => b.amount - a.amount),
      },
      {
        title: 'Invoices by status',
        columns: [
          { key: 'label', label: 'Status', format: 'text' },
          { key: 'count', label: 'Invoices', format: 'number', align: 'right' },
          { key: 'amount', label: 'Invoiced', format: 'currency', align: 'right' },
        ],
        rows: [...byStatus.entries()]
          .map(([label, agg]) => ({ label, count: agg.count, amount: agg.amount }))
          .sort((a, b) => b.amount - a.amount),
      },
    ];
    return report;
  }

  private async buildLaboratory(
    period: ReportPeriod,
  ): Promise<ReportPayload> {
    const inRange = { gte: period.from, lt: period.toExclusive };
    const [tests, verifiedInRange, pendingNow] = await Promise.all([
      this.prisma.labTest.findMany({
        where: { createdAt: inRange },
        select: {
          createdAt: true,
          verifiedAt: true,
          collectedAt: true,
          resultedAt: true,
          status: true,
          category: true,
          priority: true,
          testName: true,
        },
      }),
      this.prisma.labTest.findMany({
        where: { verifiedAt: inRange },
        select: { verifiedAt: true, collectedAt: true, resultedAt: true },
      }),
      this.prisma.labTest.count({
        where: { status: { in: ['REQUESTED', 'COLLECTED', 'IN_PROGRESS'] } },
      }),
    ]);

    const cancelled = tests.filter((t) => t.status === 'CANCELLED').length;
    const verifiedCount = verifiedInRange.length;

    const turnaroundHours = verifiedInRange
      .filter((t) => t.collectedAt && t.resultedAt)
      .map(
        (t) =>
          (t.resultedAt!.getTime() - t.collectedAt!.getTime()) / 3_600_000,
      );
    const avgTurnaround = turnaroundHours.length
      ? sum(turnaroundHours) / turnaroundHours.length
      : 0;

    const byCategory = new Map<string, { total: number; verified: number }>();
    const byPriority = new Map<string, number>();
    const byTest = new Map<string, number>();
    for (const t of tests) {
      const agg = byCategory.get(t.category) ?? { total: 0, verified: 0 };
      agg.total += 1;
      if (t.status === 'VERIFIED') agg.verified += 1;
      byCategory.set(t.category, agg);
      byPriority.set(t.priority, (byPriority.get(t.priority) ?? 0) + 1);
      byTest.set(t.testName, (byTest.get(t.testName) ?? 0) + 1);
    }

    const report = this.base('laboratory', period);
    report.summary = [
      { key: 'requested', label: 'Tests requested', value: tests.length, format: 'number' },
      { key: 'verified', label: 'Verified in period', value: verifiedCount, format: 'number' },
      { key: 'pending', label: 'Awaiting action now', value: pendingNow, format: 'number' },
      { key: 'cancelled', label: 'Cancelled', value: cancelled, format: 'number' },
      { key: 'turnaround', label: 'Avg turnaround', value: Math.round(avgTurnaround * 10) / 10, format: 'hours' },
    ];
    report.series = dailySeries(
      period,
      'Requested vs verified per day',
      [
        { key: 'requested', label: 'Requested', format: 'number' },
        { key: 'verified', label: 'Verified', format: 'number' },
      ],
      [
        ...tests.map((t) => ({
          date: t.createdAt,
          values: { requested: 1, verified: 0 },
        })),
        ...verifiedInRange
          .filter((t) => t.verifiedAt)
          .map((t) => ({
            date: t.verifiedAt!,
            values: { requested: 0, verified: 1 },
          })),
      ],
    );
    report.breakdowns = [
      {
        title: 'By status',
        subtitle: 'Tests requested in the period, by current status.',
        columns: [
          { key: 'label', label: 'Status', format: 'text' },
          { key: 'count', label: 'Tests', format: 'number', align: 'right' },
          { key: 'share', label: 'Share', format: 'percent', align: 'right' },
        ],
        rows: ['REQUESTED', 'COLLECTED', 'IN_PROGRESS', 'COMPLETED', 'VERIFIED', 'CANCELLED']
          .map((status) => {
            const count = tests.filter((t) => t.status === status).length;
            return {
              label: LAB_STATUS_LABELS[status] ?? status,
              count,
              share: percent(count, tests.length),
            };
          })
          .filter((r) => r.count > 0),
      },
      {
        title: 'By category',
        columns: [
          { key: 'label', label: 'Category', format: 'text' },
          { key: 'total', label: 'Requested', format: 'number', align: 'right' },
          { key: 'verified', label: 'Verified', format: 'number', align: 'right' },
          { key: 'rate', label: 'Verified share', format: 'percent', align: 'right' },
        ],
        rows: [...byCategory.entries()]
          .map(([label, agg]) => ({
            label: titleCase(label),
            total: agg.total,
            verified: agg.verified,
            rate: percent(agg.verified, agg.total),
          }))
          .sort((a, b) => b.total - a.total),
      },
      {
        title: 'By priority',
        columns: [
          { key: 'label', label: 'Priority', format: 'text' },
          { key: 'count', label: 'Tests', format: 'number', align: 'right' },
          { key: 'share', label: 'Share', format: 'percent', align: 'right' },
        ],
        rows: ['ROUTINE', 'URGENT', 'STAT']
          .map((p) => ({
            label: titleCase(p),
            count: byPriority.get(p) ?? 0,
            share: percent(byPriority.get(p) ?? 0, tests.length),
          }))
          .filter((r) => r.count > 0),
      },
      {
        title: 'Most requested tests',
        subtitle: 'Top 10 in the period.',
        columns: [
          { key: 'label', label: 'Test', format: 'text' },
          { key: 'count', label: 'Requests', format: 'number', align: 'right' },
        ],
        rows: [...byTest.entries()]
          .map(([label, count]) => ({ label, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 10),
      },
    ];
    return report;
  }

  private async buildPharmacy(period: ReportPeriod): Promise<ReportPayload> {
    const inRange = { gte: period.from, lt: period.toExclusive };
    const now = new Date();
    const [
      medicines,
      movements,
      prescriptionGroups,
      dispensedInRange,
      topDispensed,
    ] = await Promise.all([
      this.prisma.medicine.findMany({
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          stockQuantity: true,
          price: true,
          expiryDate: true,
          isActive: true,
        },
      }),
      this.prisma.stockMovement.findMany({
        where: { createdAt: inRange },
        select: { createdAt: true, type: true, quantity: true },
      }),
      this.prisma.prescription.groupBy({
        by: ['status'],
        where: { createdAt: inRange },
        _count: { _all: true },
      }),
      this.prisma.prescription.count({
        where: { status: 'DISPENSED', dispensedAt: inRange },
      }),
      this.prisma.prescriptionItem.groupBy({
        by: ['medicineId'],
        where: { prescription: { dispensedAt: inRange } },
        _sum: { quantity: true },
        orderBy: { _sum: { quantity: 'desc' } },
        take: 10,
      }),
    ]);

    const stockValue = sum(
      medicines.map((m) => m.stockQuantity * Number(m.price)),
    );
    const statusOf = (m: (typeof medicines)[number]) =>
      stockStatusFor(m, now);
    const countStatus = (s: string) =>
      medicines.filter((m) => statusOf(m) === s).length;
    const lowStock = countStatus('LOW') + countStatus('CRITICAL');
    const expired = countStatus('EXPIRED');

    const unitsDispensed = Math.abs(
      sum(
        movements
          .filter((m) => m.type === 'DISPENSED')
          .map((m) => m.quantity),
      ),
    );

    const severityRank: Record<string, number> = {
      EXPIRED: 0,
      OUT_OF_STOCK: 1,
      CRITICAL: 2,
      EXPIRING: 3,
      LOW: 4,
    };
    const stockStatusLabel: Record<string, string> = {
      EXPIRED: 'Expired',
      OUT_OF_STOCK: 'Out of stock',
      CRITICAL: 'Critical stock',
      EXPIRING: 'Expiring soon',
      LOW: 'Low stock',
    };
    const alertRows = medicines
      .map((m) => ({
        name: m.name,
        stock: m.stockQuantity,
        expiryDate: m.expiryDate.toISOString().slice(0, 10),
        status: statusOf(m),
      }))
      .filter((m) => m.status in severityRank)
      .sort(
        (a, b) =>
          (severityRank[a.status] ?? 99) - (severityRank[b.status] ?? 99) ||
          a.stock - b.stock,
      )
      .slice(0, 15)
      .map((m) => ({
        label: m.name,
        stock: m.stock,
        expiryDate: m.expiryDate,
        status: stockStatusLabel[m.status] ?? m.status,
      }));

    const movementByType = new Map<string, { count: number; quantity: number }>();
    for (const m of movements) {
      const agg = movementByType.get(m.type) ?? { count: 0, quantity: 0 };
      agg.count += 1;
      agg.quantity += m.quantity;
      movementByType.set(m.type, agg);
    }

    const topIds = topDispensed.map((r) => r.medicineId);
    const topMedicines = topIds.length
      ? await this.prisma.medicine.findMany({
          where: { id: { in: topIds } },
          select: { id: true, name: true },
        })
      : [];
    const medicineNames = new Map(topMedicines.map((m) => [m.id, m.name]));

    const report = this.base('pharmacy', period);
    report.summary = [
      { key: 'stockValue', label: 'Stock value', value: stockValue, format: 'currency' },
      { key: 'medicines', label: 'Medicines tracked', value: medicines.length, format: 'number' },
      { key: 'lowStock', label: 'Low or critical stock', value: lowStock, format: 'number' },
      { key: 'expired', label: 'Expired', value: expired, format: 'number' },
      { key: 'dispensed', label: 'Prescriptions dispensed', value: dispensedInRange, format: 'number' },
      { key: 'units', label: 'Units dispensed', value: unitsDispensed, format: 'number' },
    ];
    report.series = dailySeries(
      period,
      'Stock movement per day',
      [
        { key: 'dispensed', label: 'Dispensed', format: 'number' },
        { key: 'received', label: 'Received', format: 'number' },
      ],
      movements.map((m) => ({
        date: m.createdAt,
        values: {
          dispensed: m.type === 'DISPENSED' ? Math.abs(m.quantity) : 0,
          received: m.type === 'RECEIVED' ? m.quantity : 0,
        },
      })),
    );
    report.breakdowns = [
      {
        title: 'Stock alerts',
        subtitle:
          'Current stock snapshot — expired, out-of-stock, critical, expiring and low lines needing attention.',
        columns: [
          { key: 'label', label: 'Medicine', format: 'text' },
          { key: 'status', label: 'Alert', format: 'text' },
          { key: 'stock', label: 'Stock', format: 'number', align: 'right' },
          { key: 'expiryDate', label: 'Expiry', format: 'text', align: 'right' },
        ],
        rows: alertRows,
      },
      {
        title: 'Stock movements by type',
        columns: [
          { key: 'label', label: 'Type', format: 'text' },
          { key: 'count', label: 'Movements', format: 'number', align: 'right' },
          { key: 'quantity', label: 'Net quantity', format: 'number', align: 'right' },
        ],
        rows: [...movementByType.entries()]
          .map(([type, agg]) => ({
            label: MOVEMENT_TYPE_LABELS[type] ?? titleCase(type),
            count: agg.count,
            quantity: agg.quantity,
          }))
          .sort((a, b) => b.count - a.count),
      },
      {
        title: 'Prescriptions by status',
        columns: [
          { key: 'label', label: 'Status', format: 'text' },
          { key: 'count', label: 'Prescriptions', format: 'number', align: 'right' },
        ],
        rows: prescriptionGroups
          .map((r) => ({
            label:
              PRESCRIPTION_STATUS_LABELS[r.status] ?? titleCase(r.status),
            count: r._count._all,
          }))
          .sort((a, b) => b.count - a.count),
      },
      {
        title: 'Most dispensed medicines',
        subtitle: 'Units issued on prescriptions dispensed in the period.',
        columns: [
          { key: 'label', label: 'Medicine', format: 'text' },
          { key: 'units', label: 'Units', format: 'number', align: 'right' },
        ],
        rows: topDispensed.map((r) => ({
          label: medicineNames.get(r.medicineId) ?? 'Medicine',
          units: r._sum.quantity ?? 0,
        })),
      },
    ];
    return report;
  }

  private async buildStaff(period: ReportPeriod): Promise<ReportPayload> {
    const [doctors, employees, users, departments, attendanceGroups, leaveGroups] =
      await Promise.all([
        this.prisma.doctor.findMany({
          select: {
            specialization: true,
            department: { select: { name: true } },
          },
        }),
        this.prisma.employee.findMany({
          select: { department: { select: { name: true } } },
        }),
        this.prisma.user.findMany({
          select: { status: true, role: { select: { name: true } } },
        }),
        this.prisma.department.findMany({
          select: { name: true },
          orderBy: { name: 'asc' },
        }),
        this.prisma.attendance.groupBy({
          by: ['status'],
          where: { date: { gte: period.from, lt: period.toExclusive } },
          _count: { _all: true },
        }),
        this.prisma.leaveRecord.groupBy({
          by: ['status'],
          where: { startDate: { gte: period.from, lt: period.toExclusive } },
          _count: { _all: true },
        }),
      ]);

    const byDepartment = new Map<string, { doctors: number; staff: number }>();
    for (const d of departments) {
      byDepartment.set(d.name, { doctors: 0, staff: 0 });
    }
    for (const doc of doctors) {
      const agg = byDepartment.get(doc.department.name) ?? { doctors: 0, staff: 0 };
      agg.doctors += 1;
      byDepartment.set(doc.department.name, agg);
    }
    for (const emp of employees) {
      const agg = byDepartment.get(emp.department.name) ?? { doctors: 0, staff: 0 };
      agg.staff += 1;
      byDepartment.set(emp.department.name, agg);
    }

    const byRole = new Map<string, number>();
    for (const u of users) {
      byRole.set(u.role.name, (byRole.get(u.role.name) ?? 0) + 1);
    }

    const bySpecialization = new Map<string, number>();
    for (const doc of doctors) {
      bySpecialization.set(
        doc.specialization,
        (bySpecialization.get(doc.specialization) ?? 0) + 1,
      );
    }

    const attendanceTotal = attendanceGroups.reduce(
      (total, group) => total + group._count._all,
      0,
    );
    const leaveTotal = leaveGroups.reduce(
      (total, group) => total + group._count._all,
      0,
    );
    const attendanceLabel = (status: string) =>
      ({
        PRESENT: 'Present',
        LATE: 'Late',
        ABSENT: 'Absent',
        ON_LEAVE: 'On leave',
      })[status] ?? titleCase(status.replace(/_/g, ' '));
    const leaveLabel = (status: string) =>
      ({
        PENDING: 'Pending',
        APPROVED: 'Approved',
        REJECTED: 'Rejected',
      })[status] ?? titleCase(status.replace(/_/g, ' '));

    const report = this.base('staff', period);
    report.summary = [
      { key: 'doctors', label: 'Doctors', value: doctors.length, format: 'number' },
      { key: 'accounts', label: 'User accounts', value: users.length, format: 'number' },
      {
        key: 'activeAccounts',
        label: 'Active accounts',
        value: users.filter((user) => user.status === 'ACTIVE').length,
        format: 'number',
      },
      { key: 'departments', label: 'Departments', value: departments.length, format: 'number' },
      { key: 'employees', label: 'Employee records', value: employees.length, format: 'number' },
      { key: 'attendance', label: 'Attendance entries', value: attendanceTotal, format: 'number' },
    ];
    report.breakdowns = [
      {
        title: 'Headcount by department',
        subtitle:
          'Current doctors and registered employees assigned to each department.',
        columns: [
          { key: 'label', label: 'Department', format: 'text' },
          { key: 'doctors', label: 'Doctors', format: 'number', align: 'right' },
          { key: 'staff', label: 'Staff', format: 'number', align: 'right' },
          { key: 'total', label: 'Total', format: 'number', align: 'right' },
        ],
        rows: [...byDepartment.entries()]
          .map(([label, agg]) => ({
            label,
            doctors: agg.doctors,
            staff: agg.staff,
            total: agg.doctors + agg.staff,
          }))
          .sort((a, b) => b.total - a.total),
      },
      {
        title: 'Accounts by role',
        columns: [
          { key: 'label', label: 'Role', format: 'text' },
          { key: 'count', label: 'Accounts', format: 'number', align: 'right' },
          { key: 'share', label: 'Share', format: 'percent', align: 'right' },
        ],
        rows: [...byRole.entries()]
          .map(([label, count]) => ({
            label: titleCase(label.replace(/_/g, ' ')),
            count,
            share: percent(count, users.length),
          }))
          .sort((a, b) => b.count - a.count),
      },
      {
        title: 'Attendance in period',
        subtitle: 'Daily attendance outcomes recorded for employees.',
        columns: [
          { key: 'label', label: 'Status', format: 'text' },
          { key: 'count', label: 'Entries', format: 'number', align: 'right' },
          { key: 'share', label: 'Share', format: 'percent', align: 'right' },
        ],
        rows:
          attendanceTotal > 0
            ? attendanceGroups
                .map((group) => ({
                  label: attendanceLabel(group.status),
                  count: group._count._all,
                  share: percent(group._count._all, attendanceTotal),
                }))
                .sort((a, b) => b.count - a.count)
            : [{ label: 'No attendance recorded', count: 0, share: 0 }],
      },
      {
        title: 'Leave records in period',
        subtitle: 'Leave requests starting within the selected period.',
        columns: [
          { key: 'label', label: 'Status', format: 'text' },
          { key: 'count', label: 'Requests', format: 'number', align: 'right' },
          { key: 'share', label: 'Share', format: 'percent', align: 'right' },
        ],
        rows:
          leaveTotal > 0
            ? leaveGroups
                .map((group) => ({
                  label: leaveLabel(group.status),
                  count: group._count._all,
                  share: percent(group._count._all, leaveTotal),
                }))
                .sort((a, b) => b.count - a.count)
            : [{ label: 'No leave recorded', count: 0, share: 0 }],
      },
      {
        title: 'Doctors by specialisation',
        columns: [
          { key: 'label', label: 'Specialisation', format: 'text' },
          { key: 'count', label: 'Doctors', format: 'number', align: 'right' },
        ],
        rows: [...bySpecialization.entries()]
          .map(([label, count]) => ({ label, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 10),
      },
    ];
    return report;
  }
}

export function parsePeriod(query: ReportQueryDto): ReportPeriod {
  const today = startOfDay(new Date());
  if (
    (query.from && !isRealDateKey(query.from)) ||
    (query.to && !isRealDateKey(query.to))
  ) {
    throw new BadRequestException('from and to must be valid YYYY-MM-DD dates');
  }
  const from = query.from ? parseDateKey(query.from) : addDays(today, -(DEFAULT_DAYS - 1));
  const to = query.to ? parseDateKey(query.to) : today;
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
    throw new BadRequestException('from and to must be YYYY-MM-DD dates');
  }
  if (from.getTime() > to.getTime()) {
    throw new BadRequestException('from must be on or before to');
  }
  const days = Math.round((to.getTime() - from.getTime()) / 86_400_000) + 1;
  if (days > MAX_REPORT_DAYS) {
    throw new BadRequestException(
      `Report range cannot exceed ${MAX_REPORT_DAYS} days`,
    );
  }
  return {
    from,
    toExclusive: addDays(to, 1),
    fromKey: dayKey(from),
    toKey: dayKey(to),
    days,
  };
}

function dailySeries(
  period: ReportPeriod,
  title: string,
  metrics: ReportSeries['metrics'],
  entries: { date: Date; values: Record<string, number> }[],
): ReportSeries {
  const points = Array.from({ length: period.days }, (_, i) => {
    const date = addDays(period.from, i);
    const values: Record<string, number> = {};
    for (const metric of metrics) values[metric.key] = 0;
    return { date: dayKey(date), label: shortLabel(date), values };
  });
  const index = new Map(points.map((p, i) => [p.date, i]));
  for (const entry of entries) {
    const pos = index.get(dayKey(entry.date));
    if (pos === undefined) continue;
    for (const metric of metrics) {
      points[pos].values[metric.key] += entry.values[metric.key] ?? 0;
    }
  }
  return { title, metrics, points };
}

function percent(value: number, total: number) {
  if (total <= 0) return 0;
  return Math.round((value / total) * 1000) / 10;
}

function sum(values: number[]) {
  return values.reduce((acc, v) => acc + v, 0);
}

function ageAt(dateOfBirth: Date, at: Date) {
  let age = at.getFullYear() - dateOfBirth.getFullYear();
  const monthDiff = at.getMonth() - dateOfBirth.getMonth();
  if (
    monthDiff < 0 ||
    (monthDiff === 0 && at.getDate() < dateOfBirth.getDate())
  ) {
    age -= 1;
  }
  return Math.max(0, age);
}

function titleCase(value: string) {
  return value
    .toLowerCase()
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

function isRealDateKey(key: string): boolean {
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return (
    date.getFullYear() === y &&
    date.getMonth() === m - 1 &&
    date.getDate() === d
  );
}

function startOfDay(date: Date) {
  const value = new Date(date);
  value.setHours(0, 0, 0, 0);
  return value;
}

function addDays(date: Date, days: number) {
  const value = new Date(date);
  value.setDate(value.getDate() + days);
  return value;
}

function dayKey(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function shortLabel(date: Date) {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
  }).format(date);
}
