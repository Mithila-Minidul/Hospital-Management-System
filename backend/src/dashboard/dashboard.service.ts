import { Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/auth.types';
import { formatDoctorName } from '../common/format/person-name';
import { PrismaService } from '../prisma/prisma.service';

const CHART_DAYS = 14;
const EXPIRY_WINDOW_DAYS = 90;

const APPOINTMENT_STATUS_LABELS: Record<string, string> = {
  SCHEDULED: 'Scheduled',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  NO_SHOW: 'No-show',
};

const LAB_STATUS_LABELS: Record<string, string> = {
  REQUESTED: 'Requested',
  COLLECTED: 'Sample collected',
  IN_PROGRESS: 'In progress',
  COMPLETED: 'Awaiting verification',
  VERIFIED: 'Verified & released',
  CANCELLED: 'Cancelled',
};

type ChartPoint = {
  date: string;
  label: string;
  value: number;
};

type RevenuePoint = {
  date: string;
  label: string;
  collected: number;
  billed: number;
};

export type DashboardData = {
  generatedAt: string;
  patients: {
    total: number;
    thisMonth: number;
    registrations: ChartPoint[];
    recent: {
      id: string;
      name: string;
      phone: string;
      gender: string;
      photoUrl: string | null;
      registeredAt: string;
    }[];
  } | null;
  appointments: {
    today: number;
    completedToday: number;
    upcomingToday: number;
    visits: ChartPoint[];
    breakdown: {
      status: string;
      label: string;
      count: number;
    }[];
    schedule: {
      id: string;
      time: string;
      patientName: string;
      patientPhotoUrl: string | null;
      doctorName: string;
      doctorAvatarUrl: string | null;
      department: string;
      status: string;
      statusLabel: string;
      reason: string | null;
    }[];
  } | null;
  revenue: {
    today: number;
    month: number;
    outstanding: number;
    trend: RevenuePoint[];
  } | null;
  laboratory: {
    pending: number;
    inProgress: number;
    completedToday: number;
    queue: {
      id: string;
      testName: string;
      patientName: string;
      patientPhotoUrl: string | null;
      status: string;
      statusLabel: string;
      requestedAt: string;
    }[];
  } | null;
  pharmacy: {
    alertCount: number;
    lowStock: number;
    expiringSoon: number;
    items: {
      id: string;
      name: string;
      stock: number;
      expiryDate: string;
      severity: 'expired' | 'out-of-stock' | 'critical' | 'expiring' | 'low';
      severityLabel: string;
    }[];
  } | null;
};

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview(user: AuthenticatedUser): Promise<DashboardData> {
    const now = new Date();
    const permissions = new Set(user.permissions);
    const can = (...keys: string[]) =>
      keys.some((permission) => permissions.has(permission));

    const [patients, appointments, revenue, laboratory, pharmacy] =
      await Promise.all([
        can('patients:read', 'patients:write')
          ? this.getPatients(now)
          : Promise.resolve(null),
        can('appointments:read')
          ? this.getAppointments(now)
          : Promise.resolve(null),
        can('billing:read', 'billing:manage', 'reports:revenue', 'reports:all')
          ? this.getRevenue(now)
          : Promise.resolve(null),
        can('lab:read', 'lab:manage')
          ? this.getLaboratory(now)
          : Promise.resolve(null),
        can('pharmacy:read', 'pharmacy:manage', 'pharmacy:dispense')
          ? this.getPharmacy(now)
          : Promise.resolve(null),
      ]);

    return {
      generatedAt: now.toISOString(),
      patients,
      appointments,
      revenue,
      laboratory,
      pharmacy,
    };
  }

  private async getPatients(now: Date) {
    const window = buildChartWindow(now);
    const monthStart = startOfMonth(now);

    const [total, thisMonth, recent, registrations] = await Promise.all([
      this.prisma.patient.count(),
      this.prisma.patient.count({
        where: { createdAt: { gte: monthStart } },
      }),
      this.prisma.patient.findMany({
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          firstName: true,
          lastName: true,
          phone: true,
          gender: true,
          photoUrl: true,
          createdAt: true,
        },
      }),
      this.prisma.patient.findMany({
        where: { createdAt: { gte: window[0].date } },
        select: { createdAt: true },
      }),
    ]);

    const counts = countByDay(
      registrations.map((patient) => patient.createdAt),
      window,
    );

    return {
      total,
      thisMonth,
      registrations: window.map((day, index) => ({
        date: day.key,
        label: day.label,
        value: counts[index] ?? 0,
      })),
      recent: recent.map((patient) => ({
        id: patient.id,
        name: `${patient.firstName} ${patient.lastName}`,
        phone: patient.phone,
        gender: patient.gender,
        photoUrl: patient.photoUrl,
        registeredAt: patient.createdAt.toISOString(),
      })),
    };
  }

  private async getAppointments(now: Date) {
    const window = buildChartWindow(now);
    const todayStart = startOfDay(now);
    const tomorrow = addDays(todayStart, 1);
    const monthAgo = addDays(todayStart, -30);
    const weekAhead = addDays(todayStart, 7);

    const [todayAppointments, visits, breakdown] = await Promise.all([
      this.prisma.appointment.findMany({
        where: { dateTime: { gte: todayStart, lt: tomorrow } },
        orderBy: { dateTime: 'asc' },
        select: {
          id: true,
          dateTime: true,
          status: true,
          reason: true,
          patient: {
            select: { firstName: true, lastName: true, photoUrl: true },
          },
          doctor: {
            select: {
              firstName: true,
              lastName: true,
              specialization: true,
              user: { select: { email: true, avatarUrl: true } },
              department: { select: { name: true } },
            },
          },
        },
      }),
      this.prisma.appointment.findMany({
        where: { dateTime: { gte: window[0].date, lt: tomorrow } },
        select: { dateTime: true, status: true },
      }),
      this.prisma.appointment.groupBy({
        by: ['status'],
        where: { dateTime: { gte: monthAgo, lt: weekAhead } },
        _count: { _all: true },
      }),
    ]);

    const visitCounts = countByDay(
      visits
        .filter(
          (appointment) =>
            appointment.status !== 'CANCELLED' &&
            appointment.status !== 'NO_SHOW',
        )
        .map((appointment) => appointment.dateTime),
      window,
    );

    const breakdownOrder = ['COMPLETED', 'SCHEDULED', 'CANCELLED', 'NO_SHOW'];

    const statusCounts = new Map(
      breakdown.map((entry) => [entry.status, entry._count._all]),
    );

    return {
      today: todayAppointments.length,
      completedToday: todayAppointments.filter(
        (appointment) => appointment.status === 'COMPLETED',
      ).length,
      upcomingToday: todayAppointments.filter(
        (appointment) =>
          appointment.status === 'SCHEDULED' &&
          appointment.dateTime.getTime() >= now.getTime(),
      ).length,
      visits: window.map((day, index) => ({
        date: day.key,
        label: day.label,
        value: visitCounts[index] ?? 0,
      })),
      breakdown: breakdownOrder
        .map((status) => ({
          status,
          label: APPOINTMENT_STATUS_LABELS[status] ?? status,
          count: statusCounts.get(status) ?? 0,
        }))
        .filter((entry) => entry.count > 0),
      schedule: todayAppointments.slice(0, 6).map((appointment) => ({
        id: appointment.id,
        time: appointment.dateTime.toISOString(),
        patientName: `${appointment.patient.firstName} ${appointment.patient.lastName}`,
        patientPhotoUrl: appointment.patient.photoUrl,
        doctorName: formatDoctorName(
          appointment.doctor.firstName,
          appointment.doctor.lastName,
          appointment.doctor.user.email,
        ),
        doctorAvatarUrl: appointment.doctor.user.avatarUrl,
        department: appointment.doctor.department.name,
        status: appointment.status,
        statusLabel:
          APPOINTMENT_STATUS_LABELS[appointment.status] ?? appointment.status,
        reason: appointment.reason,
      })),
    };
  }

  private async getRevenue(now: Date) {
    const window = buildChartWindow(now);
    const todayStart = startOfDay(now);
    const tomorrow = addDays(todayStart, 1);
    const monthStart = startOfMonth(now);

    const [
      todayPayments,
      monthPayments,
      trendPayments,
      trendInvoices,
      openInvoices,
    ] = await Promise.all([
      this.prisma.payment.aggregate({
        _sum: { amount: true },
        where: { paidAt: { gte: todayStart, lt: tomorrow } },
      }),
      this.prisma.payment.aggregate({
        _sum: { amount: true },
        where: { paidAt: { gte: monthStart } },
      }),
      this.prisma.payment.findMany({
        where: { paidAt: { gte: window[0].date } },
        select: { paidAt: true, amount: true },
      }),
      this.prisma.invoice.findMany({
        where: { createdAt: { gte: window[0].date } },
        select: { createdAt: true, totalAmount: true },
      }),
      this.prisma.invoice.findMany({
        where: { status: { not: 'PAID' } },
        select: {
          totalAmount: true,
          payments: { select: { amount: true } },
        },
      }),
    ]);

    const collectedByDay = sumByDay(
      trendPayments.map((payment) => ({
        date: payment.paidAt,
        value: Number(payment.amount),
      })),
      window,
    );
    const billedByDay = sumByDay(
      trendInvoices.map((invoice) => ({
        date: invoice.createdAt,
        value: Number(invoice.totalAmount),
      })),
      window,
    );

    const outstanding = openInvoices.reduce((total, invoice) => {
      const paid = invoice.payments.reduce(
        (sum, payment) => sum + Number(payment.amount),
        0,
      );
      return total + Math.max(0, Number(invoice.totalAmount) - paid);
    }, 0);

    return {
      today: Number(todayPayments._sum.amount ?? 0),
      month: Number(monthPayments._sum.amount ?? 0),
      outstanding,
      trend: window.map((day, index) => ({
        date: day.key,
        label: day.label,
        collected: collectedByDay[index] ?? 0,
        billed: billedByDay[index] ?? 0,
      })),
    };
  }

  private async getLaboratory(now: Date) {
    const todayStart = startOfDay(now);
    const tomorrow = addDays(todayStart, 1);

    const [statusCounts, completedToday, queue] = await Promise.all([
      this.prisma.labTest.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
      this.prisma.labTest.count({
        where: {
          status: 'VERIFIED',
          verifiedAt: { gte: todayStart, lt: tomorrow },
        },
      }),
      this.prisma.labTest.findMany({
        where: {
          status: { in: ['REQUESTED', 'COLLECTED', 'IN_PROGRESS'] },
        },
        orderBy: { createdAt: 'asc' },
        take: 5,
        select: {
          id: true,
          patientId: true,
          testName: true,
          status: true,
          createdAt: true,
        },
      }),
    ]);

    const patientIds = [...new Set(queue.map((test) => test.patientId))];
    const patients =
      patientIds.length > 0
        ? await this.prisma.patient.findMany({
            where: { id: { in: patientIds } },
            select: {
              id: true,
              firstName: true,
              lastName: true,
              photoUrl: true,
            },
          })
        : [];
    const patientNames = new Map(
      patients.map((patient) => [
        patient.id,
        `${patient.firstName} ${patient.lastName}`,
      ]),
    );
    const patientPhotos = new Map(
      patients.map((patient) => [patient.id, patient.photoUrl]),
    );

    const counts = new Map(
      statusCounts.map((entry) => [entry.status, entry._count._all]),
    );
    const requested = counts.get('REQUESTED') ?? 0;
    const collected = counts.get('COLLECTED') ?? 0;
    const inProgress = counts.get('IN_PROGRESS') ?? 0;

    return {
      pending: requested + collected + inProgress,
      inProgress,
      completedToday,
      queue: queue.map((test) => ({
        id: test.id,
        testName: test.testName,
        patientName: patientNames.get(test.patientId) ?? 'Patient',
        patientPhotoUrl: patientPhotos.get(test.patientId) ?? null,
        status: test.status,
        statusLabel: LAB_STATUS_LABELS[test.status] ?? test.status,
        requestedAt: test.createdAt.toISOString(),
      })),
    };
  }

  private async getPharmacy(now: Date) {
    const expiryLimit = addDays(now, EXPIRY_WINDOW_DAYS);
    const medicines = await this.prisma.medicine.findMany({
      select: {
        id: true,
        name: true,
        stockQuantity: true,
        expiryDate: true,
      },
    });

    const alertItems = medicines
      .map((medicine) => {
        const expired = medicine.expiryDate.getTime() < now.getTime();
        const expiring =
          !expired && medicine.expiryDate.getTime() <= expiryLimit.getTime();
        const outOfStock = medicine.stockQuantity <= 0;
        const critical = !outOfStock && medicine.stockQuantity <= 10;
        const low = !critical && medicine.stockQuantity <= 20;

        if (expired) {
          return {
            ...medicine,
            severity: 'expired' as const,
            severityLabel: 'Expired',
          };
        }
        if (outOfStock) {
          return {
            ...medicine,
            severity: 'out-of-stock' as const,
            severityLabel: 'Out of stock',
          };
        }
        if (critical) {
          return {
            ...medicine,
            severity: 'critical' as const,
            severityLabel: 'Critical stock',
          };
        }
        if (expiring) {
          return {
            ...medicine,
            severity: 'expiring' as const,
            severityLabel: 'Expiring soon',
          };
        }
        if (low) {
          return {
            ...medicine,
            severity: 'low' as const,
            severityLabel: 'Low stock',
          };
        }
        return null;
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    const severityRank = {
      expired: 0,
      'out-of-stock': 1,
      critical: 2,
      expiring: 3,
      low: 4,
    };

    alertItems.sort(
      (a, b) =>
        severityRank[a.severity] - severityRank[b.severity] ||
        a.stockQuantity - b.stockQuantity,
    );

    return {
      alertCount: alertItems.length,
      lowStock: medicines.filter((medicine) => medicine.stockQuantity <= 20)
        .length,
      expiringSoon: medicines.filter(
        (medicine) => medicine.expiryDate.getTime() <= expiryLimit.getTime(),
      ).length,
      items: alertItems.slice(0, 5).map((medicine) => ({
        id: medicine.id,
        name: medicine.name,
        stock: medicine.stockQuantity,
        expiryDate: medicine.expiryDate.toISOString(),
        severity: medicine.severity,
        severityLabel: medicine.severityLabel,
      })),
    };
  }
}

function startOfDay(date: Date) {
  const value = new Date(date);
  value.setHours(0, 0, 0, 0);
  return value;
}

function addDays(date: Date, amount: number) {
  const value = new Date(date);
  value.setDate(value.getDate() + amount);
  return value;
}

function startOfMonth(date: Date) {
  const value = new Date(date);
  value.setDate(1);
  value.setHours(0, 0, 0, 0);
  return value;
}

function buildChartWindow(now: Date) {
  const start = addDays(startOfDay(now), -(CHART_DAYS - 1));

  return Array.from({ length: CHART_DAYS }, (_, index) => {
    const date = addDays(start, index);
    return {
      date,
      key: dayKey(date),
      label: new Intl.DateTimeFormat('en-GB', {
        day: 'numeric',
        month: 'short',
      }).format(date),
    };
  });
}

function dayKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function countByDay(dates: Date[], window: { key: string }[]) {
  const index = new Map(window.map((day, position) => [day.key, position]));
  const counts = window.map(() => 0);

  for (const date of dates) {
    const position = index.get(dayKey(date));
    if (position !== undefined) {
      counts[position] += 1;
    }
  }

  return counts;
}

function sumByDay(
  entries: { date: Date; value: number }[],
  window: { key: string }[],
) {
  const index = new Map(window.map((day, position) => [day.key, position]));
  const totals = window.map(() => 0);

  for (const entry of entries) {
    const position = index.get(dayKey(entry.date));
    if (position !== undefined) {
      totals[position] += entry.value;
    }
  }

  return totals;
}
