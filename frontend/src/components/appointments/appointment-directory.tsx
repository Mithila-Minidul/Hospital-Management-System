"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppIcon, type IconName } from "@/components/app-icon";
import { SectionPage } from "@/components/section-page";
import { Badge } from "@/components/ui/badge";
import { DoctorAvatar } from "@/components/staff/doctor-avatar";
import { PatientAvatar } from "@/components/patients/patient-avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, inputClassName } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppSession } from "@/lib/app-session";
import {
  ApiError,
  appointmentsRequest,
  appointmentSummaryRequest,
  doctorsRequest,
  type Appointment,
  type AppointmentListResult,
  type AppointmentStatus,
  type DoctorSummary,
} from "@/lib/api";
import { clearToken } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { formatTime, formatShortDate, formatNumber } from "@/lib/format";
import { hasAnyPermission } from "@/lib/permissions";
import { BookAppointmentModal } from "./book-appointment-modal";

const PAGE_SIZE = 12;

const SORT_OPTIONS = [
  { value: "dateTime:desc", label: "Newest first" },
  { value: "dateTime:asc", label: "Oldest first" },
  { value: "createdAt:desc", label: "Recently booked" },
  { value: "createdAt:asc", label: "Earliest booked" },
] as const;

type SortValue = (typeof SORT_OPTIONS)[number]["value"];
type Status = "loading" | "ready" | "error";
type ViewMode = "list" | "calendar";

const WEEKDAY_LABELS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

function localDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDateKey(key: string): Date {
  return new Date(`${key}T00:00:00`);
}

function addDaysToKey(key: string, amount: number): string {
  const date = parseDateKey(key);
  date.setDate(date.getDate() + amount);
  return localDateKey(date);
}

function startOfWeekKey(key: string): string {
  const date = parseDateKey(key || localDateKey());
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diff);
  return localDateKey(date);
}

function formatWeekdayDate(key: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(parseDateKey(key));
}

function appointmentDayKey(iso: string): string {
  return localDateKey(new Date(iso));
}

type Query = {
  search: string;
  doctorId: string;
  departmentId: string;
  patientId: string;
  status: AppointmentStatus;
  date: string;
  sort: SortValue;
  page: number;
};

const DEFAULT_QUERY: Query = {
  search: "",
  doctorId: "",
  departmentId: "",
  patientId: "",
  status: "" as AppointmentStatus,
  date: "",
  sort: "dateTime:desc",
  page: 1,
};

function statusTone(status: AppointmentStatus): "brand" | "success" | "warning" | "neutral" | "danger" {
  switch (status) {
    case "SCHEDULED":
      return "brand";
    case "COMPLETED":
      return "success";
    case "CANCELLED":
      return "neutral";
    case "NO_SHOW":
      return "warning";
    default:
      return "neutral";
  }
}

export function AppointmentDirectory({
  initialDate = "",
}: {
  initialDate?: string;
}) {
  const router = useRouter();
  const user = useAppSession();
  const canWrite = hasAnyPermission(user.permissions, ["appointments:write"]);

  const [result, setResult] = useState<AppointmentListResult | null>(null);
  const [summary, setSummary] = useState<{
    date: string;
    day: { total: number; scheduled: number; completed: number; cancelled: number; noShow: number };
    week: { start: string; end: string; days: { date: string; label: string; total: number }[] };
  } | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [updating, setUpdating] = useState(false);
  const [updateError, setUpdateError] = useState(false);
  const [query, setQuery] = useState<Query>(() => ({ ...DEFAULT_QUERY, date: initialDate }));
  const [searchInput, setSearchInput] = useState("");
  const [showBookModal, setShowBookModal] = useState(false);
  const [view, setView] = useState<ViewMode>("list");
  const [calendarWeekStart, setCalendarWeekStart] = useState(() =>
    startOfWeekKey(initialDate || localDateKey()),
  );
  const [calendarItems, setCalendarItems] = useState<Appointment[]>([]);
  const [calendarTotal, setCalendarTotal] = useState(0);
  const [calendarStatus, setCalendarStatus] = useState<Status>("loading");
  const [calendarReloadKey, setCalendarReloadKey] = useState(0);
  const [doctors, setDoctors] = useState<DoctorSummary[]>([]);

  const resultRef = useRef<AppointmentListResult | null>(null);
  const queryRef = useRef<Query>(query);
  const requestId = useRef(0);

  useEffect(() => {
    let active = true;
    doctorsRequest({ pageSize: 100 })
      .then((data) => {
        if (active) setDoctors(data.items);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (view !== "calendar") return;
    let active = true;

    appointmentsRequest({
      page: 1,
      pageSize: 100,
      from: calendarWeekStart,
      to: addDaysToKey(calendarWeekStart, 6),
      doctorId: query.doctorId || undefined,
      departmentId: query.departmentId || undefined,
      patientId: query.patientId || undefined,
      status: query.status || undefined,
      search: query.search || undefined,
      sortBy: "dateTime",
      sortOrder: "asc",
    })
      .then((data) => {
        if (!active) return;
        setCalendarItems(data.items);
        setCalendarTotal(data.meta.total);
        setCalendarStatus("ready");
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof ApiError && error.status === 401) {
          clearToken();
          router.replace("/login");
          return;
        }
        setCalendarStatus("error");
      });

    return () => {
      active = false;
    };
  }, [
    view,
    calendarWeekStart,
    query.doctorId,
    query.departmentId,
    query.patientId,
    query.status,
    query.search,
    calendarReloadKey,
    router,
  ]);

  const fetchAppointments = useCallback(async (next: Query) => {
    const id = ++requestId.current;
    const [sortBy, sortOrder] = next.sort.split(":");

    try {
      const data = await appointmentsRequest({
        page: next.page,
        pageSize: PAGE_SIZE,
        search: next.search,
        doctorId: next.doctorId || undefined,
        departmentId: next.departmentId || undefined,
        patientId: next.patientId || undefined,
        status: next.status || undefined,
        date: next.date || undefined,
        sortBy: sortBy === "createdAt" ? "createdAt" : "dateTime",
        sortOrder: sortOrder === "desc" ? "desc" : "asc",
      });

      if (id !== requestId.current) return;

      resultRef.current = data;
      setResult(data);
      setStatus("ready");
      setUpdateError(false);
    } catch {
      if (id !== requestId.current) return;

      if (resultRef.current) {
        setUpdateError(true);
      } else {
        setStatus("error");
      }
    } finally {
      if (id === requestId.current) setUpdating(false);
    }
  }, []);

  const fetchSummary = useCallback(async (date: string) => {
    try {
      const data = await appointmentSummaryRequest({ date });
      setSummary(data);
    } catch {
      setSummary(null);
    }
  }, []);

  const applyQuery = useCallback(
    (next: Query) => {
      queryRef.current = next;
      setQuery(next);

      if (resultRef.current) setUpdating(true);
      if (view === "calendar") setCalendarStatus("loading");
      setUpdateError(false);
      void fetchAppointments(next);
      void fetchSummary(next.date);
    },
    [fetchAppointments, fetchSummary, view],
  );

  useEffect(() => {
    void fetchAppointments(queryRef.current);
    void fetchSummary(queryRef.current.date);
  }, [fetchAppointments, fetchSummary]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const search = searchInput.trim();

      if (queryRef.current.search === search) return;

      applyQuery({ ...queryRef.current, search, page: 1 });
    }, 300);

    return () => window.clearTimeout(timer);
  }, [searchInput, applyQuery]);

  const hasFilters =
    query.search.length > 0 ||
    query.doctorId.length > 0 ||
    query.departmentId.length > 0 ||
    query.patientId.length > 0 ||
    query.status.length > 0 ||
    query.date.length > 0 ||
    query.sort !== DEFAULT_QUERY.sort;

  function resetFilters() {
    setSearchInput("");
    applyQuery(DEFAULT_QUERY);
  }

  function retry() {
    setStatus("loading");
    setUpdateError(false);
    void fetchAppointments(queryRef.current);
    void fetchSummary(queryRef.current.date);
  }

  const meta = result?.meta;
  const firstRecord = meta ? (meta.page - 1) * meta.pageSize + 1 : 0;
  const lastRecord = meta ? Math.min(meta.page * meta.pageSize, meta.total) : 0;

  const actions = (
    <>
      <div
        role="group"
        aria-label="Appointment view"
        className="inline-flex rounded-lg border border-line bg-surface p-0.5"
      >
        <button
          type="button"
          aria-pressed={view === "list"}
          onClick={() => setView("list")}
          className={cn(
            "inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-[12px] font-medium transition-colors",
            view === "list"
              ? "bg-brand-50 text-brand-800"
              : "text-muted hover:text-ink",
          )}
        >
          <AppIcon name="records" className="h-3.5 w-3.5" />
          List
        </button>
        <button
          type="button"
          aria-pressed={view === "calendar"}
          onClick={() => {
            if (queryRef.current.date) {
              setCalendarWeekStart(startOfWeekKey(queryRef.current.date));
            }
            setCalendarStatus("loading");
            setView("calendar");
          }}
          className={cn(
            "inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-[12px] font-medium transition-colors",
            view === "calendar"
              ? "bg-brand-50 text-brand-800"
              : "text-muted hover:text-ink",
          )}
        >
          <AppIcon name="calendar" className="h-3.5 w-3.5" />
          Calendar
        </button>
      </div>
      {meta ? (
        <Badge tone="neutral" className="h-9 px-3 text-[10px]">
          {formatNumber(meta.total)} {meta.total === 1 ? "appointment" : "appointments"}
        </Badge>
      ) : null}
      {canWrite ? (
        <Button onClick={() => setShowBookModal(true)} className="h-9 px-3.5">
          <AppIcon name="plus" className="h-4 w-4" />
          Book appointment
        </Button>
      ) : (
        <Badge tone="neutral" className="h-8 px-3 text-[9px]">
          Read-only access
        </Badge>
      )}
    </>
  );

  let content: ReactNode;

  if (status === "loading") {
    content = <AppointmentDirectorySkeleton />;
  } else if (status === "error" || !result) {
    content = (
      <Card className="p-5 sm:p-6">
        <EmptyState
          icon={<AppIcon name="alert" className="h-5 w-5" />}
          title="We couldn&apos;t load the appointment list"
          description="The appointment service did not respond. Check that the backend is running, then try again."
          action={
            <Button variant="secondary" onClick={retry}>
              Try again
            </Button>
          }
        />
      </Card>
    );
  } else if (result.items.length === 0 && view === "list") {
    content = (
      <Card className="p-5 sm:p-6">
        <EmptyState
          icon={<AppIcon name="appointments" className="h-5 w-5" />}
          title={
            hasFilters
              ? "No appointments match these filters"
              : "No appointments booked yet"
          }
          description={
            hasFilters
              ? "Try a different search, filters, or reset the filters."
              : "Book the first appointment to start building the clinic schedule."
          }
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={resetFilters}>
                Reset filters
              </Button>
            ) : canWrite ? (
              <Button onClick={() => setShowBookModal(true)} className="h-9">
                <AppIcon name="plus" className="h-4 w-4" />
                Book appointment
              </Button>
            ) : null
          }
        />
      </Card>
    );
  } else {
    const summaryStats = summary ? (
      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon="appointments"
          label={query.date ? formatShortDate(`${query.date}T12:00:00`) : "Today"}
          value={formatNumber(summary.day.total)}
          detail={`${summary.day.scheduled} scheduled`}
        />
        <StatCard
          icon="check"
          label="Completed"
          value={formatNumber(summary.day.completed)}
          detail={summary.day.completed === 1 ? "visit" : "visits"}
        />
        <StatCard
          icon="close"
          label="Cancelled"
          value={formatNumber(summary.day.cancelled)}
          detail={summary.day.cancelled === 1 ? "visit" : "visits"}
        />
        <StatCard
          icon="alert"
          label="No-show"
          value={formatNumber(summary.day.noShow)}
          detail={summary.day.noShow === 1 ? "visit" : "visits"}
        />
      </div>
    ) : null;

    content = (
      <>
        {summaryStats}
        <Card className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-line px-4 py-3.5 sm:px-5 lg:flex-row lg:items-center">
            <div className="relative min-w-0 flex-1">
              <AppIcon
                name="search"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle"
              />
              <label htmlFor="appointment-search" className="sr-only">
                Search appointments
              </label>
              <Input
                id="appointment-search"
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search by patient, doctor or reason"
                className="h-9 pl-9"
                autoComplete="off"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center">
              <div className="relative sm:min-w-[170px]">
                <label htmlFor="appointment-doctor" className="sr-only">
                  Filter by doctor
                </label>
                <select
                  id="appointment-doctor"
                  value={query.doctorId}
                  onChange={(event) =>
                    applyQuery({
                      ...queryRef.current,
                      doctorId: event.target.value,
                      page: 1,
                    })
                  }
                  className={cn(
                    inputClassName,
                    "h-9 appearance-none pr-8 text-[12.5px]",
                  )}
                >
                  <option value="">All doctors</option>
                  {doctors.map((doctor) => (
                    <option key={doctor.id} value={doctor.id}>
                      {doctor.fullName}
                    </option>
                  ))}
                </select>
                <AppIcon
                  name="chevronDown"
                  className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-subtle"
                />
              </div>

              <div className="relative">
                <label htmlFor="appointment-date" className="sr-only">
                  Filter by date
                </label>
                <Input
                  id="appointment-date"
                  type="date"
                  value={query.date}
                  onChange={(event) =>
                    applyQuery({ ...queryRef.current, date: event.target.value, page: 1 })
                  }
                  className={cn(inputClassName, "h-9 text-[12.5px]")}
                />
              </div>

              <div className="relative">
                <label htmlFor="appointment-status" className="sr-only">
                  Filter by status
                </label>
                <select
                  id="appointment-status"
                  value={query.status}
                  onChange={(event) =>
                    applyQuery({
                      ...queryRef.current,
                      status: event.target.value as AppointmentStatus,
                      page: 1,
                    })
                  }
                  className={cn(
                    inputClassName,
                    "h-9 appearance-none pr-8 text-[12.5px]",
                  )}
                >
                  <option value="">All statuses</option>
                  <option value="SCHEDULED">Scheduled</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="CANCELLED">Cancelled</option>
                  <option value="NO_SHOW">No-show</option>
                </select>
                <AppIcon
                  name="chevronDown"
                  className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-subtle"
                />
              </div>

              <div className="relative">
                <label htmlFor="appointment-sort" className="sr-only">
                  Sort appointments
                </label>
                <select
                  id="appointment-sort"
                  value={query.sort}
                  onChange={(event) =>
                    applyQuery({
                      ...queryRef.current,
                      sort: event.target.value as SortValue,
                      page: 1,
                    })
                  }
                  className={cn(
                    inputClassName,
                    "h-9 appearance-none pr-8 text-[12.5px]",
                  )}
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <AppIcon
                  name="chevronDown"
                  className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-subtle"
                />
              </div>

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

              <Button
                variant="secondary"
                size="sm"
                aria-label="Refresh appointments"
                onClick={() => applyQuery(queryRef.current)}
                disabled={updating}
                className="h-9 justify-self-start px-2.5"
              >
                <AppIcon
                  name="refresh"
                  className={cn("h-3.5 w-3.5", updating && "animate-spin")}
                />
                <span className="sm:sr-only">Refresh</span>
              </Button>
            </div>
          </div>

          {updateError ? (
            <p
              role="status"
              className="border-b border-line bg-warning-soft px-4 py-2 text-[12px] text-warning sm:px-5"
            >
              Could not refresh the list — showing the last results.
            </p>
          ) : null}

          <div
            aria-busy={updating}
            className={cn(
              "transition-opacity duration-200",
              updating && "opacity-55",
            )}
          >
            {view === "list" ? (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[960px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-line bg-slate-50/70">
                    {[
                      "Time",
                      "Patient",
                      "Doctor",
                      "Department",
                      "Duration",
                      "Status",
                    ].map((heading) => (
                      <th
                        key={heading}
                        scope="col"
                        className="px-4 py-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-subtle first:pl-6 last:pr-6"
                      >
                        {heading}
                      </th>
                    ))}
                    <th scope="col" className="w-12 px-4 py-3">
                      <span className="sr-only">Open</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {result.items.map((appointment) => (
                    <tr
                      key={appointment.id}
                      className="group transition-colors hover:bg-brand-50/40"
                    >
                      <td className="px-4 py-3.5 pl-6">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center justify-center rounded-md bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-700">
                            {formatTime(appointment.dateTime)}
                          </span>
                          <span className="text-[12px] text-muted">
                            {formatShortDate(appointment.dateTime)}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <PatientAvatar
                            name={appointment.patient.fullName}
                            src={appointment.patient.photoUrl}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <Link
                              href={`/patients/${appointment.patient.id}`}
                              className="block truncate text-[13px] font-semibold text-ink transition-colors group-hover:text-brand-800 focus-visible:rounded-sm"
                            >
                              {appointment.patient.fullName}
                            </Link>
                            <p className="mt-0.5 truncate text-[10.5px] text-subtle">
                              {appointment.patient.age} yrs · {appointment.patient.gender}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <DoctorAvatar
                            name={appointment.doctor.fullName}
                            src={appointment.doctor.avatarUrl}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="text-[12.5px] font-medium text-ink">
                              {appointment.doctor.fullName}
                            </p>
                            <p className="mt-0.5 truncate text-[10.5px] text-muted">
                              {appointment.doctor.specialization}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center gap-1.5 text-[12.5px] text-muted">
                          <span
                            className="h-1.5 w-1.5 rounded-full bg-brand-400"
                            aria-hidden="true"
                          />
                          {appointment.doctor.department.name}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="text-[12px] text-muted">
                          {appointment.durationMinutes} min
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge
                          tone={statusTone(appointment.status)}
                          className="text-[9.5px]"
                        >
                          {appointment.statusLabel}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 pr-6 text-right">
                        <Link
                          href={`/appointments/${appointment.id}`}
                          aria-label={`Open ${appointment.patient.fullName}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-subtle transition-colors hover:bg-surface hover:text-brand-700"
                        >
                          <AppIcon name="chevronRight" className="h-4 w-4" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-line md:hidden">
              {result.items.map((appointment) => (
                <li key={appointment.id}>
                  <Link
                    href={`/appointments/${appointment.id}`}
                    className="block px-4 py-4 transition-colors hover:bg-brand-50/40"
                  >
                    <div className="flex items-center gap-3">
                      <PatientAvatar
                        name={appointment.patient.fullName}
                        src={appointment.patient.photoUrl}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] font-semibold tabular-nums text-brand-700">
                          {formatTime(appointment.dateTime)}
                        </p>
                        <p className="truncate text-[13.5px] font-semibold text-ink">
                          {appointment.patient.fullName}
                        </p>
                        <div className="mt-0.5 flex items-center gap-1.5">
                          <DoctorAvatar
                            name={appointment.doctor.fullName}
                            src={appointment.doctor.avatarUrl}
                            size="xs"
                            className="h-4 w-4 text-[7px]"
                          />
                          <p className="truncate text-[11.5px] text-muted">
                            {appointment.doctor.fullName} · {appointment.doctor.department.name}
                          </p>
                        </div>
                      </div>
                      <Badge
                        tone={statusTone(appointment.status)}
                        className="shrink-0 text-[9px]"
                      >
                        {appointment.statusLabel}
                      </Badge>
                    </div>

                    <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 pl-[48px] text-[11.5px]">
                      <div className="min-w-0">
                        <dt className="text-subtle">Date</dt>
                        <dd className="mt-0.5 truncate text-muted">
                          {formatShortDate(appointment.dateTime)}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-subtle">Duration</dt>
                        <dd className="mt-0.5 truncate text-muted">
                          {appointment.durationMinutes} min
                        </dd>
                      </div>
                    </dl>
                  </Link>
                </li>
              ))}
            </ul>
              </>
            ) : (
              <CalendarBoard
                weekStart={calendarWeekStart}
                items={calendarItems}
                total={calendarTotal}
                status={calendarStatus}
                onPrevious={() => {
                  setCalendarStatus("loading");
                  setCalendarWeekStart((current) => addDaysToKey(current, -7));
                }}
                onNext={() => {
                  setCalendarStatus("loading");
                  setCalendarWeekStart((current) => addDaysToKey(current, 7));
                }}
                onToday={() => {
                  setCalendarStatus("loading");
                  setCalendarWeekStart(startOfWeekKey(localDateKey()));
                }}
                onRetry={() => {
                  setCalendarStatus("loading");
                  setCalendarReloadKey((key) => key + 1);
                }}
              />
            )}
          </div>

          {meta && result.items.length > 0 && view === "list" ? (
            <div className="flex flex-col gap-3 border-t border-line px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <p className="text-[11.5px] text-subtle" aria-live="polite">
                Showing{" "}
                <span className="font-medium text-ink">
                  {formatNumber(firstRecord)}–{formatNumber(lastRecord)}
                </span>{" "}
                of {formatNumber(meta.total)}
              </p>

              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    applyQuery({
                      ...queryRef.current,
                      page: Math.max(1, query.page - 1),
                    })
                  }
                  disabled={meta.page <= 1 || updating}
                  className="h-8"
                >
                  <AppIcon name="arrowLeft" className="h-3.5 w-3.5" />
                  Previous
                </Button>
                <span className="px-1 text-[11.5px] text-muted">
                  Page {meta.page} of {Math.max(1, meta.totalPages)}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    applyQuery({ ...queryRef.current, page: query.page + 1 })
                  }
                  disabled={meta.page >= meta.totalPages || updating}
                  className="h-8"
                >
                  Next
                  <AppIcon name="arrowRight" className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ) : null}
        </Card>
      </>
    );
  }

  return (
    <SectionPage
      title="Appointments"
      description="The hospital appointment book. Schedule, reschedule and track visits across all clinics, with live availability from doctor schedules."
      actions={actions}
    >
      {content}

      {showBookModal && (
        <BookAppointmentModal
          open={showBookModal}
          onClose={() => setShowBookModal(false)}
          onSuccess={() => {
            setShowBookModal(false);
            applyQuery(queryRef.current);
            fetchSummary(queryRef.current.date);
            setCalendarReloadKey((key) => key + 1);
          }}
        />
      )}

      <p className="mt-4 text-[11px] text-subtle">
        Appointment changes are recorded in the audit trail. Cancelled and no-show
        visits remain in the schedule for reporting.
      </p>
    </SectionPage>
  );
}

function CalendarBoard({
  weekStart,
  items,
  total,
  status,
  onPrevious,
  onNext,
  onToday,
  onRetry,
}: {
  weekStart: string;
  items: Appointment[];
  total: number;
  status: Status;
  onPrevious: () => void;
  onNext: () => void;
  onToday: () => void;
  onRetry: () => void;
}) {
  const days = Array.from({ length: 7 }, (_, index) =>
    addDaysToKey(weekStart, index),
  );
  const byDay = new Map<string, Appointment[]>();
  for (const day of days) byDay.set(day, []);
  for (const appointment of items) {
    const key = appointmentDayKey(appointment.dateTime);
    const bucket = byDay.get(key);
    if (bucket) bucket.push(appointment);
  }
  const todayKey = localDateKey();

  return (
    <div className="p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={onPrevious}
            aria-label="Previous week"
            className="h-8 w-8 px-0"
          >
            <AppIcon name="chevronLeft" className="h-4 w-4" />
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={onToday}
            className="h-8"
          >
            Today
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={onNext}
            aria-label="Next week"
            className="h-8 w-8 px-0"
          >
            <AppIcon name="chevronRight" className="h-4 w-4" />
          </Button>
        </div>
        <div className="text-right">
          <p className="text-[13px] font-semibold text-ink">
            {formatWeekdayDate(weekStart)} –{" "}
            {formatWeekdayDate(addDaysToKey(weekStart, 6))}
          </p>
          <p className="mt-0.5 text-[10.5px] text-subtle">
            {total > items.length
              ? `Showing first ${items.length} of ${total} appointments`
              : `${total} ${total === 1 ? "appointment" : "appointments"} this week`}
          </p>
        </div>
      </div>

      {status === "loading" ? (
        <div
          className="mt-4 grid grid-cols-7 gap-2"
          aria-busy="true"
          aria-label="Loading calendar"
        >
          {days.map((day) => (
            <div
              key={day}
              className="flex min-h-[220px] flex-col gap-2 rounded-lg border border-line bg-slate-50/40 p-2.5"
            >
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ))}
        </div>
      ) : status === "error" ? (
        <div className="mt-4 rounded-lg border border-line bg-slate-50/40 px-5 py-8 text-center">
          <p className="text-[12.5px] text-muted">
            The calendar could not be loaded for this week.
          </p>
          <Button
            variant="secondary"
            size="sm"
            onClick={onRetry}
            className="mt-3 h-8"
          >
            Try again
          </Button>
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto pb-1">
          <div className="grid min-w-[980px] grid-cols-7 gap-2">
            {days.map((day, index) => {
              const dayItems = byDay.get(day) ?? [];
              const isToday = day === todayKey;

              return (
                <div
                  key={day}
                  className={cn(
                    "flex min-h-[260px] flex-col rounded-lg border",
                    isToday
                      ? "border-brand-300 bg-brand-50/30"
                      : "border-line bg-slate-50/40",
                  )}
                >
                  <div
                    className={cn(
                      "border-b px-2.5 py-2",
                      isToday ? "border-brand-200" : "border-line",
                    )}
                  >
                    <p className="text-[9.5px] font-semibold uppercase tracking-[0.08em] text-subtle">
                      {WEEKDAY_LABELS[index]}
                    </p>
                    <p
                      className={cn(
                        "mt-0.5 text-[12px] font-semibold",
                        isToday ? "text-brand-800" : "text-ink",
                      )}
                    >
                      {formatWeekdayDate(day)}
                    </p>
                  </div>
                  <div className="flex flex-1 flex-col gap-1.5 p-2">
                    {dayItems.length === 0 ? (
                      <p className="px-1 py-2 text-[10.5px] text-subtle">
                        No appointments
                      </p>
                    ) : (
                      dayItems.map((appointment) => (
                        <Link
                          key={appointment.id}
                          href={`/appointments/${appointment.id}`}
                          className="block rounded-md border border-line bg-surface px-2 py-1.5 shadow-sm transition-colors hover:border-brand-200 hover:bg-brand-50/40"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10.5px] font-semibold tabular-nums text-brand-700">
                              {formatTime(appointment.dateTime)}
                            </span>
                            <span className="text-[9px] text-subtle">
                              {appointment.durationMinutes} min
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <PatientAvatar
                              name={appointment.patient.fullName}
                              src={appointment.patient.photoUrl}
                              size="xs"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-[11.5px] font-semibold text-ink">
                                {appointment.patient.fullName}
                              </p>
                              <div className="flex items-center gap-1">
                                <DoctorAvatar
                                  name={appointment.doctor.fullName}
                                  src={appointment.doctor.avatarUrl}
                                  size="xs"
                                  className="h-3.5 w-3.5 text-[6px]"
                                />
                                <p className="truncate text-[10px] text-muted">
                                  {appointment.doctor.fullName}
                                </p>
                              </div>
                            </div>
                          </div>
                          <Badge
                            tone={statusTone(appointment.status)}
                            className="mt-1 px-1.5 py-0 text-[8px]"
                          >
                            {appointment.statusLabel}
                          </Badge>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  detail,
}: {
  icon: IconName;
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

function AppointmentDirectorySkeleton() {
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

      <Card className="mt-5 overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line px-4 py-3.5 sm:px-5 lg:flex-row">
          <Skeleton className="h-9 flex-1" />
          <div className="flex gap-2.5">
            <Skeleton className="h-9 w-40" />
            <Skeleton className="h-9 w-24" />
            <Skeleton className="h-9 w-24" />
            <Skeleton className="h-9 w-24" />
          </div>
        </div>

        <div className="divide-y divide-line">
          {Array.from({ length: 7 }).map((_, index) => (
            <div
              key={index}
              className="flex items-center gap-4 px-4 py-4 sm:px-6"
            >
              <Skeleton className="h-8 w-24" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3.5 w-48 max-w-[55%]" />
                <Skeleton className="h-3 w-32 max-w-[38%]" />
              </div>
              <Skeleton className="hidden h-3.5 w-40 lg:block" />
              <Skeleton className="h-5 w-16 rounded-full" />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

