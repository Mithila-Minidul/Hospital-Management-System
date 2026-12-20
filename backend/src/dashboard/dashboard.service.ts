import { Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/auth.types';
import { formatDoctorName } from '../common/format/person-name';
import { resolveInvoiceCategory } from '../billing/billing.constants';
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

const LAB_STATUS_ORDER = [
  'REQUESTED',
  'COLLECTED',
  'IN_PROGRESS',
  'COMPLETED',
  'VERIFIED',
  'CANCELLED',
];

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CASH: 'Cash',
  CARD: 'Card',
  BANK_TRANSFER: 'Bank transfer',
  INSURANCE: 'Insurance',
};

const INVOICE_CATEGORY_LABELS: Record<string, string> = {
  CONSULTATION: 'Consultation',
  LABORATORY: 'Laboratory',
  PHARMACY: 'Pharmacy',
  ADMISSION: 'Admission',
  OTHER: 'Other',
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

type LabTrendPoint = {
  date: string;
  label: string;
  requested: number;
  released: number;
};

type PharmacyTrendPoint = {
  date: string;
  label: string;
  dispensed: number;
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
    invoicesThisMonth: number;
    openInvoices: number;
    paymentMethods: {
      method: string;
      label: string;
      total: number;
      count: number;
    }[];
    categories: {
      category: string;
      label: string;
      total: number;
      count: number;
    }[];
    recentPayments: {
      id: string;
      invoiceId: string;
      invoiceNumber: string;
      patientName: string;
      patientPhotoUrl: string | null;
      amount: number;
      method: string;
      methodLabel: string;
      paidAt: string;
    }[];
  } | null;
  laboratory: {
    pending: number;
    inProgress: number;
    completedToday: number;
    awaitingVerification: number;
    urgentPending: number;
    statusBreakdown: {
      status: string;
      label: string;
      count: number;
    }[];
    trend: LabTrendPoint[];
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
    totalMedicines: number;
    healthyStock: number;
    prescriptionsPending: number;
    dispensedToday: number;
    stockHealth: {
      key: string;
      label: string;
      count: number;
    }[];
    dispensingTrend: PharmacyTrendPoint[];
    pendingPrescriptions: {
      id: string;
      patientName: string;
      patientPhotoUrl: string | null;
      doctorName: string;
      itemCount: number;
      itemsSummary: string;
      notes: string | null;
      createdAt: string;
    }[];
    items: {
      id: string;
      name: string;
      stock: number;
      expiryDate: string;
      severity: 'expired' | 'out-of-stock' | 'critical' | 'expiring' | 'low';
      severityLabel: string;
    }[];
  } | null;
  records: {
    thisMonth: number;
    recent: {
      id: string;
      patientName: string;
      patientPhotoUrl: string | null;
      diagnosis: string;
      createdAt: string;
    }[];
  } | null;
  admissions: {
    active: number;
    admittedToday: number;
    dischargesToday: number;
    beds: number;
    occupiedBeds: number;
    availableBeds: number;
    occupancyRate: number;
    wards: {
      id: string;
      name: string;
      totalBeds: number;
      occupiedBeds: number;
      availableBeds: number;
      occupancyRate: number;
    }[];
    inpatients: {
      id: string;
      patientName: string;
      patientPhotoUrl: string | null;
      wardName: string | null;
      bedLabel: string | null;
      roomNumber: string;
      doctorName: string | null;
      admissionDate: string;
      expectedDischargeDate: string | null;
      status: string;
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

    const doctor =
      user.role === 'DOCTOR'
        ? await this.prisma.doctor.findUnique({
            where: { userId: user.id },
            select: { id: true },
          })
        : null;
    const doctorId = doctor?.id;

    const [
      patients,
      appointments,
      revenue,
      laboratory,
      pharmacy,
      records,
      admissions,
    ] = await Promise.all([
      can('patients:read', 'patients:write')
        ? this.getPatients(now)
        : Promise.resolve(null),
      can('appointments:read')
        ? this.getAppointments(now, doctorId)
        : Promise.resolve(null),
      can('billing:read', 'billing:manage', 'reports:revenue', 'reports:all')
        ? this.getRevenue(now)
        : Promise.resolve(null),
      can('lab:read', 'lab:manage')
        ? this.getLaboratory(now, doctorId)
        : Promise.resolve(null),
      can('pharmacy:read', 'pharmacy:manage', 'pharmacy:dispense')
        ? this.getPharmacy(now, doctorId)
        : Promise.resolve(null),
      doctorId && can('records:read', 'records:write')
        ? this.getRecords(now, doctorId)
        : Promise.resolve(null),
      can('admissions:read', 'admissions:manage')
        ? this.getAdmissions(now)
        : Promise.resolve(null),
    ]);

    return {
      generatedAt: now.toISOString(),
      patients,
      appointments,
      revenue,
      laboratory,
      pharmacy,
      records,
      admissions,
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

  private async getAppointments(now: Date, doctorId?: string) {
    const scope = doctorId ? { doctorId } : {};
    const window = buildChartWindow(now);
    const todayStart = startOfDay(now);
    const tomorrow = addDays(todayStart, 1);
    const monthAgo = addDays(todayStart, -30);
    const weekAhead = addDays(todayStart, 7);

    const [todayAppointments, visits, breakdown] = await Promise.all([
      this.prisma.appointment.findMany({
        where: { ...scope, dateTime: { gte: todayStart, lt: tomorrow } },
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
        where: { ...scope, dateTime: { gte: window[0].date, lt: tomorrow } },
        select: { dateTime: true, status: true },
      }),
      this.prisma.appointment.groupBy({
        by: ['status'],
        where: { ...scope, dateTime: { gte: monthAgo, lt: weekAhead } },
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
      invoicesThisMonth,
      methodGroups,
      monthInvoiceItems,
      recentPayments,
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
        where: { status: 'UNPAID' },
        select: {
          totalAmount: true,
          payments: { select: { amount: true } },
        },
      }),
      this.prisma.invoice.count({
        where: { createdAt: { gte: monthStart }, status: { not: 'CANCELLED' } },
      }),
      this.prisma.payment.groupBy({
        by: ['paymentMethod'],
        where: { paidAt: { gte: monthStart } },
        _sum: { amount: true },
        _count: { _all: true },
      }),
      this.prisma.invoiceItem.findMany({
        where: {
          invoice: {
            createdAt: { gte: monthStart },
            status: { not: 'CANCELLED' },
          },
        },
        select: { category: true, amount: true, description: true },
      }),
      this.prisma.payment.findMany({
        orderBy: { paidAt: 'desc' },
        take: 5,
        select: {
          id: true,
          amount: true,
          paymentMethod: true,
          paidAt: true,
          invoice: {
            select: {
              id: true,
              invoiceNumber: true,
              patient: {
                select: { firstName: true, lastName: true, photoUrl: true },
              },
            },
          },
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

    const openBalances = openInvoices.map((invoice) => {
      const paid = invoice.payments.reduce(
        (sum, payment) => sum + Number(payment.amount),
        0,
      );
      return Math.max(0, Number(invoice.totalAmount) - paid);
    });
    const outstanding = openBalances.reduce((sum, balance) => sum + balance, 0);
    const openInvoiceCount = openBalances.filter((balance) => balance > 0).length;

    const categoryTotals = new Map<string, { total: number; count: number }>();
    for (const item of monthInvoiceItems) {
      const category = resolveInvoiceCategory(item.category, item.description);
      const entry = categoryTotals.get(category) ?? { total: 0, count: 0 };
      entry.total += Number(item.amount);
      entry.count += 1;
      categoryTotals.set(category, entry);
    }

    const categories = [...categoryTotals.entries()]
      .map(([category, entry]) => ({
        category,
        label: INVOICE_CATEGORY_LABELS[category] ?? category,
        total: entry.total,
        count: entry.count,
      }))
      .filter((entry) => entry.total > 0)
      .sort((a, b) => b.total - a.total);

    const paymentMethods = methodGroups
      .map((entry) => ({
        method: entry.paymentMethod,
        label: PAYMENT_METHOD_LABELS[entry.paymentMethod] ?? entry.paymentMethod,
        total: Number(entry._sum.amount ?? 0),
        count: entry._count._all,
      }))
      .filter((entry) => entry.total > 0 || entry.count > 0)
      .sort((a, b) => b.total - a.total);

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
      invoicesThisMonth,
      openInvoices: openInvoiceCount,
      paymentMethods,
      categories,
      recentPayments: recentPayments.map((payment) => ({
        id: payment.id,
        invoiceId: payment.invoice.id,
        invoiceNumber: payment.invoice.invoiceNumber,
        patientName: `${payment.invoice.patient.firstName} ${payment.invoice.patient.lastName}`,
        patientPhotoUrl: payment.invoice.patient.photoUrl,
        amount: Number(payment.amount),
        method: payment.paymentMethod,
        methodLabel:
          PAYMENT_METHOD_LABELS[payment.paymentMethod] ?? payment.paymentMethod,
        paidAt: payment.paidAt.toISOString(),
      })),
    };
  }

  private async getLaboratory(now: Date, doctorId?: string) {
    const scope = doctorId ? { doctorId } : {};
    const todayStart = startOfDay(now);
    const tomorrow = addDays(todayStart, 1);
    const window = buildChartWindow(now);

    const [statusCounts, completedToday, queue, urgentPending, trendTests] =
      await Promise.all([
        this.prisma.labTest.groupBy({
          by: ['status'],
          where: scope,
          _count: { _all: true },
        }),
        this.prisma.labTest.count({
          where: {
            ...scope,
            status: 'VERIFIED',
            verifiedAt: { gte: todayStart, lt: tomorrow },
          },
        }),
        this.prisma.labTest.findMany({
          where: {
            ...scope,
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
        this.prisma.labTest.count({
          where: {
            ...scope,
            status: { in: ['REQUESTED', 'COLLECTED', 'IN_PROGRESS', 'COMPLETED'] },
            priority: { in: ['URGENT', 'STAT'] },
          },
        }),
        this.prisma.labTest.findMany({
          where: {
            ...scope,
            OR: [
              { createdAt: { gte: window[0].date } },
              { verifiedAt: { gte: window[0].date } },
            ],
          },
          select: { createdAt: true, verifiedAt: true },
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

    const requestedCounts = countByDay(
      trendTests.map((test) => test.createdAt),
      window,
    );
    const releasedCounts = countByDay(
      trendTests.flatMap((test) => (test.verifiedAt ? [test.verifiedAt] : [])),
      window,
    );

    return {
      pending: requested + collected + inProgress,
      inProgress,
      completedToday,
      awaitingVerification: counts.get('COMPLETED') ?? 0,
      urgentPending,
      statusBreakdown: LAB_STATUS_ORDER.map((status) => ({
        status,
        label: LAB_STATUS_LABELS[status] ?? status,
        count: counts.get(status) ?? 0,
      })),
      trend: window.map((day, index) => ({
        date: day.key,
        label: day.label,
        requested: requestedCounts[index] ?? 0,
        released: releasedCounts[index] ?? 0,
      })),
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

  private async getPharmacy(now: Date, doctorId?: string) {
    const prescriptionScope = doctorId ? { medicalRecord: { doctorId } } : {};
    const expiryLimit = addDays(now, EXPIRY_WINDOW_DAYS);
    const todayStart = startOfDay(now);
    const tomorrow = addDays(todayStart, 1);
    const window = buildChartWindow(now);
    const [
      medicines,
      prescriptionsPending,
      dispensedToday,
      dispensedPrescriptions,
      pendingPrescriptionRows,
    ] = await Promise.all([
      this.prisma.medicine.findMany({
        select: {
          id: true,
          name: true,
          stockQuantity: true,
          expiryDate: true,
        },
      }),
      this.prisma.prescription.count({
        where: { ...prescriptionScope, status: 'PENDING' },
      }),
      this.prisma.prescription.count({
        where: {
          ...prescriptionScope,
          status: 'DISPENSED',
          dispensedAt: { gte: todayStart, lt: tomorrow },
        },
      }),
      this.prisma.prescription.findMany({
        where: {
          ...prescriptionScope,
          status: 'DISPENSED',
          dispensedAt: { gte: window[0].date },
        },
        select: { dispensedAt: true },
      }),
      this.prisma.prescription.findMany({
        where: { ...prescriptionScope, status: 'PENDING' },
        orderBy: { createdAt: 'asc' },
        take: 5,
        select: {
          id: true,
          createdAt: true,
          notes: true,
          items: {
            select: {
              id: true,
              quantity: true,
              dosage: true,
              medicine: { select: { name: true } },
            },
          },
          medicalRecord: {
            select: {
              patient: {
                select: { firstName: true, lastName: true, photoUrl: true },
              },
              doctor: {
                select: {
                  firstName: true,
                  lastName: true,
                  user: { select: { email: true } },
                },
              },
            },
          },
        },
      }),
    ]);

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

    const healthCounts = {
      healthy: 0,
      expiring: 0,
      low: 0,
      critical: 0,
      outOfStock: 0,
      expired: 0,
    };

    for (const medicine of medicines) {
      const expired = medicine.expiryDate.getTime() < now.getTime();
      const expiring =
        !expired && medicine.expiryDate.getTime() <= expiryLimit.getTime();
      const outOfStock = medicine.stockQuantity <= 0;
      const critical = !outOfStock && medicine.stockQuantity <= 10;
      const low = !outOfStock && !critical && medicine.stockQuantity <= 20;

      if (expired) healthCounts.expired += 1;
      else if (outOfStock) healthCounts.outOfStock += 1;
      else if (critical) healthCounts.critical += 1;
      else if (low) healthCounts.low += 1;
      else if (expiring) healthCounts.expiring += 1;
      else healthCounts.healthy += 1;
    }

    const dispensedCounts = countByDay(
      dispensedPrescriptions.flatMap((prescription) =>
        prescription.dispensedAt ? [prescription.dispensedAt] : [],
      ),
      window,
    );

    return {
      alertCount: alertItems.length,
      lowStock: medicines.filter((medicine) => medicine.stockQuantity <= 20)
        .length,
      expiringSoon: medicines.filter(
        (medicine) => medicine.expiryDate.getTime() <= expiryLimit.getTime(),
      ).length,
      totalMedicines: medicines.length,
      healthyStock: healthCounts.healthy,
      prescriptionsPending,
      dispensedToday,
      stockHealth: [
        { key: 'healthy', label: 'Healthy', count: healthCounts.healthy },
        { key: 'expiring', label: 'Expiring soon', count: healthCounts.expiring },
        { key: 'low', label: 'Low stock', count: healthCounts.low },
        { key: 'critical', label: 'Critical stock', count: healthCounts.critical },
        { key: 'out-of-stock', label: 'Out of stock', count: healthCounts.outOfStock },
        { key: 'expired', label: 'Expired', count: healthCounts.expired },
      ],
      dispensingTrend: window.map((day, index) => ({
        date: day.key,
        label: day.label,
        dispensed: dispensedCounts[index] ?? 0,
      })),
      pendingPrescriptions: pendingPrescriptionRows.map((prescription) => ({
        id: prescription.id,
        patientName: `${prescription.medicalRecord.patient.firstName} ${prescription.medicalRecord.patient.lastName}`,
        patientPhotoUrl: prescription.medicalRecord.patient.photoUrl,
        doctorName: formatDoctorName(
          prescription.medicalRecord.doctor.firstName,
          prescription.medicalRecord.doctor.lastName,
          prescription.medicalRecord.doctor.user.email,
        ),
        itemCount: prescription.items.length,
        itemsSummary: prescription.items
          .map(
            (item) =>
              `${item.medicine.name} ×${item.quantity}`,
          )
          .join(', '),
        notes: prescription.notes,
        createdAt: prescription.createdAt.toISOString(),
      })),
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

  private async getRecords(now: Date, doctorId: string) {
    const monthStart = startOfMonth(now);

    const [thisMonth, recent] = await Promise.all([
      this.prisma.medicalRecord.count({
        where: { doctorId, createdAt: { gte: monthStart } },
      }),
      this.prisma.medicalRecord.findMany({
        where: { doctorId },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          diagnosis: true,
          createdAt: true,
          patient: {
            select: { firstName: true, lastName: true, photoUrl: true },
          },
        },
      }),
    ]);

    return {
      thisMonth,
      recent: recent.map((record) => ({
        id: record.id,
        patientName: `${record.patient.firstName} ${record.patient.lastName}`,
        patientPhotoUrl: record.patient.photoUrl,
        diagnosis: record.diagnosis,
        createdAt: record.createdAt.toISOString(),
      })),
    };
  }

  private async getAdmissions(now: Date) {
    const todayStart = startOfDay(now);
    const tomorrow = addDays(todayStart, 1);

    const [
      active,
      admittedToday,
      dischargesToday,
      beds,
      occupiedBeds,
      wards,
      bedGroups,
      occupiedGroups,
      inpatients,
    ] = await Promise.all([
      this.prisma.admission.count({ where: { status: 'ADMITTED' } }),
      this.prisma.admission.count({
        where: { admissionDate: { gte: todayStart, lt: tomorrow } },
      }),
      this.prisma.admission.count({
        where: { dischargeDate: { gte: todayStart, lt: tomorrow } },
      }),
      this.prisma.bed.count({ where: { isActive: true } }),
      this.prisma.admission.count({
        where: { status: 'ADMITTED', bedId: { not: null } },
      }),
      this.prisma.ward.findMany({
        where: { isActive: true },
        orderBy: { name: 'asc' },
        select: { id: true, name: true },
      }),
      this.prisma.bed.groupBy({
        by: ['wardId'],
        where: { isActive: true },
        _count: { _all: true },
      }),
      this.prisma.admission.groupBy({
        by: ['wardId'],
        where: {
          status: 'ADMITTED',
          bedId: { not: null },
          wardId: { not: null },
        },
        _count: { _all: true },
      }),
      this.prisma.admission.findMany({
        where: { status: 'ADMITTED' },
        orderBy: { admissionDate: 'desc' },
        take: 5,
        select: {
          id: true,
          roomNumber: true,
          admissionDate: true,
          expectedDischargeDate: true,
          status: true,
          patient: {
            select: { firstName: true, lastName: true, photoUrl: true },
          },
          ward: { select: { name: true } },
          bed: { select: { label: true } },
          doctor: {
            select: {
              firstName: true,
              lastName: true,
              user: { select: { email: true } },
            },
          },
        },
      }),
    ]);

    const bedCounts = new Map(
      bedGroups.map((group) => [group.wardId, group._count._all]),
    );
    const occupiedCounts = new Map(
      occupiedGroups.map((group) => [group.wardId, group._count._all]),
    );

    const availableBeds = Math.max(0, beds - occupiedBeds);
    const occupancyRate = beds > 0 ? Math.round((occupiedBeds / beds) * 100) : 0;

    return {
      active,
      admittedToday,
      dischargesToday,
      beds,
      occupiedBeds,
      availableBeds,
      occupancyRate,
      wards: wards.map((ward) => {
        const totalBeds = bedCounts.get(ward.id) ?? 0;
        const occupied = occupiedCounts.get(ward.id) ?? 0;
        const available = Math.max(0, totalBeds - occupied);

        return {
          id: ward.id,
          name: ward.name,
          totalBeds,
          occupiedBeds: occupied,
          availableBeds: available,
          occupancyRate:
            totalBeds > 0 ? Math.round((occupied / totalBeds) * 100) : 0,
        };
      }),
      inpatients: inpatients.map((admission) => ({
        id: admission.id,
        patientName: `${admission.patient.firstName} ${admission.patient.lastName}`,
        patientPhotoUrl: admission.patient.photoUrl,
        wardName: admission.ward?.name ?? null,
        bedLabel: admission.bed?.label ?? null,
        roomNumber: admission.roomNumber,
        doctorName: admission.doctor
          ? formatDoctorName(
              admission.doctor.firstName,
              admission.doctor.lastName,
              admission.doctor.user.email,
            )
          : null,
        admissionDate: admission.admissionDate.toISOString(),
        expectedDischargeDate:
          admission.expectedDischargeDate?.toISOString() ?? null,
        status: admission.status,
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
