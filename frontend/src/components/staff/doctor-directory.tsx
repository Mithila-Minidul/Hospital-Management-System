"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { AppIcon } from "@/components/app-icon";
import { DoctorAvatar } from "@/components/staff/doctor-avatar";
import { StaffPage } from "@/components/staff/staff-page";
import {
  doctorStatusLabel,
  doctorStatusTone,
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
  type DoctorListResult,
} from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { hasAnyPermission } from "@/lib/permissions";

const PAGE_SIZE = 12;

const SORT_OPTIONS = [
  { value: "name:asc", label: "Name A–Z" },
  { value: "name:desc", label: "Name Z–A" },
  { value: "createdAt:desc", label: "Newest first" },
  { value: "createdAt:asc", label: "Oldest first" },
] as const;

type SortValue = (typeof SORT_OPTIONS)[number]["value"];
type Status = "loading" | "ready" | "error";

type Query = {
  search: string;
  departmentId: string;
  status: string;
  sort: SortValue;
  page: number;
};

const DEFAULT_QUERY: Query = {
  search: "",
  departmentId: "",
  status: "",
  sort: "name:asc",
  page: 1,
};

function readInitialQuery(departmentId: string): Query {
  return { ...DEFAULT_QUERY, departmentId };
}

export function DoctorDirectory({
  initialDepartmentId = "",
}: {
  initialDepartmentId?: string;
}) {
  const user = useAppSession();
  const canWrite = hasAnyPermission(user.permissions, ["doctors:write"]);

  const [result, setResult] = useState<DoctorListResult | null>(null);
  const [departments, setDepartments] = useState<DepartmentSummary[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [updating, setUpdating] = useState(false);
  const [updateError, setUpdateError] = useState(false);
  const [query, setQuery] = useState<Query>(() =>
    readInitialQuery(initialDepartmentId),
  );
  const [searchInput, setSearchInput] = useState("");

  const resultRef = useRef<DoctorListResult | null>(null);
  const queryRef = useRef<Query>(query);
  const requestId = useRef(0);

  const fetchDoctors = useCallback(async (next: Query) => {
    const id = ++requestId.current;
    const [sortBy, sortOrder] = next.sort.split(":");

    try {
      const data = await doctorsRequest({
        page: next.page,
        pageSize: PAGE_SIZE,
        search: next.search,
        departmentId: next.departmentId || undefined,
        status: next.status || undefined,
        sortBy: sortBy === "createdAt" ? "createdAt" : "name",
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

  const applyQuery = useCallback(
    (next: Query) => {
      queryRef.current = next;
      setQuery(next);

      if (resultRef.current) setUpdating(true);
      setUpdateError(false);
      void fetchDoctors(next);
    },
    [fetchDoctors],
  );

  useEffect(() => {
    void fetchDoctors(queryRef.current);

    departmentsRequest()
      .then((response) => setDepartments(response.items))
      .catch(() => undefined);
  }, [fetchDoctors]);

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
    query.departmentId.length > 0 ||
    query.status.length > 0 ||
    query.sort !== DEFAULT_QUERY.sort;

  function syncDepartmentParam(departmentId: string) {
    if (typeof window === "undefined") return;

    const url = new URL(window.location.href);

    if (departmentId) {
      url.searchParams.set("departmentId", departmentId);
    } else {
      url.searchParams.delete("departmentId");
    }

    window.history.replaceState(window.history.state, "", url);
  }

  function resetFilters() {
    setSearchInput("");
    syncDepartmentParam("");
    applyQuery(DEFAULT_QUERY);
  }

  function retry() {
    setStatus("loading");
    setUpdateError(false);
    void fetchDoctors(queryRef.current);
  }

  const meta = result?.meta;
  const firstRecord = meta ? (meta.page - 1) * meta.pageSize + 1 : 0;
  const lastRecord = meta ? Math.min(meta.page * meta.pageSize, meta.total) : 0;

  const actions = (
    <>
      {meta ? (
        <Badge tone="neutral" className="h-9 px-3 text-[10px]">
          {formatNumber(meta.total)} {meta.total === 1 ? "doctor" : "doctors"}
        </Badge>
      ) : null}
      {canWrite ? (
        <Link
          href="/staff/doctors/new"
          className={buttonClassName({ className: "h-9 px-3.5" })}
        >
          <AppIcon name="plus" className="h-4 w-4" />
          Add doctor
        </Link>
      ) : (
        <Badge tone="neutral" className="h-8 px-3 text-[9px]">
          Read-only access
        </Badge>
      )}
    </>
  );

  const filtersBar = (
    <div className="flex flex-col gap-3 border-b border-line pb-4 lg:flex-row lg:items-center">
      <div className="relative min-w-0 flex-1">
        <AppIcon
          name="search"
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle"
        />
        <label htmlFor="doctor-search" className="sr-only">
          Search doctors
        </label>
        <Input
          id="doctor-search"
          type="search"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Search by name, email or licence"
          className="h-9 pl-9"
          autoComplete="off"
        />
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center">
        <div className="relative">
          <label htmlFor="doctor-department" className="sr-only">
            Filter by department
          </label>
          <select
            id="doctor-department"
            value={query.departmentId}
            onChange={(event) => {
              syncDepartmentParam(event.target.value);
              applyQuery({
                ...queryRef.current,
                departmentId: event.target.value,
                page: 1,
              });
            }}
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

        <div className="relative">
          <label htmlFor="doctor-status" className="sr-only">
            Filter by status
          </label>
          <select
            id="doctor-status"
            value={query.status}
            onChange={(event) =>
              applyQuery({
                ...queryRef.current,
                status: event.target.value,
                page: 1,
              })
            }
            className={cn(
              inputClassName,
              "h-9 appearance-none pr-8 text-[12.5px]",
            )}
          >
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="SUSPENDED">Suspended</option>
          </select>
          <AppIcon
            name="chevronDown"
            className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-subtle"
          />
        </div>

        <div className="relative">
          <label htmlFor="doctor-sort" className="sr-only">
            Sort doctors
          </label>
          <select
            id="doctor-sort"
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
          aria-label="Refresh doctors"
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
  );

  let content: ReactNode;

  if (status === "loading") {
    content = <DoctorDirectorySkeleton />;
  } else if (status === "error" || !result) {
    content = (
      <Card className="p-5 sm:p-6">
        <EmptyState
          icon={<AppIcon name="alert" className="h-5 w-5" />}
          title="We couldn’t load the doctor directory"
          description="The staff service did not respond. Check that the backend is running, then try again."
          action={
            <Button variant="secondary" onClick={retry}>
              Try again
            </Button>
          }
        />
      </Card>
    );
  } else if (result.items.length === 0) {
    content = (
      <>
        {filtersBar}

        <Card className="mt-4 p-5 sm:p-6">
          <EmptyState
            icon={<AppIcon name="doctor" className="h-5 w-5" />}
            title={
              hasFilters
                ? "No doctors match these filters"
                : "No doctors have been added yet"
            }
            description={
              hasFilters
                ? "Try a different name, department or status, or reset the filters."
                : "Add the first doctor to start building the medical team and clinic schedule."
            }
            action={
              hasFilters ? (
                <Button variant="secondary" onClick={resetFilters}>
                  Reset filters
                </Button>
              ) : canWrite ? (
                <Link
                  href="/staff/doctors/new"
                  className={buttonClassName({ className: "h-9" })}
                >
                  <AppIcon name="plus" className="h-4 w-4" />
                  Add doctor
                </Link>
              ) : null
            }
          />
        </Card>
      </>
    );
  } else {
    content = (
      <>
        {filtersBar}

        <Card className="mt-4 overflow-hidden">
          {updateError ? (
            <p
              role="status"
              className="border-b border-line bg-warning-soft px-4 py-2 text-[12px] text-warning sm:px-5"
            >
              Couldn’t refresh the directory — showing the last results.
            </p>
          ) : null}

          <div
            aria-busy={updating}
            className={cn(
              "transition-opacity duration-200",
              updating && "opacity-55",
            )}
          >
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[880px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-line bg-slate-50/70">
                    {[
                      "Doctor",
                      "Specialisation",
                      "Department",
                      "Contact",
                      "Clinic",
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
                  {result.items.map((doctor) => (
                    <tr
                      key={doctor.id}
                      className="group transition-colors hover:bg-brand-50/40"
                    >
                      <td className="px-4 py-3.5 pl-6">
                        <div className="flex items-center gap-3">
                          <DoctorAvatar
                            name={doctor.fullName}
                            src={doctor.avatarUrl}
                            size="md"
                          />
                          <div className="min-w-0">
                            <Link
                              href={`/staff/doctors/${doctor.id}`}
                              className="block truncate text-[13px] font-semibold text-ink transition-colors group-hover:text-brand-800 focus-visible:rounded-sm"
                            >
                              {doctor.fullName}
                            </Link>
                            <p className="mt-0.5 truncate text-[10.5px] text-subtle">
                              {doctor.licenseNumber}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-[12.5px] text-muted">
                        {doctor.specialization}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center gap-1.5 text-[12.5px] text-muted">
                          <span
                            className="h-1.5 w-1.5 rounded-full bg-brand-400"
                            aria-hidden="true"
                          />
                          {doctor.department.name}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        {doctor.phone ? (
                          <a
                            href={`tel:${doctor.phone.replace(/[^\d+]/g, "")}`}
                            className="text-[12.5px] text-muted transition-colors hover:text-brand-700"
                          >
                            {doctor.phone}
                          </a>
                        ) : (
                          <span className="text-[12px] text-subtle">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="text-[12px] text-muted">
                          {doctor.scheduleCount}{" "}
                          {doctor.scheduleCount === 1 ? "block" : "blocks"}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge
                          tone={doctorStatusTone(doctor.status)}
                          className="text-[9.5px]"
                        >
                          {doctorStatusLabel(doctor.status)}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 pr-6 text-right">
                        <Link
                          href={`/staff/doctors/${doctor.id}`}
                          aria-label={`Open ${doctor.fullName}`}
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
              {result.items.map((doctor) => (
                <li key={doctor.id}>
                  <Link
                    href={`/staff/doctors/${doctor.id}`}
                    className="block px-4 py-4 transition-colors hover:bg-brand-50/40"
                  >
                    <div className="flex items-center gap-3">
                      <DoctorAvatar
                        name={doctor.fullName}
                        src={doctor.avatarUrl}
                        size="md"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] font-semibold text-ink">
                          {doctor.fullName}
                        </p>
                        <p className="mt-0.5 truncate text-[11.5px] text-muted">
                          {doctor.specialization}
                        </p>
                      </div>
                      <Badge
                        tone={doctorStatusTone(doctor.status)}
                        className="shrink-0 text-[9px]"
                      >
                        {doctorStatusLabel(doctor.status)}
                      </Badge>
                    </div>

                    <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 pl-[56px] text-[11.5px]">
                      <div className="min-w-0">
                        <dt className="text-subtle">Department</dt>
                        <dd className="mt-0.5 truncate text-muted">
                          {doctor.department.name}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-subtle">Phone</dt>
                        <dd className="mt-0.5 truncate text-muted">
                          {doctor.phone ?? "Not provided"}
                        </dd>
                      </div>
                    </dl>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {meta && result.items.length > 0 ? (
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
    <StaffPage
      title="Doctors"
      description="The medical team directory. Review specialities and departments, keep professional details current and maintain each doctor’s weekly clinic."
      actions={actions}
    >
      {content}

      <p className="mt-4 text-[11px] text-subtle">
        Doctor accounts are managed by hospital administration. Account access
        and schedule changes are recorded in the audit trail.
      </p>
    </StaffPage>
  );
}

function DoctorDirectorySkeleton() {
  return (
    <Card className="overflow-hidden" aria-busy="true">
      <div className="flex flex-col gap-3 border-b border-line px-4 py-3.5 sm:px-5 lg:flex-row">
        <Skeleton className="h-9 flex-1" />
        <div className="grid grid-cols-2 gap-2.5 sm:flex">
          <Skeleton className="h-9 w-36" />
          <Skeleton className="h-9 w-28" />
          <Skeleton className="h-9 w-32" />
        </div>
      </div>
      <div className="divide-y divide-line">
        {Array.from({ length: 7 }).map((_, index) => (
          <div
            key={index}
            className="flex items-center gap-4 px-4 py-4 sm:px-6"
          >
            <Skeleton className="h-11 w-11 rounded-full" />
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
  );
}

export function DoctorDirectoryFallback() {
  return (
    <StaffPage
      title="Doctors"
      description="The medical team directory. Review specialities and departments, keep professional details current and maintain each doctor’s weekly clinic."
    >
      <DoctorDirectorySkeleton />
    </StaffPage>
  );
}
