"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { AppIcon, type IconName } from "@/components/app-icon";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { dashboardRequest, type DashboardData } from "@/lib/api";
import { useAppSession } from "@/lib/app-session";
import { cn } from "@/lib/cn";
import {
  formatCompactCurrency,
  formatCurrency,
  formatLongDate,
  formatNumber,
  formatUpdatedAt,
} from "@/lib/format";
import { getGreetingWithName, getRoleLabel } from "@/lib/user";
import { AppointmentMixCard } from "@/components/dashboard/appointment-mix-card";
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { KpiCard, type KpiTone } from "@/components/dashboard/kpi-card";
import { LabQueueCard } from "@/components/dashboard/lab-queue-card";
import { PatientFlowCard } from "@/components/dashboard/patient-flow-card";
import { PharmacyAlertsCard } from "@/components/dashboard/pharmacy-alerts-card";
import { RecentPatientsCard } from "@/components/dashboard/recent-patients-card";
import { RevenueCard } from "@/components/dashboard/revenue-card";
import { TodayScheduleCard } from "@/components/dashboard/today-schedule-card";
import {
  DoctorOverview,
  FinanceOverview,
  LaboratoryOverview,
  NurseOverview,
  PharmacyOverview,
  ReceptionistOverview,
} from "@/components/dashboard/role-overviews";

const WORKSPACES: Record<string, { badge: string; tagline: string }> = {
  DOCTOR: {
    badge: "Doctor overview",
    tagline: "Today's clinic, consultations and clinical notes",
  },
  NURSE: {
    badge: "Nurse overview",
    tagline: "Inpatients, ward capacity and clinical support",
  },
  RECEPTIONIST: {
    badge: "Front desk overview",
    tagline: "Appointments, registrations and patient flow",
  },
  LAB: { badge: "Laboratory overview", tagline: "Samples, results and turnaround" },
  PHARMACIST: {
    badge: "Pharmacy overview",
    tagline: "Dispensing, inventory and stock health",
  },
  ACCOUNTANT: {
    badge: "Finance overview",
    tagline: "Revenue, invoices and collections",
  },
};

type Status = "loading" | "ready" | "error";

type Kpi = {
  key: string;
  label: string;
  value: string;
  detail: string;
  icon: IconName;
  tone: KpiTone;
};

const kpiDelays = [
  "enter-1",
  "enter-2",
  "enter-3",
  "enter-4",
  "enter-5",
] as const;

export function DashboardOverview() {
  const user = useAppSession();
  const workspace = WORKSPACES[user.role];
  const [today] = useState(() => new Date());
  const [data, setData] = useState<DashboardData | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState(false);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const dataRef = useRef<DashboardData | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, []);

  const load = useCallback(async (background = false) => {
    if (background) {
      setRefreshing(true);
    } else {
      setStatus("loading");
    }
    setRefreshError(false);

    try {
      const result = await dashboardRequest();
      dataRef.current = result;
      setData(result);
      setLastRefreshedAt(new Date().toISOString());
      setNow(Date.now());
      setStatus("ready");
    } catch {
      if (dataRef.current) {
        setRefreshError(true);
      } else {
        setStatus("error");
      }
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    dashboardRequest()
      .then((result) => {
        if (!active) return;
        dataRef.current = result;
        setData(result);
        setLastRefreshedAt(new Date().toISOString());
        setNow(Date.now());
        setStatus("ready");
      })
      .catch(() => {
        if (active) setStatus("error");
      });

    return () => {
      active = false;
    };
  }, []);

  let content: ReactNode;

  if (status === "loading") {
    content = <DashboardSkeleton />;
  } else if (status === "error" || !data) {
    content = (
      <Card
        role="alert"
        className="flex flex-col items-center rounded-2xl px-6 py-14 text-center"
      >
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-danger-soft text-danger">
          <AppIcon name="alert" className="h-5 w-5" />
        </span>
        <h2 className="mt-4 text-[17px] font-semibold tracking-[-0.02em] text-ink">
          We couldn&apos;t load the hospital overview
        </h2>
        <p className="mt-1.5 max-w-[420px] text-[13px] leading-6 text-muted">
          The analytics service did not respond. Check that the backend is
          running, then try again.
        </p>
        <Button
          variant="secondary"
          onClick={() => {
            void load();
          }}
          className="mt-5"
        >
          Try again
        </Button>
      </Card>
    );
  } else if (
    user.role === "DOCTOR" &&
    data.appointments &&
    data.laboratory &&
    data.pharmacy &&
    data.records
  ) {
    content = (
      <DoctorOverview
        appointments={data.appointments}
        laboratory={data.laboratory}
        pharmacy={data.pharmacy}
        records={data.records}
        dateLabel={formatLongDate(today)}
      />
    );
  } else if (
    user.role === "NURSE" &&
    data.admissions &&
    data.appointments &&
    data.laboratory &&
    data.pharmacy
  ) {
    content = (
      <NurseOverview
        admissions={data.admissions}
        appointments={data.appointments}
        laboratory={data.laboratory}
        pharmacy={data.pharmacy}
        dateLabel={formatLongDate(today)}
      />
    );
  } else if (
    user.role === "RECEPTIONIST" &&
    data.patients &&
    data.appointments &&
    data.admissions &&
    data.revenue
  ) {
    content = (
      <ReceptionistOverview
        patients={data.patients}
        appointments={data.appointments}
        admissions={data.admissions}
        revenue={data.revenue}
        dateLabel={formatLongDate(today)}
      />
    );
  } else if (user.role === "LAB" && data.laboratory) {
    content = <LaboratoryOverview laboratory={data.laboratory} />;
  } else if (user.role === "PHARMACIST" && data.pharmacy) {
    content = <PharmacyOverview pharmacy={data.pharmacy} />;
  } else if (user.role === "ACCOUNTANT" && data.revenue) {
    content = <FinanceOverview revenue={data.revenue} />;
  } else {
    const kpis: Kpi[] = [];

    if (data.patients) {
      kpis.push({
        key: "patients",
        label: "Total patients",
        value: formatNumber(data.patients.total),
        detail: `${formatNumber(data.patients.thisMonth)} registered this month`,
        icon: "patients",
        tone: "brand",
      });
    }

    if (data.appointments) {
      kpis.push({
        key: "appointments",
        label: "Today's appointments",
        value: formatNumber(data.appointments.today),
        detail: `${data.appointments.completedToday} completed · ${data.appointments.upcomingToday} upcoming`,
        icon: "appointments",
        tone: "teal",
      });
    }

    if (data.revenue) {
      kpis.push({
        key: "revenue",
        label: "Revenue this month",
        value: formatCompactCurrency(data.revenue.month),
        detail: `${formatCurrency(data.revenue.today)} today · ${formatCompactCurrency(data.revenue.outstanding)} outstanding`,
        icon: "billing",
        tone: "amber",
      });
    }

    if (data.laboratory) {
      kpis.push({
        key: "laboratory",
        label: "Laboratory requests",
        value: formatNumber(data.laboratory.pending),
        detail: `${data.laboratory.inProgress} in progress · ${data.laboratory.completedToday} released today`,
        icon: "lab",
        tone: "brand",
      });
    }

    if (data.pharmacy) {
      kpis.push({
        key: "pharmacy",
        label: "Pharmacy alerts",
        value: formatNumber(data.pharmacy.alertCount),
        detail: `${data.pharmacy.lowStock} low stock · ${data.pharmacy.expiringSoon} expiring soon`,
        icon: "pharmacy",
        tone: "rose",
      });
    }

    const kpiGrid =
      kpis.length >= 5
        ? "sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5"
        : kpis.length === 4
          ? "sm:grid-cols-2 xl:grid-cols-4"
          : kpis.length === 3
            ? "sm:grid-cols-2 md:grid-cols-3"
            : kpis.length === 2
              ? "sm:grid-cols-2"
              : "";

    const hasFlow = Boolean(data.patients);
    const hasAppointments = Boolean(data.appointments);
    const hasRevenue = Boolean(data.revenue);
    const lowerCount = [data.laboratory, data.pharmacy, data.patients].filter(
      Boolean,
    ).length;

    content = (
      <>
        <section
          aria-label="Hospital indicators"
          className={cn("grid gap-4", kpiGrid)}
        >
          {kpis.map(({ key, ...kpi }, index) => (
            <KpiCard
              key={key}
              {...kpi}
              className={cn("enter", kpiDelays[index])}
            />
          ))}
        </section>

        {hasFlow || hasAppointments ? (
          <div
            className={cn(
              "mt-5 grid gap-5",
              hasFlow && hasAppointments
                ? "xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]"
                : "",
            )}
          >
            {data.patients ? (
              <PatientFlowCard
                registrations={data.patients.registrations}
                visits={data.appointments?.visits}
                className="enter-2"
              />
            ) : null}
            {data.appointments ? (
              <AppointmentMixCard
                appointments={data.appointments}
                className="enter-3"
              />
            ) : null}
          </div>
        ) : null}

        {hasAppointments || hasRevenue ? (
          <div
            className={cn(
              "mt-5 grid gap-5",
              hasAppointments && hasRevenue
                ? "xl:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)]"
                : "",
            )}
          >
            {data.appointments ? (
              <TodayScheduleCard
                appointments={data.appointments}
                dateLabel={formatLongDate(today)}
                className="enter-3"
              />
            ) : null}
            {data.revenue ? (
              <RevenueCard revenue={data.revenue} className="enter-4" />
            ) : null}
          </div>
        ) : null}

        {lowerCount > 0 ? (
          <div
            className={cn(
              "mt-5 grid gap-5",
              lowerCount === 3
                ? "lg:grid-cols-2 xl:grid-cols-3"
                : lowerCount === 2
                  ? "lg:grid-cols-2"
                  : "",
            )}
          >
            {data.laboratory ? (
              <LabQueueCard laboratory={data.laboratory} className="enter-4" />
            ) : null}
            {data.pharmacy ? (
              <PharmacyAlertsCard
                pharmacy={data.pharmacy}
                className="enter-4"
              />
            ) : null}
            {data.patients ? (
              <RecentPatientsCard
                patients={data.patients}
                className="enter-5"
              />
            ) : null}
          </div>
        ) : null}
      </>
    );
  }

  return (
    <div className="relative mx-auto w-full max-w-[1400px]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-10 h-72 bg-[radial-gradient(60%_100%_at_50%_0%,rgba(43,127,186,0.07),transparent_70%)]"
      />

      <div className="relative">
        <header className="enter">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-2.5 py-1 text-[11.5px] font-medium text-brand-800 ring-1 ring-inset ring-brand-100">
                <span
                  className="live-dot h-1.5 w-1.5 rounded-full bg-emerald-500"
                  aria-hidden="true"
                />
                {workspace?.badge ?? "Hospital overview"}
              </span>
              <h1 className="mt-3.5 text-[30px] font-semibold leading-tight tracking-[-0.04em] text-ink sm:text-[34px]">
                {getGreetingWithName(today, user)}
              </h1>
              <p className="mt-2 text-[13.5px] text-muted">
                {formatLongDate(today)}
                <span className="mx-2 text-line-strong" aria-hidden="true">
                  ·
                </span>
                {workspace?.tagline ?? `${getRoleLabel(user.role)} workspace`}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <span className="hidden text-[12px] text-subtle sm:block">
                {refreshing
                  ? "Refreshing…"
                  : lastRefreshedAt
                    ? formatUpdatedAt(lastRefreshedAt, now)
                    : "Connecting to live data"}
              </span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  void load(true);
                }}
                disabled={refreshing || status === "loading"}
                className="h-9 rounded-lg px-3.5 text-[12.5px]"
              >
                <AppIcon
                  name="refresh"
                  className={cn("h-4 w-4", refreshing && "animate-spin")}
                />
                Refresh
              </Button>
            </div>
          </div>

          {refreshError ? (
            <p role="status" className="mt-3 text-[12px] text-warning">
              Couldn&apos;t refresh the overview — showing the last update.
            </p>
          ) : null}
        </header>

        <div className="mt-7">{content}</div>
      </div>
    </div>
  );
}
