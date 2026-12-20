"use client";

import Link from "next/link";
import type { DashboardData } from "@/lib/api";
import { AppIcon, type IconName } from "@/components/app-icon";
import { Badge } from "@/components/ui/badge";
import { PatientAvatar } from "@/components/patients/patient-avatar";
import { cn } from "@/lib/cn";
import {
  formatCompactCurrency,
  formatCurrency,
  formatNumber,
  formatPercent,
  formatShortDate,
  formatTime,
} from "@/lib/format";
import { DashboardPanel } from "./dashboard-panel";
import { KpiCard } from "./kpi-card";
import { LabQueueCard } from "./lab-queue-card";
import { PharmacyAlertsCard } from "./pharmacy-alerts-card";
import { RevenueCard } from "./revenue-card";
import { AppointmentMixCard } from "./appointment-mix-card";
import { PatientFlowCard } from "./patient-flow-card";
import { RecentPatientsCard } from "./recent-patients-card";
import { TodayScheduleCard } from "./today-schedule-card";
import {
  BreakdownDonutCard,
  QuickLinksCard,
  SeriesBarCard,
} from "./insight-cards";

type Patients = NonNullable<DashboardData["patients"]>;
type Appointments = NonNullable<DashboardData["appointments"]>;
type Laboratory = NonNullable<DashboardData["laboratory"]>;
type Pharmacy = NonNullable<DashboardData["pharmacy"]>;
type Revenue = NonNullable<DashboardData["revenue"]>;
type Records = NonNullable<DashboardData["records"]>;
type Admissions = NonNullable<DashboardData["admissions"]>;

const kpiDelays = [
  "enter-1",
  "enter-2",
  "enter-3",
  "enter-4",
  "enter-5",
] as const;

const LAB_STATUS_COLORS: Record<string, string> = {
  REQUESTED: "#94a3b8",
  COLLECTED: "#2b7fba",
  IN_PROGRESS: "#d97706",
  COMPLETED: "#7c3aed",
  VERIFIED: "#157347",
  CANCELLED: "#b42318",
};

const STOCK_HEALTH_COLORS: Record<string, string> = {
  healthy: "#157347",
  expiring: "#d97706",
  low: "#2b7fba",
  critical: "#ea580c",
  "out-of-stock": "#b42318",
  expired: "#6b21a8",
};

const PAYMENT_METHOD_COLORS: Record<string, string> = {
  CASH: "#157347",
  CARD: "#2b7fba",
  BANK_TRANSFER: "#0f766e",
  INSURANCE: "#d97706",
};

const SERVICE_CATEGORY_META: Record<
  string,
  { icon: IconName; color: string }
> = {
  CONSULTATION: { icon: "doctor", color: "#17669f" },
  LABORATORY: { icon: "lab", color: "#7c3aed" },
  PHARMACY: { icon: "pharmacy", color: "#157347" },
  ADMISSION: { icon: "admissions", color: "#d97706" },
  OTHER: { icon: "billing", color: "#64748b" },
};

function serviceCategoryMeta(category: string) {
  return SERVICE_CATEGORY_META[category] ?? SERVICE_CATEGORY_META.OTHER;
}

function timeLabel(iso: string) {
  const date = new Date(iso);
  const now = new Date();

  if (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  ) {
    return `Today · ${formatTime(iso)}`;
  }

  return `${formatShortDate(iso)} · ${formatTime(iso)}`;
}

export function LaboratoryOverview({
  laboratory,
}: {
  laboratory: Laboratory;
}) {
  const statusCount = (status: string) =>
    laboratory.statusBreakdown.find((entry) => entry.status === status)
      ?.count ?? 0;
  const requested = statusCount("REQUESTED");
  const collected = statusCount("COLLECTED");
  const totalRequested = laboratory.trend.reduce(
    (sum, point) => sum + point.requested,
    0,
  );
  const totalReleased = laboratory.trend.reduce(
    (sum, point) => sum + point.released,
    0,
  );

  return (
    <>
      <section
        aria-label="Laboratory indicators"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <KpiCard
          label="Open test requests"
          value={formatNumber(laboratory.pending)}
          detail={`${formatNumber(requested)} awaiting sample · ${formatNumber(collected)} collected`}
          icon="lab"
          tone="brand"
          className={kpiDelays[0]}
        />
        <KpiCard
          label="Urgent & STAT tests"
          value={formatNumber(laboratory.urgentPending)}
          detail="High-priority tests still open"
          icon="alert"
          tone="rose"
          className={kpiDelays[1]}
        />
        <KpiCard
          label="Awaiting verification"
          value={formatNumber(laboratory.awaitingVerification)}
          detail="Results entered and ready for review"
          icon="eye"
          tone="amber"
          className={kpiDelays[2]}
        />
        <KpiCard
          label="Released today"
          value={formatNumber(laboratory.completedToday)}
          detail={`${formatNumber(laboratory.inProgress)} samples in analysis`}
          icon="check"
          tone="teal"
          className={kpiDelays[3]}
        />
      </section>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <SeriesBarCard
          title="Test volume"
          description="Requests received and results released, last 14 days"
          action={
            <Link
              href="/reports/laboratory"
              className="inline-flex items-center gap-1 text-[12px] font-medium text-brand-700 transition-colors hover:text-brand-800"
            >
              Lab reports
              <AppIcon name="arrowRight" className="h-3.5 w-3.5" />
            </Link>
          }
          points={laboratory.trend.map((point) => ({
            date: point.date,
            label: point.label,
          }))}
          series={[
            {
              key: "requested",
              label: "Requested",
              color: "#2b7fba",
              values: laboratory.trend.map((point) => point.requested),
            },
            {
              key: "released",
              label: "Released",
              color: "#0f766e",
              values: laboratory.trend.map((point) => point.released),
            },
          ]}
          ariaLabel={`Laboratory volume over the last 14 days: ${formatNumber(totalRequested)} tests requested and ${formatNumber(totalReleased)} results released.`}
          emptyIcon="lab"
          emptyTitle="No laboratory activity yet"
          emptyDescription="Test requests and released results from the last 14 days will appear here."
          className="enter-2"
        />
        <BreakdownDonutCard
          title="Workflow status"
          description="All laboratory tests by current stage"
          action={
            <Link
              href="/laboratory/list"
              className="inline-flex items-center gap-1 text-[12px] font-medium text-brand-700 transition-colors hover:text-brand-800"
            >
              All tests
              <AppIcon name="arrowRight" className="h-3.5 w-3.5" />
            </Link>
          }
          slices={laboratory.statusBreakdown.map((entry) => ({
            key: entry.status,
            label: entry.label,
            value: entry.count,
            color: LAB_STATUS_COLORS[entry.status] ?? "#7b8794",
          }))}
          centerLabel="tests"
          formatValue={formatNumber}
          emptyIcon="lab"
          emptyTitle="No tests recorded yet"
          emptyDescription="The laboratory workflow breakdown will appear when tests are requested."
          className="enter-3"
        />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <LabQueueCard laboratory={laboratory} className="enter-4" />
        <QuickLinksCard
          title="Laboratory shortcuts"
          description="Jump straight to the worklist, catalogue and reports"
          className="enter-5"
          links={[
            {
              href: "/laboratory",
              label: "Laboratory worklist",
              detail: "Collect samples, enter and verify results",
              icon: "lab",
              color: "#17669f",
            },
            {
              href: "/laboratory/catalog",
              label: "Test catalogue",
              detail: "Manage tests, sample types and reference ranges",
              icon: "file",
              color: "#0f766e",
            },
            {
              href: "/reports/laboratory",
              label: "Laboratory reports",
              detail: "Workload and turnaround analytics",
              icon: "reports",
              color: "#d97706",
            },
            {
              href: "/patients",
              label: "Patient directory",
              detail: "Look up patients and their records",
              icon: "patients",
              color: "#7c3aed",
            },
          ]}
        />
      </div>
    </>
  );
}

export function PharmacyOverview({ pharmacy }: { pharmacy: Pharmacy }) {
  const totalDispensed = pharmacy.dispensingTrend.reduce(
    (sum, point) => sum + point.dispensed,
    0,
  );
  const healthyShare =
    pharmacy.totalMedicines > 0
      ? formatPercent(pharmacy.healthyStock, pharmacy.totalMedicines)
      : "0%";

  return (
    <>
      <section
        aria-label="Pharmacy indicators"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <KpiCard
          label="Prescriptions waiting"
          value={formatNumber(pharmacy.prescriptionsPending)}
          detail="Pending prescriptions ready to dispense"
          icon="file"
          tone="amber"
          className={kpiDelays[0]}
        />
        <KpiCard
          label="Dispensed today"
          value={formatNumber(pharmacy.dispensedToday)}
          detail="Prescriptions completed today"
          icon="check"
          tone="teal"
          className={kpiDelays[1]}
        />
        <KpiCard
          label="Stock alerts"
          value={formatNumber(pharmacy.alertCount)}
          detail={`${formatNumber(pharmacy.lowStock)} low stock · ${formatNumber(pharmacy.expiringSoon)} expiring soon`}
          icon="alert"
          tone="rose"
          className={kpiDelays[2]}
        />
        <KpiCard
          label="Medicines tracked"
          value={formatNumber(pharmacy.totalMedicines)}
          detail={`${healthyShare} in healthy stock range`}
          icon="inventory"
          tone="brand"
          className={kpiDelays[3]}
        />
      </section>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <SeriesBarCard
          title="Dispensing activity"
          description="Prescriptions dispensed over the last 14 days"
          action={
            <Link
              href="/reports/pharmacy"
              className="inline-flex items-center gap-1 text-[12px] font-medium text-brand-700 transition-colors hover:text-brand-800"
            >
              Pharmacy reports
              <AppIcon name="arrowRight" className="h-3.5 w-3.5" />
            </Link>
          }
          points={pharmacy.dispensingTrend.map((point) => ({
            date: point.date,
            label: point.label,
          }))}
          series={[
            {
              key: "dispensed",
              label: "Dispensed",
              color: "#0f766e",
              values: pharmacy.dispensingTrend.map((point) => point.dispensed),
            },
          ]}
          ariaLabel={`Pharmacy activity over the last 14 days: ${formatNumber(totalDispensed)} prescriptions dispensed.`}
          emptyIcon="pharmacy"
          emptyTitle="No dispensing activity yet"
          emptyDescription="Prescriptions dispensed over the last 14 days will appear here."
          className="enter-2"
        />
        <BreakdownDonutCard
          title="Stock health"
          description="Medicines grouped by stock and expiry status"
          action={
            <Link
              href="/pharmacy/inventory"
              className="inline-flex items-center gap-1 text-[12px] font-medium text-brand-700 transition-colors hover:text-brand-800"
            >
              Inventory
              <AppIcon name="arrowRight" className="h-3.5 w-3.5" />
            </Link>
          }
          slices={pharmacy.stockHealth.map((entry) => ({
            key: entry.key,
            label: entry.label,
            value: entry.count,
            color: STOCK_HEALTH_COLORS[entry.key] ?? "#7b8794",
          }))}
          centerLabel="medicines"
          formatValue={formatNumber}
          emptyIcon="inventory"
          emptyTitle="No medicines in stock"
          emptyDescription="Stock and expiry status will appear once medicines are added."
          className="enter-3"
        />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <PendingPrescriptionsCard pharmacy={pharmacy} className="enter-4" />
        <PharmacyAlertsCard pharmacy={pharmacy} className="enter-5" />
      </div>
    </>
  );
}

function PendingPrescriptionsCard({
  pharmacy,
  className,
}: {
  pharmacy: Pharmacy;
  className?: string;
}) {
  return (
    <DashboardPanel
      title="Prescriptions to dispense"
      description={`${formatNumber(pharmacy.prescriptionsPending)} waiting · oldest first`}
      className={className}
      action={
        <Link
          href="/pharmacy/prescriptions"
          className="inline-flex items-center gap-1 text-[12px] font-medium text-brand-700 transition-colors hover:text-brand-800"
        >
          Open queue
          <AppIcon name="arrowRight" className="h-3.5 w-3.5" />
        </Link>
      }
      contentClassName="border-t border-line"
    >
      {pharmacy.pendingPrescriptions.length > 0 ? (
        <ul className="divide-y divide-line">
          {pharmacy.pendingPrescriptions.map((prescription) => (
            <li key={prescription.id}>
              <Link
                href={`/pharmacy/prescriptions/${prescription.id}`}
                className="flex items-start gap-3 px-5 py-3.5 transition-colors hover:bg-brand-50/40 sm:px-6"
              >
                <PatientAvatar
                  name={prescription.patientName}
                  src={prescription.patientPhotoUrl}
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p
                      className="truncate text-[13px] font-semibold text-ink"
                      title={prescription.patientName}
                    >
                      {prescription.patientName}
                    </p>
                    <Badge className="shrink-0 text-[9.5px]">Pending</Badge>
                  </div>
                  <p className="mt-0.5 truncate text-[11.5px] text-muted">
                    {prescription.doctorName} · {prescription.itemCount}{" "}
                    {prescription.itemCount === 1 ? "item" : "items"}
                  </p>
                  <p className="mt-1 truncate text-[11.5px] text-subtle">
                    {prescription.itemsSummary}
                  </p>
                  <p className="mt-0.5 text-[11px] text-subtle">
                    {timeLabel(prescription.createdAt)}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex min-h-[220px] flex-col items-center justify-center px-6 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
            <AppIcon name="check" className="h-[18px] w-[18px]" />
          </span>
          <p className="mt-3 text-[13px] font-semibold text-ink">
            No prescriptions waiting
          </p>
          <p className="mt-1 max-w-[250px] text-[12px] leading-5 text-muted">
            New prescriptions from doctors will appear here ready to dispense.
          </p>
        </div>
      )}
    </DashboardPanel>
  );
}

export function FinanceOverview({ revenue }: { revenue: Revenue }) {
  return (
    <>
      <section
        aria-label="Finance indicators"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <KpiCard
          label="Revenue this month"
          value={formatCompactCurrency(revenue.month)}
          detail="Collected across all payment methods"
          icon="billing"
          tone="brand"
          className={kpiDelays[0]}
        />
        <KpiCard
          label="Collected today"
          value={formatCurrency(revenue.today)}
          detail="Payments recorded today"
          icon="check"
          tone="teal"
          className={kpiDelays[1]}
        />
        <KpiCard
          label="Outstanding balance"
          value={formatCompactCurrency(revenue.outstanding)}
          detail={`Across ${formatNumber(revenue.openInvoices)} open invoices`}
          icon="alert"
          tone="rose"
          className={kpiDelays[2]}
        />
        <KpiCard
          label="Invoices this month"
          value={formatNumber(revenue.invoicesThisMonth)}
          detail={`${formatNumber(revenue.openInvoices)} open invoices overall`}
          icon="file"
          tone="amber"
          className={kpiDelays[3]}
        />
      </section>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <RevenueCard revenue={revenue} className="enter-2" />
        <BreakdownDonutCard
          title="Payment methods"
          description="Collected this month by payment method"
          action={
            <Link
              href="/reports/revenue"
              className="inline-flex items-center gap-1 text-[12px] font-medium text-brand-700 transition-colors hover:text-brand-800"
            >
              Revenue report
              <AppIcon name="arrowRight" className="h-3.5 w-3.5" />
            </Link>
          }
          slices={revenue.paymentMethods.map((entry) => ({
            key: entry.method,
            label: entry.label,
            value: entry.total,
            color: PAYMENT_METHOD_COLORS[entry.method] ?? "#7b8794",
            meta: `${formatNumber(entry.count)} ${entry.count === 1 ? "payment" : "payments"}`,
          }))}
          centerLabel="this month"
          formatValue={formatCompactCurrency}
          emptyIcon="billing"
          emptyTitle="No payments this month"
          emptyDescription="Collections by payment method will appear once payments are recorded."
          className="enter-3"
        />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <ServiceRevenueCard categories={revenue.categories} className="enter-4" />
        <RecentPaymentsCard revenue={revenue} className="enter-5" />
      </div>
    </>
  );
}

function ServiceRevenueCard({
  categories,
  className,
}: {
  categories: Revenue["categories"];
  className?: string;
}) {
  const sorted = [...categories]
    .filter((entry) => entry.total > 0)
    .sort((a, b) => b.total - a.total);
  const total = sorted.reduce((sum, entry) => sum + entry.total, 0);
  const itemCount = sorted.reduce((sum, entry) => sum + entry.count, 0);
  const leadCategory = sorted[0];
  const leadMeta = leadCategory ? serviceCategoryMeta(leadCategory.category) : null;

  return (
    <DashboardPanel
      title="Revenue by service"
      description="Invoiced value this month by category"
      className={className}
      action={
        <Link
          href="/billing"
          className="inline-flex items-center gap-1 text-[12px] font-medium text-brand-700 transition-colors hover:text-brand-800"
        >
          Open billing
          <AppIcon name="arrowRight" className="h-3.5 w-3.5" />
        </Link>
      }
      contentClassName="border-t border-line px-5 pb-5 pt-5 sm:px-6 sm:pb-6"
    >
      {sorted.length > 0 ? (
        <div className="flex h-full flex-col gap-4">
          <div className="rounded-xl border border-brand-100/80 bg-brand-50/35 px-4 py-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-subtle">
                  Total invoiced this month
                </p>
                <p className="mt-1.5 text-[24px] font-semibold leading-none tracking-[-0.04em] text-ink tabular-nums">
                  {formatCompactCurrency(total)}
                </p>
                <p className="mt-2 text-[11.5px] text-muted">
                  Across {formatNumber(itemCount)} invoice{" "}
                  {itemCount === 1 ? "line" : "lines"}
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-[10px] font-semibold text-muted">
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: leadMeta?.color }}
                />
                {sorted.length} {sorted.length === 1 ? "category" : "categories"}
              </span>
            </div>

            {sorted.length > 1 ? (
              <div
                className="mt-4 flex h-2.5 w-full overflow-hidden rounded-full bg-surface"
                role="img"
                aria-label={`Service revenue mix: ${sorted
                  .map(
                    (entry) =>
                      `${entry.label} ${formatCompactCurrency(entry.total)} (${formatPercent(entry.total, total)})`,
                  )
                  .join(", ")}`}
              >
                {sorted.map((entry) => {
                  const meta = serviceCategoryMeta(entry.category);

                  return (
                    <span
                      key={entry.category}
                      className="h-full first:rounded-l-full last:rounded-r-full"
                      style={{
                        width: `${(entry.total / total) * 100}%`,
                        backgroundColor: meta.color,
                      }}
                      title={`${entry.label}: ${formatCurrency(entry.total)} (${formatPercent(entry.total, total)})`}
                    />
                  );
                })}
              </div>
            ) : (
              <p className="mt-4 text-[11.5px] leading-5 text-muted">
                All invoiced value this month is under{" "}
                <span className="font-medium text-ink">{leadCategory.label}</span>.
              </p>
            )}
          </div>

          <div
            className={cn(
              "grid gap-2.5",
              sorted.length > 1 && "sm:grid-cols-2",
            )}
          >
            {sorted.map((entry) => {
              const meta = serviceCategoryMeta(entry.category);

              return (
                <div
                  key={entry.category}
                  className="rounded-xl border border-line/80 bg-surface p-3.5 transition-colors hover:border-brand-200 hover:bg-brand-50/20"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-lg"
                      style={{
                        backgroundColor: `${meta.color}14`,
                        color: meta.color,
                      }}
                    >
                      <AppIcon name={meta.icon} className="h-4 w-4" />
                    </span>
                    <span className="text-[11px] font-semibold tabular-nums text-muted">
                      {formatPercent(entry.total, total)}
                    </span>
                  </div>
                  <p
                    className="mt-2.5 truncate text-[12px] font-semibold text-ink"
                    title={entry.label}
                  >
                    {entry.label}
                  </p>
                  <div className="mt-0.5 flex items-baseline justify-between gap-2">
                    <span className="text-[12px] font-semibold tabular-nums text-ink">
                      {formatCompactCurrency(entry.total)}
                    </span>
                    <span className="text-[10.5px] text-subtle">
                      {formatNumber(entry.count)}{" "}
                      {entry.count === 1 ? "item" : "items"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="flex min-h-[220px] flex-col items-center justify-center px-6 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <AppIcon name="billing" className="h-[18px] w-[18px]" />
          </span>
          <p className="mt-3 text-[13px] font-semibold text-ink">
            No invoices this month
          </p>
          <p className="mt-1 max-w-[250px] text-[12px] leading-5 text-muted">
            Invoiced services will be grouped by category here.
          </p>
        </div>
      )}
    </DashboardPanel>
  );
}

function RecentPaymentsCard({
  revenue,
  className,
}: {
  revenue: Revenue;
  className?: string;
}) {
  return (
    <DashboardPanel
      title="Recent payments"
      description="Latest payments recorded across billing"
      className={className}
      action={
        <Link
          href="/billing"
          className="inline-flex items-center gap-1 text-[12px] font-medium text-brand-700 transition-colors hover:text-brand-800"
        >
          Open billing
          <AppIcon name="arrowRight" className="h-3.5 w-3.5" />
        </Link>
      }
      contentClassName="border-t border-line"
    >
      {revenue.recentPayments.length > 0 ? (
        <ul className="divide-y divide-line">
          {revenue.recentPayments.map((payment) => (
            <li key={payment.id}>
              <Link
                href={`/billing/${payment.invoiceId}`}
                className="flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-brand-50/40 sm:px-6"
              >
                <PatientAvatar
                  name={payment.patientName}
                  src={payment.patientPhotoUrl}
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <p
                    className="truncate text-[13px] font-semibold text-ink"
                    title={payment.patientName}
                  >
                    {payment.patientName}
                  </p>
                  <p className="mt-0.5 truncate text-[11.5px] text-muted">
                    {payment.invoiceNumber} · {payment.methodLabel} ·{" "}
                    {timeLabel(payment.paidAt)}
                  </p>
                </div>
                <span className="shrink-0 text-[13px] font-semibold tabular-nums text-ink">
                  {formatCurrency(payment.amount)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex min-h-[220px] flex-col items-center justify-center px-6 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <AppIcon name="billing" className="h-[18px] w-[18px]" />
          </span>
          <p className="mt-3 text-[13px] font-semibold text-ink">
            No payments recorded yet
          </p>
          <p className="mt-1 max-w-[250px] text-[12px] leading-5 text-muted">
            The latest patient payments will appear here as they are recorded.
          </p>
        </div>
      )}
    </DashboardPanel>
  );
}

export function DoctorOverview({
  appointments,
  laboratory,
  pharmacy,
  records,
  dateLabel,
}: {
  appointments: Appointments;
  laboratory: Laboratory;
  pharmacy: Pharmacy;
  records: Records;
  dateLabel: string;
}) {
  const totalVisits = appointments.visits.reduce(
    (sum, point) => sum + point.value,
    0,
  );

  return (
    <>
      <section
        aria-label="Doctor indicators"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <KpiCard
          label="Today's appointments"
          value={formatNumber(appointments.today)}
          detail={`${formatNumber(appointments.completedToday)} completed · ${formatNumber(appointments.upcomingToday)} upcoming`}
          icon="appointments"
          tone="brand"
          className={kpiDelays[0]}
        />
        <KpiCard
          label="Consultations this month"
          value={formatNumber(records.thisMonth)}
          detail="Clinical notes recorded this month"
          icon="records"
          tone="teal"
          className={kpiDelays[1]}
        />
        <KpiCard
          label="My lab tests open"
          value={formatNumber(laboratory.pending)}
          detail={`${formatNumber(laboratory.inProgress)} in progress · ${formatNumber(laboratory.awaitingVerification)} awaiting verification`}
          icon="lab"
          tone="amber"
          className={kpiDelays[2]}
        />
        <KpiCard
          label="Prescriptions waiting"
          value={formatNumber(pharmacy.prescriptionsPending)}
          detail={`${formatNumber(pharmacy.dispensedToday)} dispensed today`}
          icon="pharmacy"
          tone="rose"
          className={kpiDelays[3]}
        />
      </section>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <TodayScheduleCard
          appointments={appointments}
          dateLabel={dateLabel}
          className="enter-2"
        />
        <AppointmentMixCard appointments={appointments} className="enter-3" />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <SeriesBarCard
          title="Consultation activity"
          description="Patient visits over the last 14 days"
          action={
            <Link
              href="/appointments"
              className="inline-flex items-center gap-1 text-[12px] font-medium text-brand-700 transition-colors hover:text-brand-800"
            >
              Appointments
              <AppIcon name="arrowRight" className="h-3.5 w-3.5" />
            </Link>
          }
          points={appointments.visits.map((point) => ({
            date: point.date,
            label: point.label,
          }))}
          series={[
            {
              key: "visits",
              label: "Visits",
              color: "#17669f",
              values: appointments.visits.map((point) => point.value),
            },
          ]}
          ariaLabel={`Consultation activity over the last 14 days: ${formatNumber(totalVisits)} patient visits.`}
          emptyIcon="appointments"
          emptyTitle="No consultations recorded"
          emptyDescription="Your completed and scheduled visits from the last 14 days will appear here."
          className="enter-4"
        />
        <RecentRecordsCard records={records} className="enter-5" />
      </div>
    </>
  );
}

export function NurseOverview({
  admissions,
  appointments,
  laboratory,
  pharmacy,
  dateLabel,
}: {
  admissions: Admissions;
  appointments: Appointments;
  laboratory: Laboratory;
  pharmacy: Pharmacy;
  dateLabel: string;
}) {
  return (
    <>
      <section
        aria-label="Nurse indicators"
        className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5"
      >
        <KpiCard
          label="Inpatients"
          value={formatNumber(admissions.active)}
          detail={`${formatNumber(admissions.admittedToday)} admitted today · ${formatNumber(admissions.dischargesToday)} discharged today`}
          icon="admissions"
          tone="brand"
          className={kpiDelays[0]}
        />
        <KpiCard
          label="Available beds"
          value={formatNumber(admissions.availableBeds)}
          detail={`${formatNumber(admissions.beds)} beds · ${admissions.occupancyRate}% occupied`}
          icon="building"
          tone="teal"
          className={kpiDelays[1]}
        />
        <KpiCard
          label="Today's appointments"
          value={formatNumber(appointments.today)}
          detail={`${formatNumber(appointments.completedToday)} completed · ${formatNumber(appointments.upcomingToday)} upcoming`}
          icon="appointments"
          tone="amber"
          className={kpiDelays[2]}
        />
        <KpiCard
          label="Open lab tests"
          value={formatNumber(laboratory.pending)}
          detail={`${formatNumber(laboratory.inProgress)} in progress · ${formatNumber(laboratory.awaitingVerification)} awaiting verification`}
          icon="lab"
          tone="brand"
          className={kpiDelays[3]}
        />
        <KpiCard
          label="Prescriptions waiting"
          value={formatNumber(pharmacy.prescriptionsPending)}
          detail={`${formatNumber(pharmacy.dispensedToday)} dispensed today`}
          icon="pharmacy"
          tone="rose"
          className={kpiDelays[4]}
        />
      </section>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        <WardOccupancyCard admissions={admissions} className="enter-2" />
        <InpatientsCard admissions={admissions} className="enter-3" />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <TodayScheduleCard
          appointments={appointments}
          dateLabel={dateLabel}
          className="enter-4"
        />
        <LabQueueCard laboratory={laboratory} className="enter-5" />
      </div>
    </>
  );
}

export function ReceptionistOverview({
  patients,
  appointments,
  admissions,
  revenue,
  dateLabel,
}: {
  patients: Patients;
  appointments: Appointments;
  admissions: Admissions;
  revenue: Revenue;
  dateLabel: string;
}) {
  return (
    <>
      <section
        aria-label="Front desk indicators"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <KpiCard
          label="Today's appointments"
          value={formatNumber(appointments.today)}
          detail={`${formatNumber(appointments.completedToday)} completed · ${formatNumber(appointments.upcomingToday)} upcoming`}
          icon="appointments"
          tone="brand"
          className={kpiDelays[0]}
        />
        <KpiCard
          label="Registered this month"
          value={formatNumber(patients.thisMonth)}
          detail={`${formatNumber(patients.total)} patients in the registry`}
          icon="patients"
          tone="teal"
          className={kpiDelays[1]}
        />
        <KpiCard
          label="Available beds"
          value={formatNumber(admissions.availableBeds)}
          detail={`${formatNumber(admissions.active)} inpatients · ${admissions.occupancyRate}% occupied`}
          icon="admissions"
          tone="amber"
          className={kpiDelays[2]}
        />
        <KpiCard
          label="Collected today"
          value={formatCurrency(revenue.today)}
          detail={`${formatCompactCurrency(revenue.outstanding)} outstanding · ${formatNumber(revenue.openInvoices)} open invoices`}
          icon="billing"
          tone="rose"
          className={kpiDelays[3]}
        />
      </section>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <TodayScheduleCard
          appointments={appointments}
          dateLabel={dateLabel}
          className="enter-2"
        />
        <AppointmentMixCard appointments={appointments} className="enter-3" />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <PatientFlowCard
          registrations={patients.registrations}
          visits={appointments.visits}
          className="enter-4"
        />
        <RecentPatientsCard patients={patients} className="enter-5" />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <RevenueCard revenue={revenue} className="enter-4" />
        <QuickLinksCard
          title="Front desk shortcuts"
          description="The actions reception uses most during a clinic day"
          className="enter-5"
          links={[
            {
              href: "/appointments",
              label: "Appointments desk",
              detail: "Book, reschedule and manage the daily clinic list",
              icon: "appointments",
              color: "#17669f",
            },
            {
              href: "/patients/new",
              label: "Register a patient",
              detail: "Create a new patient record and demographics",
              icon: "patients",
              color: "#0f766e",
            },
            {
              href: "/admissions",
              label: "Admissions & beds",
              detail: "Check bed availability and manage admissions",
              icon: "admissions",
              color: "#d97706",
            },
            {
              href: "/billing",
              label: "Billing & payments",
              detail: "Raise invoices and record patient payments",
              icon: "billing",
              color: "#7c3aed",
            },
          ]}
        />
      </div>
    </>
  );
}

function RecentRecordsCard({
  records,
  className,
}: {
  records: Records;
  className?: string;
}) {
  return (
    <DashboardPanel
      title="Recent clinical notes"
      description="Your latest consultation records"
      className={className}
      action={
        <Link
          href="/medical-records"
          className="inline-flex items-center gap-1 text-[12px] font-medium text-brand-700 transition-colors hover:text-brand-800"
        >
          All records
          <AppIcon name="arrowRight" className="h-3.5 w-3.5" />
        </Link>
      }
      contentClassName="border-t border-line"
    >
      {records.recent.length > 0 ? (
        <ul className="divide-y divide-line">
          {records.recent.map((record) => (
            <li key={record.id}>
              <Link
                href={`/medical-records/${record.id}`}
                className="flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-brand-50/40 sm:px-6"
              >
                <PatientAvatar
                  name={record.patientName}
                  src={record.patientPhotoUrl}
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <p
                    className="truncate text-[13px] font-semibold text-ink"
                    title={record.patientName}
                  >
                    {record.patientName}
                  </p>
                  <p
                    className="mt-0.5 truncate text-[11.5px] text-muted"
                    title={record.diagnosis}
                  >
                    {record.diagnosis}
                  </p>
                </div>
                <span className="shrink-0 text-[11px] text-subtle">
                  {timeLabel(record.createdAt)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex min-h-[220px] flex-col items-center justify-center px-6 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <AppIcon name="records" className="h-[18px] w-[18px]" />
          </span>
          <p className="mt-3 text-[13px] font-semibold text-ink">
            No clinical notes yet
          </p>
          <p className="mt-1 max-w-[250px] text-[12px] leading-5 text-muted">
            Consultation records you complete will appear here.
          </p>
        </div>
      )}
    </DashboardPanel>
  );
}

function WardOccupancyCard({
  admissions,
  className,
}: {
  admissions: Admissions;
  className?: string;
}) {
  return (
    <DashboardPanel
      title="Ward occupancy"
      description={`${formatNumber(admissions.availableBeds)} beds available across ${admissions.wards.length} ${admissions.wards.length === 1 ? "ward" : "wards"}`}
      className={className}
      action={
        <Link
          href="/admissions"
          className="inline-flex items-center gap-1 text-[12px] font-medium text-brand-700 transition-colors hover:text-brand-800"
        >
          Occupancy board
          <AppIcon name="arrowRight" className="h-3.5 w-3.5" />
        </Link>
      }
      contentClassName="border-t border-line"
    >
      {admissions.wards.length > 0 ? (
        <ul className="divide-y divide-line">
          {admissions.wards.map((ward) => (
            <li key={ward.id} className="px-5 py-3.5 sm:px-6">
              <div className="flex items-center justify-between gap-3">
                <p className="truncate text-[13px] font-semibold text-ink">
                  {ward.name}
                </p>
                <p className="shrink-0 text-[12px] tabular-nums text-subtle">
                  <span className="font-semibold text-ink">
                    {formatNumber(ward.occupiedBeds)}
                  </span>{" "}
                  / {formatNumber(ward.totalBeds)} beds ·{" "}
                  {ward.occupancyRate}%
                </p>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-muted">
                <div
                  className="h-full rounded-full transition-[width] duration-500"
                  style={{
                    width:
                      ward.totalBeds > 0
                        ? `${Math.max(ward.occupancyRate, 2)}%`
                        : "0%",
                    backgroundColor: occupancyColor(ward.occupancyRate),
                  }}
                />
              </div>
              <p className="mt-1.5 text-[11px] text-subtle">
                {ward.totalBeds > 0
                  ? `${formatNumber(ward.availableBeds)} ${ward.availableBeds === 1 ? "bed" : "beds"} available`
                  : "No beds configured"}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex min-h-[220px] flex-col items-center justify-center px-6 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <AppIcon name="building" className="h-[18px] w-[18px]" />
          </span>
          <p className="mt-3 text-[13px] font-semibold text-ink">
            No wards configured yet
          </p>
          <p className="mt-1 max-w-[250px] text-[12px] leading-5 text-muted">
            Ward and bed capacity will appear here once configured.
          </p>
        </div>
      )}
    </DashboardPanel>
  );
}

function InpatientsCard({
  admissions,
  className,
}: {
  admissions: Admissions;
  className?: string;
}) {
  return (
    <DashboardPanel
      title="Recent inpatients"
      description={`${formatNumber(admissions.active)} currently admitted · newest first`}
      className={className}
      action={
        <Link
          href="/admissions/list"
          className="inline-flex items-center gap-1 text-[12px] font-medium text-brand-700 transition-colors hover:text-brand-800"
        >
          All admissions
          <AppIcon name="arrowRight" className="h-3.5 w-3.5" />
        </Link>
      }
      contentClassName="border-t border-line"
    >
      {admissions.inpatients.length > 0 ? (
        <ul className="divide-y divide-line">
          {admissions.inpatients.map((admission) => (
            <li key={admission.id}>
              <Link
                href={`/admissions/${admission.id}`}
                className="flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-brand-50/40 sm:px-6"
              >
                <PatientAvatar
                  name={admission.patientName}
                  src={admission.patientPhotoUrl}
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <p
                    className="truncate text-[13px] font-semibold text-ink"
                    title={admission.patientName}
                  >
                    {admission.patientName}
                  </p>
                  <p className="mt-0.5 truncate text-[11.5px] text-muted">
                    {admission.wardName ?? "Unassigned"} ·{" "}
                    {admission.bedLabel
                      ? `Bed ${admission.bedLabel}`
                      : `Room ${admission.roomNumber}`}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-subtle">
                    Admitted {formatShortDate(admission.admissionDate)}
                    {admission.doctorName
                      ? ` · ${admission.doctorName}`
                      : " · No doctor assigned"}
                  </p>
                </div>
                <Badge tone="brand" className="shrink-0 text-[9.5px]">
                  Admitted
                </Badge>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex min-h-[220px] flex-col items-center justify-center px-6 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <AppIcon name="admissions" className="h-[18px] w-[18px]" />
          </span>
          <p className="mt-3 text-[13px] font-semibold text-ink">
            No inpatients admitted
          </p>
          <p className="mt-1 max-w-[250px] text-[12px] leading-5 text-muted">
            New admissions will appear here once patients are assigned to a ward.
          </p>
        </div>
      )}
    </DashboardPanel>
  );
}

function occupancyColor(rate: number) {
  if (rate >= 85) return "#b42318";
  if (rate >= 60) return "#d97706";
  return "#0f766e";
}
