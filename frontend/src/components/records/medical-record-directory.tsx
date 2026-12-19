"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { AppIcon, type IconName } from "@/components/app-icon";
import { SectionPage } from "@/components/section-page";
import { Badge } from "@/components/ui/badge";
import { DoctorAvatar } from "@/components/staff/doctor-avatar";
import { PatientAvatar } from "@/components/patients/patient-avatar";
import { Button, buttonClassName } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, inputClassName } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppSession } from "@/lib/app-session";
import {
  recordSummaryRequest,
  recordsRequest,
  type MedicalRecordListResult,
  type MedicalRecordStatus,
  type MedicalRecordSummary,
} from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatShortDate, formatNumber } from "@/lib/format";
import { hasAnyPermission } from "@/lib/permissions";

const PAGE_SIZE = 12;

const SORT_OPTIONS = [
  { value: "createdAt:desc", label: "Newest first" },
  { value: "createdAt:asc", label: "Oldest first" },
  { value: "followUpDate:asc", label: "Follow-up soonest" },
  { value: "followUpDate:desc", label: "Follow-up latest" },
] as const;

type SortValue = (typeof SORT_OPTIONS)[number]["value"];
type Status = "loading" | "ready" | "error";

type Query = {
  search: string;
  status: MedicalRecordStatus | "";
  from: string;
  to: string;
  sort: SortValue;
  page: number;
};

const DEFAULT_QUERY: Query = {
  search: "",
  status: "",
  from: "",
  to: "",
  sort: "createdAt:desc",
  page: 1,
};

function recordStatusTone(
  status: MedicalRecordStatus,
): "brand" | "success" | "warning" | "neutral" {
  switch (status) {
    case "FINAL":
      return "success";
    case "DRAFT":
      return "warning";
    default:
      return "neutral";
  }
}

export function MedicalRecordDirectory() {
  const user = useAppSession();
  const canWrite = hasAnyPermission(user.permissions, ["records:write"]);

  const [result, setResult] = useState<MedicalRecordListResult | null>(null);
  const [summary, setSummary] = useState<MedicalRecordSummary | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [updating, setUpdating] = useState(false);
  const [updateError, setUpdateError] = useState(false);
  const [query, setQuery] = useState<Query>(DEFAULT_QUERY);
  const [searchInput, setSearchInput] = useState("");

  const resultRef = useRef<MedicalRecordListResult | null>(null);
  const queryRef = useRef<Query>(query);
  const requestId = useRef(0);

  const fetchRecords = useCallback(async (next: Query) => {
    const id = ++requestId.current;
    const [sortBy, sortOrder] = next.sort.split(":");

    try {
      const data = await recordsRequest({
        page: next.page,
        pageSize: PAGE_SIZE,
        search: next.search,
        status: next.status || undefined,
        from: next.from || undefined,
        to: next.to || undefined,
        sortBy: sortBy === "followUpDate" ? "followUpDate" : "createdAt",
        sortOrder: sortOrder === "asc" ? "asc" : "desc",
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

  const fetchSummary = useCallback(async () => {
    try {
      setSummary(await recordSummaryRequest());
    } catch {
      setSummary(null);
    }
  }, []);

  const applyQuery = useCallback(
    (next: Query) => {
      queryRef.current = next;
      setQuery(next);

      if (resultRef.current) setUpdating(true);
      setUpdateError(false);
      void fetchRecords(next);
    },
    [fetchRecords],
  );

  useEffect(() => {
    void fetchRecords(queryRef.current);
    void fetchSummary();
  }, [fetchRecords, fetchSummary]);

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
    query.status.length > 0 ||
    query.from.length > 0 ||
    query.to.length > 0 ||
    query.sort !== DEFAULT_QUERY.sort;

  function resetFilters() {
    setSearchInput("");
    applyQuery(DEFAULT_QUERY);
  }

  function retry() {
    setStatus("loading");
    setUpdateError(false);
    void fetchRecords(queryRef.current);
    void fetchSummary();
  }

  const meta = result?.meta;
  const firstRecord = meta ? (meta.page - 1) * meta.pageSize + 1 : 0;
  const lastRecord = meta ? Math.min(meta.page * meta.pageSize, meta.total) : 0;

  const actions = (
    <>
      {meta ? (
        <Badge tone="neutral" className="h-9 px-3 text-[10px]">
          {formatNumber(meta.total)} {meta.total === 1 ? "record" : "records"}
        </Badge>
      ) : null}
      {canWrite ? (
        <Link
          href="/medical-records/new"
          className={buttonClassName({ className: "h-9 px-3.5" })}
        >
          <AppIcon name="plus" className="h-4 w-4" />
          New record
        </Link>
      ) : null}
    </>
  );

  let content: ReactNode;

  if (status === "loading") {
    content = <RecordDirectorySkeleton />;
  } else if (status === "error" || !result) {
    content = (
      <Card className="p-5 sm:p-6">
        <EmptyState
          icon={<AppIcon name="alert" className="h-5 w-5" />}
          title="We couldn&apos;t load the medical records"
          description="The records service did not respond. Check that the backend is running, then try again."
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
      <Card className="p-5 sm:p-6">
        <EmptyState
          icon={<AppIcon name="records" className="h-5 w-5" />}
          title={
            hasFilters
              ? "No records match these filters"
              : "No medical records yet"
          }
          description={
            hasFilters
              ? "Try a different search, filters, or reset the filters."
              : "Write the first consultation note from a patient or a completed appointment."
          }
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={resetFilters}>
                Reset filters
              </Button>
            ) : canWrite ? (
              <Link
                href="/medical-records/new"
                className={buttonClassName({ className: "h-9" })}
              >
                <AppIcon name="plus" className="h-4 w-4" />
                New record
              </Link>
            ) : null
          }
        />
      </Card>
    );
  } else {
    content = (
      <>
        {summary ? (
          <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              icon="records"
              label="Total records"
              value={formatNumber(summary.total)}
              detail={`${summary.today} today`}
            />
            <StatCard
              icon="calendar"
              label="This week"
              value={formatNumber(summary.week)}
              detail="Consultations documented"
            />
            <StatCard
              icon="patients"
              label="Patients"
              value={formatNumber(summary.patients)}
              detail="With a medical record"
            />
            <StatCard
              icon="pharmacy"
              label="Prescriptions"
              value={formatNumber(summary.prescriptions)}
              detail="Written on records"
            />
          </div>
        ) : null}

        <Card className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-line px-4 py-3.5 sm:px-5 lg:flex-row lg:items-center">
            <div className="relative min-w-0 flex-1">
              <AppIcon
                name="search"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle"
              />
              <label htmlFor="record-search" className="sr-only">
                Search medical records
              </label>
              <Input
                id="record-search"
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search by patient, doctor or diagnosis"
                className="h-9 pl-9"
                autoComplete="off"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center">
              <div className="relative">
                <label htmlFor="record-status" className="sr-only">
                  Filter by status
                </label>
                <select
                  id="record-status"
                  value={query.status}
                  onChange={(event) =>
                    applyQuery({
                      ...queryRef.current,
                      status: event.target.value as MedicalRecordStatus | "",
                      page: 1,
                    })
                  }
                  className={cn(
                    inputClassName,
                    "h-9 appearance-none pr-8 text-[12.5px]",
                  )}
                >
                  <option value="">All statuses</option>
                  <option value="FINAL">Final</option>
                  <option value="DRAFT">Draft</option>
                </select>
                <AppIcon
                  name="chevronDown"
                  className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-subtle"
                />
              </div>

              <div className="relative">
                <label htmlFor="record-from" className="sr-only">
                  From date
                </label>
                <Input
                  id="record-from"
                  type="date"
                  value={query.from}
                  onChange={(event) =>
                    applyQuery({ ...queryRef.current, from: event.target.value, page: 1 })
                  }
                  className={cn(inputClassName, "h-9 text-[12.5px]")}
                />
              </div>

              <div className="relative">
                <label htmlFor="record-to" className="sr-only">
                  To date
                </label>
                <Input
                  id="record-to"
                  type="date"
                  value={query.to}
                  onChange={(event) =>
                    applyQuery({ ...queryRef.current, to: event.target.value, page: 1 })
                  }
                  className={cn(inputClassName, "h-9 text-[12.5px]")}
                />
              </div>

              <div className="relative">
                <label htmlFor="record-sort" className="sr-only">
                  Sort records
                </label>
                <select
                  id="record-sort"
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
                aria-label="Refresh records"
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
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[900px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-line bg-slate-50/70">
                    {["Patient", "Doctor", "Diagnosis", "Status", "Recorded"].map(
                      (heading) => (
                        <th
                          key={heading}
                          scope="col"
                          className="px-4 py-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-subtle first:pl-6 last:pr-6"
                        >
                          {heading}
                        </th>
                      ),
                    )}
                    <th scope="col" className="w-12 px-4 py-3">
                      <span className="sr-only">Open</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {result.items.map((record) => (
                    <tr
                      key={record.id}
                      className="group transition-colors hover:bg-brand-50/40"
                    >
                      <td className="px-4 py-3.5 pl-6">
                        <div className="flex items-center gap-2.5">
                          <PatientAvatar
                            name={record.patient.fullName}
                            src={record.patient.photoUrl}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <Link
                              href={`/medical-records/${record.id}`}
                              className="block truncate text-[13px] font-semibold text-ink transition-colors group-hover:text-brand-800"
                            >
                              {record.patient.fullName}
                            </Link>
                            <p className="mt-0.5 truncate text-[10.5px] text-subtle">
                              {record.patient.age} yrs · {record.patient.gender}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <DoctorAvatar
                            name={record.doctor.fullName}
                            src={record.doctor.avatarUrl}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="text-[12.5px] font-medium text-ink">
                              {record.doctor.fullName}
                            </p>
                            <p className="mt-0.5 truncate text-[10.5px] text-muted">
                              {record.doctor.department.name}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="max-w-[260px] px-4 py-3.5">
                        <p className="truncate text-[12.5px] text-ink">
                          {record.diagnosis}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge
                          tone={recordStatusTone(record.status)}
                          className="text-[9.5px]"
                        >
                          {record.statusLabel}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="text-[12px] text-muted">
                          {formatShortDate(record.createdAt)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 pr-6 text-right">
                        <Link
                          href={`/medical-records/${record.id}`}
                          aria-label={`Open record for ${record.patient.fullName}`}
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
              {result.items.map((record) => (
                <li key={record.id}>
                  <Link
                    href={`/medical-records/${record.id}`}
                    className="block px-4 py-4 transition-colors hover:bg-brand-50/40"
                  >
                    <div className="flex items-center gap-3">
                      <PatientAvatar
                        name={record.patient.fullName}
                        src={record.patient.photoUrl}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] font-medium text-brand-700">
                          {formatShortDate(record.createdAt)}
                        </p>
                        <p className="truncate text-[13.5px] font-semibold text-ink">
                          {record.patient.fullName}
                        </p>
                        <div className="mt-0.5 flex items-center gap-1.5">
                          <DoctorAvatar
                            name={record.doctor.fullName}
                            src={record.doctor.avatarUrl}
                            size="xs"
                            className="h-4 w-4 text-[7px]"
                          />
                          <p className="truncate text-[11.5px] text-muted">
                            {record.doctor.fullName} · {record.doctor.department.name}
                          </p>
                        </div>
                      </div>
                      <Badge
                        tone={recordStatusTone(record.status)}
                        className="shrink-0 text-[9px]"
                      >
                        {record.statusLabel}
                      </Badge>
                    </div>
                    <p className="mt-2 truncate pl-[48px] text-[12px] text-muted">
                      {record.diagnosis}
                    </p>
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
                    applyQuery({ ...queryRef.current, page: Math.max(1, query.page - 1) })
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
      title="Medical records"
      description="Consultation notes, diagnoses and prescriptions. Document visits from a patient or a completed appointment."
      actions={actions}
    >
      {content}
    </SectionPage>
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

function RecordDirectorySkeleton() {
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
            <Skeleton className="h-9 w-32" />
            <Skeleton className="h-9 w-32" />
            <Skeleton className="h-9 w-32" />
            <Skeleton className="h-9 w-24" />
          </div>
        </div>
        <div className="divide-y divide-line">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="flex items-center gap-4 px-4 py-4 sm:px-6">
              <Skeleton className="h-8 w-28" />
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
