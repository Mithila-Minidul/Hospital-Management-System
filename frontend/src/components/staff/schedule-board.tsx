"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AppIcon } from "@/components/app-icon";
import { DoctorAvatar } from "@/components/staff/doctor-avatar";
import { StaffPage } from "@/components/staff/staff-page";
import {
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
import { Input, inputClassName } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppSession } from "@/lib/app-session";
import {
  departmentsRequest,
  doctorsRequest,
  type DepartmentSummary,
  type DoctorSchedule,
  type DoctorSummary,
} from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { hasAnyPermission } from "@/lib/permissions";

type Status = "loading" | "ready" | "error";

type ScheduledBlock = {
  schedule: DoctorSchedule;
  doctor: DoctorSummary;
};

export function ScheduleBoard() {
  const user = useAppSession();
  const canWrite = hasAnyPermission(user.permissions, ["doctors:write"]);

  const [doctors, setDoctors] = useState<DoctorSummary[]>([]);
  const [departments, setDepartments] = useState<DepartmentSummary[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [reloadKey, setReloadKey] = useState(0);
  const [search, setSearch] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [showInactive, setShowInactive] = useState(false);

  useEffect(() => {
    let active = true;

    Promise.all([
      doctorsRequest({ pageSize: 100, withSchedules: true }),
      departmentsRequest(),
    ])
      .then(([doctorResult, departmentResult]) => {
        if (!active) return;

        setDoctors(doctorResult.items);
        setDepartments(departmentResult.items);
        setStatus("ready");
      })
      .catch(() => {
        if (active) setStatus("error");
      });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  const today = todayDayOfWeek();
  const normalizedSearch = search.trim().toLowerCase();

  const filteredDoctors = useMemo(
    () =>
      doctors.filter((doctor) => {
        if (departmentId && doctor.department.id !== departmentId) {
          return false;
        }

        if (!normalizedSearch) return true;

        return `${doctor.fullName} ${doctor.specialization} ${doctor.department.name}`
          .toLowerCase()
          .includes(normalizedSearch);
      }),
    [doctors, departmentId, normalizedSearch],
  );

  const blocks: ScheduledBlock[] = useMemo(
    () =>
      filteredDoctors.flatMap((doctor) =>
        (doctor.schedules ?? [])
          .filter((schedule) => showInactive || schedule.isActive)
          .map((schedule) => ({ schedule, doctor })),
      ),
    [filteredDoctors, showInactive],
  );

  const activeBlocks = blocks.filter((block) => block.schedule.isActive);
  const weeklyMinutes = activeBlocks.reduce(
    (total, block) => total + scheduleMinutes(block.schedule),
    0,
  );
  const scheduledDoctors = new Set(blocks.map((block) => block.doctor.id)).size;
  const todayBlocks = blocks.filter(
    (block) => block.schedule.dayOfWeek === today,
  ).length;

  const hasFilters =
    normalizedSearch.length > 0 || departmentId.length > 0 || showInactive;

  const byDay = WEEK_DAYS.map((label, index) => ({
    day: index + 1,
    label,
    blocks: blocks
      .filter((block) => block.schedule.dayOfWeek === index + 1)
      .sort(
        (left, right) =>
          left.schedule.startTime.localeCompare(right.schedule.startTime) ||
          left.doctor.fullName.localeCompare(right.doctor.fullName),
      ),
  }));

  function resetFilters() {
    setSearch("");
    setDepartmentId("");
    setShowInactive(false);
  }

  const actions = (
    <>
      <Link
        href="/staff/doctors"
        className={buttonClassName({
          variant: "secondary",
          className: "h-9 px-3.5",
        })}
      >
        <AppIcon name="doctor" className="h-4 w-4" />
        Manage doctors
      </Link>
      {canWrite ? (
        <Link
          href="/staff/doctors/new"
          className={buttonClassName({ className: "h-9 px-3.5" })}
        >
          <AppIcon name="plus" className="h-4 w-4" />
          Add doctor
        </Link>
      ) : null}
    </>
  );

  return (
    <StaffPage
      title="Clinic schedules"
      description="The weekly medical roster. Review recurring clinic blocks by day, room and department, then open a doctor to adjust availability."
      actions={actions}
    >
      {status === "loading" ? (
        <ScheduleSkeleton />
      ) : status === "error" ? (
        <Card className="p-5 sm:p-6">
          <EmptyState
            icon={<AppIcon name="alert" className="h-5 w-5" />}
            title="We couldn’t load the clinic schedules"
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
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <BoardStat
              icon="calendar"
              label="Blocks this week"
              value={formatNumber(blocks.length)}
              detail={`${activeBlocks.length} active`}
            />
            <BoardStat
              icon="doctor"
              label="Doctors scheduled"
              value={formatNumber(scheduledDoctors)}
              detail={`Across ${filteredDoctors.length} in view`}
            />
            <BoardStat
              icon="clock"
              label="Clinic hours"
              value={formatWeeklyHours(weeklyMinutes)}
              detail="Active blocks only"
            />
            <BoardStat
              icon="appointments"
              label="Today"
              value={formatNumber(todayBlocks)}
              detail={`${WEEK_DAYS[today - 1]} clinic blocks`}
            />
          </div>

          <Card className="mt-5 overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-line px-4 py-3.5 sm:px-5 lg:flex-row lg:items-center">
              <div className="relative min-w-0 flex-1">
                <AppIcon
                  name="search"
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle"
                />
                <label htmlFor="schedule-search" className="sr-only">
                  Search doctors
                </label>
                <Input
                  id="schedule-search"
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search doctor, specialisation or department"
                  className="h-9 pl-9"
                  autoComplete="off"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center">
                <div className="relative">
                  <label htmlFor="schedule-department" className="sr-only">
                    Filter by department
                  </label>
                  <select
                    id="schedule-department"
                    value={departmentId}
                    onChange={(event) => setDepartmentId(event.target.value)}
                    className={cn(
                      inputClassName,
                      "h-9 appearance-none pr-8 text-[12.5px]",
                    )}
                  >
                    <option value="">All departments</option>
                    {departments.map((department) => (
                      <option key={department.id} value={department.id}>
                        {department.name}
                      </option>
                    ))}
                  </select>
                  <AppIcon
                    name="chevronDown"
                    className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-subtle"
                  />
                </div>

                <Button
                  variant={showInactive ? "primary" : "secondary"}
                  size="sm"
                  onClick={() => setShowInactive((value) => !value)}
                  className="h-9 justify-self-start px-3"
                  aria-pressed={showInactive}
                >
                  <AppIcon name="eye" className="h-3.5 w-3.5" />
                  Inactive
                </Button>

                {hasFilters ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={resetFilters}
                    className="h-9 justify-self-start text-[12px]"
                  >
                    Reset
                  </Button>
                ) : null}
              </div>
            </div>

            {blocks.length === 0 ? (
              <div className="px-5 py-8">
                <EmptyState
                  icon={<AppIcon name="calendar" className="h-5 w-5" />}
                  title={
                    hasFilters
                      ? "No clinic blocks match these filters"
                      : "No clinic schedules yet"
                  }
                  description={
                    hasFilters
                      ? "Try another doctor or department, or reset the filters."
                      : "Add weekly clinic blocks from a doctor’s profile to publish appointment availability."
                  }
                  action={
                    hasFilters ? (
                      <Button variant="secondary" onClick={resetFilters}>
                        Reset filters
                      </Button>
                    ) : (
                      <Link
                        href="/staff/doctors"
                        className={buttonClassName({
                          variant: "secondary",
                          className: "h-9",
                        })}
                      >
                        Open doctor directory
                      </Link>
                    )
                  }
                />
              </div>
            ) : (
              <div className="grid gap-3 bg-slate-50/50 p-3 sm:p-4 md:grid-cols-2 xl:grid-cols-7">
                {byDay.map((day) => {
                  const isToday = day.day === today;

                  return (
                    <div
                      key={day.day}
                      className={cn(
                        "flex min-w-0 flex-col rounded-xl border p-2.5",
                        isToday
                          ? "border-brand-200 bg-brand-50/60"
                          : "border-line bg-surface/80",
                      )}
                    >
                      <div className="flex items-center justify-between gap-1.5 px-0.5">
                        <p
                          className={cn(
                            "text-[10px] font-semibold uppercase tracking-[0.1em]",
                            isToday ? "text-brand-800" : "text-subtle",
                          )}
                        >
                          {day.label}
                        </p>
                        <span
                          className={cn(
                            "rounded-full px-1.5 py-0.5 text-[9px] font-semibold tabular-nums",
                            isToday
                              ? "bg-brand-700 text-white"
                              : "bg-slate-100 text-slate-600",
                          )}
                        >
                          {day.blocks.length}
                        </span>
                      </div>

                      <div className="mt-2 flex flex-1 flex-col gap-2">
                        {day.blocks.length > 0 ? (
                          day.blocks.map(({ schedule, doctor }) => (
                            <Link
                              key={schedule.id}
                              href={`/staff/doctors/${doctor.id}`}
                              className={cn(
                                "group rounded-lg border bg-surface p-2.5 transition-all duration-150 hover:border-brand-200 hover:shadow-[0_10px_24px_-18px_rgba(7,31,54,0.35)]",
                                schedule.isActive
                                  ? "border-line"
                                  : "border-dashed border-line-strong bg-slate-50/80",
                              )}
                            >
                              <div className="flex items-center gap-1.5">
                                <DoctorAvatar
                                  name={doctor.fullName}
                                  src={doctor.avatarUrl}
                                  size="xs"
                                />
                                <p className="min-w-0 flex-1 truncate text-[10.5px] font-semibold text-ink transition-colors group-hover:text-brand-800">
                                  {doctor.fullName}
                                </p>
                              </div>

                              <p className="mt-1.5 text-[10px] font-medium tabular-nums text-ink">
                                {formatClinicTimeRange(
                                  schedule.startTime,
                                  schedule.endTime,
                                )}
                              </p>
                              <p className="mt-0.5 truncate text-[9.5px] text-muted">
                                {schedule.room ?? doctor.department.name}
                              </p>
                              <div className="mt-1 flex items-center justify-between gap-1">
                                <span className="truncate text-[9px] text-subtle">
                                  {schedule.slotMinutes} min slots
                                </span>
                                {!schedule.isActive ? (
                                  <Badge
                                    tone="warning"
                                    className="px-1 py-0 text-[7.5px]"
                                  >
                                    Inactive
                                  </Badge>
                                ) : null}
                              </div>
                            </Link>
                          ))
                        ) : (
                          <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-line-strong px-2 py-5 text-center">
                            <p className="text-[9.5px] leading-4 text-subtle">
                              No clinics
                            </p>
                          </div>
                        )}
                      </div>

                      {canWrite ? (
                        <Link
                          href={`/staff/doctors`}
                          className="mt-2 inline-flex items-center justify-center gap-1 rounded-md px-2 py-1 text-[9.5px] font-medium text-subtle transition-colors hover:bg-surface hover:text-brand-700"
                        >
                          <AppIcon name="plus" className="h-3 w-3" />
                          Add via doctor
                        </Link>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <p className="mt-4 text-[11px] text-subtle">
            Showing {formatNumber(blocks.length)} recurring{" "}
            {blocks.length === 1 ? "block" : "blocks"} for{" "}
            {formatNumber(scheduledDoctors)}{" "}
            {scheduledDoctors === 1 ? "doctor" : "doctors"} in view.
          </p>
        </>
      )}
    </StaffPage>
  );
}

function BoardStat({
  icon,
  label,
  value,
  detail,
}: {
  icon: "calendar" | "doctor" | "clock" | "appointments";
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <Card className="flex items-center gap-3.5 p-4">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
        <AppIcon name={icon} className="h-[18px] w-[18px]" />
      </span>
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
          {label}
        </p>
        <p className="mt-0.5 text-[20px] font-semibold leading-none tracking-[-0.03em] text-ink">
          {value}
        </p>
        <p className="mt-1 truncate text-[10.5px] text-muted">{detail}</p>
      </div>
    </Card>
  );
}

function ScheduleSkeleton() {
  return (
    <div aria-busy="true">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Card key={index} className="flex items-center gap-3.5 p-4">
            <Skeleton className="h-10 w-10 rounded-lg" />
            <div className="space-y-2">
              <Skeleton className="h-2.5 w-20" />
              <Skeleton className="h-5 w-10" />
            </div>
          </Card>
        ))}
      </div>

      <Card className="mt-5 p-4">
        <div className="flex flex-col gap-3 lg:flex-row">
          <Skeleton className="h-9 flex-1" />
          <div className="flex gap-2.5">
            <Skeleton className="h-9 w-40" />
            <Skeleton className="h-9 w-24" />
          </div>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-7">
          {Array.from({ length: 7 }).map((_, day) => (
            <div key={day} className="rounded-xl border border-line p-2.5">
              <Skeleton className="h-2.5 w-16" />
              <div className="mt-3 space-y-2">
                {Array.from({ length: 3 }).map((__, block) => (
                  <Skeleton key={block} className="h-20 w-full rounded-lg" />
                ))}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
