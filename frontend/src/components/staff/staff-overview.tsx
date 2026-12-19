"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AppIcon } from "@/components/app-icon";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { DoctorAvatar } from "@/components/staff/doctor-avatar";
import { StaffPage } from "@/components/staff/staff-page";
import {
  formatClinicDuration,
  formatClinicTimeRange,
  formatWeeklyHours,
  scheduleMinutes,
  todayDayOfWeek,
  WEEK_DAYS,
} from "@/components/staff/staff-utils";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClassName } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppSession } from "@/lib/app-session";
import {
  departmentsRequest,
  doctorsRequest,
  type DepartmentSummary,
  type DoctorSummary,
} from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatLongDate, formatNumber } from "@/lib/format";
import { hasAnyPermission } from "@/lib/permissions";

type Status = "loading" | "ready" | "error";

type StaffData = {
  departments: DepartmentSummary[];
  doctors: DoctorSummary[];
};

export function StaffOverview() {
  const user = useAppSession();
  const canWrite = hasAnyPermission(user.permissions, ["doctors:write"]);

  const [data, setData] = useState<StaffData | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    Promise.all([
      departmentsRequest(),
      doctorsRequest({ pageSize: 100, withSchedules: true }),
    ])
      .then(([departments, doctors]) => {
        if (!active) return;

        setData({ departments: departments.items, doctors: doctors.items });
        setStatus("ready");
      })
      .catch(() => {
        if (active) setStatus("error");
      });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  const actions = (
    <>
      {canWrite ? (
        <Link
          href="/staff/doctors/new"
          className={buttonClassName({ className: "h-9 px-3.5" })}
        >
          <AppIcon name="plus" className="h-4 w-4" />
          Add doctor
        </Link>
      ) : null}
      <Link
        href="/staff/departments"
        className={buttonClassName({
          variant: "secondary",
          className: "h-9 px-3.5",
        })}
      >
        <AppIcon name="building" className="h-4 w-4" />
        Departments
      </Link>
    </>
  );

  return (
    <StaffPage
      title="Staff & doctors"
      description="Maintain the medical team and department assignments, review clinic coverage, and manage employee registration, attendance and leave records."
      actions={actions}
    >
      {status === "loading" ? (
        <StaffOverviewSkeleton />
      ) : status === "error" || !data ? (
        <Card className="p-5 sm:p-6">
          <EmptyState
            icon={<AppIcon name="alert" className="h-5 w-5" />}
            title="We couldn’t load the staff workspace"
            description="The staff service did not respond. Check that the backend is running, then try again."
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setStatus("loading");
                  setReloadKey((key) => key + 1);
                }}
              >
                Try again
              </Button>
            }
          />
        </Card>
      ) : (
        <StaffOverviewContent data={data} canWrite={canWrite} />
      )}
    </StaffPage>
  );
}

function StaffOverviewContent({
  data,
  canWrite,
}: {
  data: StaffData;
  canWrite: boolean;
}) {
  const today = todayDayOfWeek();
  const activeDoctors = data.doctors.filter(
    (doctor) => doctor.status === "ACTIVE",
  );
  const suspendedDoctors = data.doctors.length - activeDoctors.length;

  const todaysClinics = activeDoctors
    .flatMap((doctor) =>
      (doctor.schedules ?? [])
        .filter((schedule) => schedule.isActive && schedule.dayOfWeek === today)
        .map((schedule) => ({ doctor, schedule })),
    )
    .sort(
      (left, right) =>
        left.schedule.startTime.localeCompare(right.schedule.startTime) ||
        left.doctor.fullName.localeCompare(right.doctor.fullName),
    );

  const doctorsToday = new Set(todaysClinics.map((entry) => entry.doctor.id))
    .size;

  const allActiveSchedules = activeDoctors.flatMap((doctor) =>
    (doctor.schedules ?? []).filter((schedule) => schedule.isActive),
  );

  const weeklyMinutes = allActiveSchedules.reduce(
    (total, schedule) => total + scheduleMinutes(schedule),
    0,
  );

  const coverage = WEEK_DAYS.map((label, index) => ({
    day: index + 1,
    label,
    count: allActiveSchedules.filter(
      (schedule) => schedule.dayOfWeek === index + 1,
    ).length,
  }));

  const maxCoverage = Math.max(1, ...coverage.map((day) => day.count));
  const busiestDay = coverage.reduce(
    (best, day) => (day.count > best.count ? day : best),
    coverage[0],
  );

  const assignedDoctors = data.departments.reduce(
    (total, department) => total + department.doctorCount,
    0,
  );

  return (
    <>
      <section
        aria-label="Staff summary"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <KpiCard
          label="Doctors on staff"
          value={formatNumber(data.doctors.length)}
          detail={`${activeDoctors.length} active · ${suspendedDoctors} suspended`}
          icon="doctor"
          tone="brand"
        />
        <KpiCard
          label="Clinics today"
          value={formatNumber(todaysClinics.length)}
          detail={`${doctorsToday} ${doctorsToday === 1 ? "doctor" : "doctors"} holding clinic`}
          icon="calendar"
          tone="teal"
        />
        <KpiCard
          label="Departments"
          value={formatNumber(data.departments.length)}
          detail={`${assignedDoctors} doctors assigned across departments`}
          icon="building"
          tone="amber"
        />
        <KpiCard
          label="Weekly clinic blocks"
          value={formatNumber(allActiveSchedules.length)}
          detail={`${formatWeeklyHours(weeklyMinutes)} of scheduled clinic time`}
          icon="clock"
          tone="rose"
        />
      </section>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <Card className="overflow-hidden">
            <header className="flex flex-col gap-2 border-b border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-[15px] font-semibold text-ink">
                  Today’s clinics
                </h2>
                <p className="mt-0.5 text-[11.5px] text-subtle">
                  {formatLongDate(new Date())} · {WEEK_DAYS[today - 1]}
                </p>
              </div>
              <Link
                href="/staff/schedules"
                className="inline-flex items-center gap-1 text-[12px] font-medium text-brand-700 transition-colors hover:text-brand-800"
              >
                Weekly board
                <AppIcon name="arrowRight" className="h-3.5 w-3.5" />
              </Link>
            </header>

            {todaysClinics.length > 0 ? (
              <ul className="divide-y divide-line">
                {todaysClinics.map(({ doctor, schedule }) => (
                  <li key={schedule.id}>
                    <Link
                      href={`/staff/doctors/${doctor.id}`}
                      className="group flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-brand-50/40 sm:gap-4"
                    >
                      <span className="w-[112px] shrink-0 text-[11.5px] font-semibold tabular-nums text-ink">
                        {formatClinicTimeRange(
                          schedule.startTime,
                          schedule.endTime,
                        )}
                      </span>
                      <span className="hidden shrink-0 sm:block">
                        <DoctorAvatar
                          name={doctor.fullName}
                          src={doctor.avatarUrl}
                          size="sm"
                        />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold text-ink transition-colors group-hover:text-brand-800">
                          {doctor.fullName}
                        </p>
                        <p className="mt-0.5 truncate text-[11.5px] text-muted">
                          {doctor.specialization} · {doctor.department.name}
                        </p>
                      </div>
                      <div className="hidden shrink-0 text-right sm:block">
                        <p className="text-[11.5px] font-medium text-muted">
                          {schedule.room ?? "Room TBC"}
                        </p>
                        <p className="mt-0.5 text-[10.5px] text-subtle">
                          {schedule.slotMinutes} min slots
                        </p>
                      </div>
                      <AppIcon
                        name="chevronRight"
                        className="h-4 w-4 shrink-0 text-subtle transition-transform duration-150 group-hover:translate-x-0.5"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="px-5 py-8">
                <EmptyState
                  icon={<AppIcon name="calendar" className="h-5 w-5" />}
                  title="No clinics scheduled today"
                  description="Weekly clinic blocks will appear here on the day they run. Review the weekly board to see the rest of the roster."
                  action={
                    <Link
                      href="/staff/schedules"
                      className={buttonClassName({
                        variant: "secondary",
                        size: "sm",
                        className: "h-9",
                      })}
                    >
                      Open weekly board
                    </Link>
                  }
                />
              </div>
            )}
          </Card>

          <Card className="p-5">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="text-[15px] font-semibold text-ink">
                  Weekly clinic coverage
                </h2>
                <p className="mt-0.5 text-[11.5px] text-subtle">
                  Active recurring blocks across all doctors
                </p>
              </div>
              <Badge tone="neutral" className="mt-2 h-6 self-start">
                {formatWeeklyHours(weeklyMinutes)} total
              </Badge>
            </div>

            <div className="mt-6 flex items-end gap-1.5 sm:gap-2.5">
              {coverage.map((day) => {
                const isToday = day.day === today;
                const height =
                  day.count === 0
                    ? 4
                    : Math.max(14, Math.round((day.count / maxCoverage) * 100));

                return (
                  <div key={day.day} className="flex min-w-0 flex-1 flex-col">
                    <div
                      className={cn(
                        "flex h-28 w-full items-end rounded-md border p-1",
                        isToday
                          ? "border-brand-200 bg-brand-50/70"
                          : "border-line bg-slate-50/70",
                      )}
                    >
                      <div
                        className={cn(
                          "w-full rounded-sm transition-[height] duration-500",
                          day.count === 0
                            ? "bg-slate-200"
                            : isToday
                              ? "bg-brand-700"
                              : "bg-brand-500/80",
                        )}
                        style={{ height: `${height}%` }}
                      />
                    </div>
                    <p
                      className={cn(
                        "mt-2 truncate text-center text-[10.5px] font-medium",
                        isToday ? "text-brand-800" : "text-muted",
                      )}
                    >
                      {day.label.slice(0, 3)}
                    </p>
                    <p className="mt-0.5 text-center text-[10px] tabular-nums text-subtle">
                      {day.count}
                    </p>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="overflow-hidden">
            <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
              <div>
                <h2 className="text-[15px] font-semibold text-ink">
                  Departments
                </h2>
                <p className="mt-0.5 text-[11.5px] text-subtle">
                  Clinical units and assigned doctors
                </p>
              </div>
              <Link
                href="/staff/departments"
                className="text-[11.5px] font-medium text-brand-700 transition-colors hover:text-brand-800"
              >
                Manage
              </Link>
            </header>

            {data.departments.length > 0 ? (
              <ul className="divide-y divide-line">
                {data.departments.slice(0, 7).map((department) => (
                  <li key={department.id}>
                    <Link
                      href={`/staff/doctors?departmentId=${department.id}`}
                      className="group flex items-center gap-3 px-5 py-3 transition-colors hover:bg-brand-50/40"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 transition-colors group-hover:bg-brand-50 group-hover:text-brand-700">
                        <AppIcon name="building" className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12.5px] font-semibold text-ink">
                          {department.name}
                        </p>
                        <p className="mt-0.5 truncate text-[10.5px] text-subtle">
                          {department.location ?? "Location not set"}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-slate-600">
                        {department.doctorCount}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="px-5 py-6 text-center">
                <p className="text-[12.5px] font-medium text-ink">
                  No departments yet
                </p>
                <p className="mt-1 text-[11.5px] text-muted">
                  Create a department before adding doctors.
                </p>
              </div>
            )}
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                <AppIcon name="calendar" className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[12.5px] font-semibold text-ink">
                  This week at a glance
                </p>
                <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                  Recurring schedule
                </p>
              </div>
            </div>

            <dl className="mt-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[11.5px] text-muted">Busiest day</dt>
                <dd className="text-[11.5px] font-semibold text-ink">
                  {busiestDay.count > 0
                    ? `${busiestDay.label} · ${busiestDay.count} blocks`
                    : "No blocks yet"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[11.5px] text-muted">Clinic hours</dt>
                <dd className="text-[11.5px] font-semibold text-ink">
                  {formatWeeklyHours(weeklyMinutes)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[11.5px] text-muted">Average block</dt>
                <dd className="text-[11.5px] font-semibold text-ink">
                  {allActiveSchedules.length > 0
                    ? formatClinicDuration(
                        Math.round(weeklyMinutes / allActiveSchedules.length),
                      )
                    : "—"}
                </dd>
              </div>
            </dl>

            {canWrite ? (
              <Link
                href="/staff/doctors"
                className="mt-4 inline-flex items-center gap-1 text-[11.5px] font-medium text-brand-700 transition-colors hover:text-brand-800"
              >
                Manage doctor schedules
                <AppIcon name="arrowRight" className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <p className="mt-4 text-[11px] leading-5 text-subtle">
                Schedules are maintained by hospital administration.
              </p>
            )}
          </Card>
        </div>
      </div>

      <p className="mt-4 text-[11px] text-subtle">
        Weekly schedules repeat until changed. Register employees, record
        attendance and review leave requests from the Staff tabs above; staff
        can also clock in and request leave from their profile page.
      </p>
    </>
  );
}

function StaffOverviewSkeleton() {
  return (
    <div aria-busy="true">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Card key={index} className="p-5">
            <div className="flex items-start justify-between">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-9 w-9 rounded-xl" />
            </div>
            <Skeleton className="mt-5 h-8 w-16" />
            <Skeleton className="mt-3 h-3 w-40 max-w-full" />
          </Card>
        ))}
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card className="overflow-hidden">
          <div className="border-b border-line px-5 py-4">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="mt-2 h-3 w-52" />
          </div>
          <div className="divide-y divide-line">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="flex items-center gap-4 px-5 py-4">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-9 w-9 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-44 max-w-[60%]" />
                  <Skeleton className="h-3 w-56 max-w-[70%]" />
                </div>
              </div>
            ))}
          </div>
        </Card>

        <div className="space-y-5">
          <Card className="p-5">
            <Skeleton className="h-4 w-32" />
            <div className="mt-5 space-y-3">
              {Array.from({ length: 5 }).map((_, index) => (
                <Skeleton key={index} className="h-9 w-full" />
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
