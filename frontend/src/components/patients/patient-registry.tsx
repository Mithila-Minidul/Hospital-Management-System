"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { AppIcon } from "@/components/app-icon";
import { PatientAvatar } from "@/components/patients/patient-avatar";
import { patientName } from "@/components/patients/patient-utils";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClassName } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, inputClassName } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppSession } from "@/lib/app-session";
import { patientsRequest, type PatientListResult } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDate, formatNumber } from "@/lib/format";
import { hasAnyPermission } from "@/lib/permissions";

const PAGE_SIZE = 12;

type Status = "loading" | "ready" | "error";

const SORT_OPTIONS = [
  { value: "createdAt:desc", label: "Newest first" },
  { value: "createdAt:asc", label: "Oldest first" },
  { value: "firstName:asc", label: "Name A–Z" },
  { value: "firstName:desc", label: "Name Z–A" },
] as const;

type SortValue = (typeof SORT_OPTIONS)[number]["value"];

type Query = {
  search: string;
  gender: string;
  sort: SortValue;
  page: number;
};

const DEFAULT_QUERY: Query = {
  search: "",
  gender: "",
  sort: "createdAt:desc",
  page: 1,
};

export function PatientRegistry() {
  const user = useAppSession();
  const canWrite = hasAnyPermission(user.permissions, ["patients:write"]);

  const [result, setResult] = useState<PatientListResult | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [updating, setUpdating] = useState(false);
  const [updateError, setUpdateError] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState<Query>(DEFAULT_QUERY);

  const resultRef = useRef<PatientListResult | null>(null);
  const queryRef = useRef<Query>(DEFAULT_QUERY);
  const requestId = useRef(0);

  const fetchPatients = useCallback(async (next: Query) => {
    const id = ++requestId.current;
    const [sortBy, sortOrder] = next.sort.split(":");

    try {
      const data = await patientsRequest({
        page: next.page,
        pageSize: PAGE_SIZE,
        search: next.search,
        gender: next.gender || undefined,
        sortBy,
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

  const applyQuery = useCallback(
    (next: Query) => {
      queryRef.current = next;
      setQuery(next);

      if (resultRef.current) setUpdating(true);
      setUpdateError(false);
      void fetchPatients(next);
    },
    [fetchPatients],
  );

  useEffect(() => {
    let active = true;
    const id = ++requestId.current;
    const [sortBy, sortOrder] = DEFAULT_QUERY.sort.split(":");

    patientsRequest({
      page: DEFAULT_QUERY.page,
      pageSize: PAGE_SIZE,
      search: DEFAULT_QUERY.search,
      gender: DEFAULT_QUERY.gender || undefined,
      sortBy,
      sortOrder: sortOrder === "asc" ? "asc" : "desc",
    })
      .then((data) => {
        if (!active || id !== requestId.current) return;

        resultRef.current = data;
        setResult(data);
        setStatus("ready");
      })
      .catch(() => {
        if (!active || id !== requestId.current) return;

        if (resultRef.current) {
          setUpdateError(true);
        } else {
          setStatus("error");
        }
      })
      .finally(() => {
        if (active && id === requestId.current) setUpdating(false);
      });

    return () => {
      active = false;
    };
  }, []);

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
    query.gender.length > 0 ||
    query.sort !== DEFAULT_QUERY.sort;

  function resetFilters() {
    setSearchInput("");
    applyQuery(DEFAULT_QUERY);
  }

  function setGender(gender: string) {
    applyQuery({ ...queryRef.current, gender, page: 1 });
  }

  function setSort(sort: SortValue) {
    applyQuery({ ...queryRef.current, sort, page: 1 });
  }

  function setPage(page: number) {
    applyQuery({ ...queryRef.current, page });
  }

  function retry() {
    setStatus("loading");
    setUpdateError(false);
    void fetchPatients(queryRef.current);
  }

  const meta = result?.meta;
  const firstRecord = meta ? (meta.page - 1) * meta.pageSize + 1 : 0;
  const lastRecord = meta ? Math.min(meta.page * meta.pageSize, meta.total) : 0;

  let content: ReactNode;

  if (status === "loading") {
    content = (
      <div className="divide-y divide-line" aria-hidden="true">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="flex items-center gap-4 px-4 py-4 sm:px-6"
          >
            <Skeleton className="h-10 w-10 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-44 max-w-[50%]" />
              <Skeleton className="h-3 w-28 max-w-[38%]" />
            </div>
            <Skeleton className="hidden h-3.5 w-24 sm:block" />
            <Skeleton className="hidden h-3.5 w-28 md:block" />
            <Skeleton className="h-3.5 w-16" />
          </div>
        ))}
      </div>
    );
  } else if (status === "error" || !result) {
    content = (
      <div className="px-4 py-6 sm:px-6">
        <EmptyState
          icon={<AppIcon name="alert" className="h-5 w-5" />}
          title="We couldn’t load the patient registry"
          description="The records service did not respond. Check that the backend is running, then try again."
          action={
            <Button variant="secondary" onClick={retry}>
              Try again
            </Button>
          }
        />
      </div>
    );
  } else if (result.items.length === 0) {
    content = (
      <div className="px-4 py-6 sm:px-6">
        <EmptyState
          icon={<AppIcon name="patients" className="h-5 w-5" />}
          title={
            hasFilters
              ? "No patients match these filters"
              : "No patients registered yet"
          }
          description={
            hasFilters
              ? "Try a different name or phone number, or reset the filters."
              : "New registrations will appear here as soon as the front desk adds a patient."
          }
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={resetFilters}>
                Reset filters
              </Button>
            ) : canWrite ? (
              <Link
                href="/patients/new"
                className={buttonClassName({ className: "h-9" })}
              >
                <AppIcon name="plus" className="h-4 w-4" />
                Register patient
              </Link>
            ) : null
          }
        />
      </div>
    );
  } else {
    content = (
      <>
        <div
          className={cn(
            "hidden overflow-x-auto transition-opacity duration-200 md:block",
            updating && "opacity-55",
          )}
        >
          <table className="w-full min-w-[720px] border-collapse text-left">
            <thead>
              <tr className="border-b border-line bg-slate-50/70">
                <th
                  scope="col"
                  className="px-6 py-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-subtle"
                >
                  Patient
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-subtle"
                >
                  Gender
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-subtle"
                >
                  Age
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-subtle"
                >
                  Phone
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-subtle"
                >
                  Registered
                </th>
                <th scope="col" className="w-12 px-4 py-3">
                  <span className="sr-only">Open</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {result.items.map((patient) => {
                const name = patientName(patient);

                return (
                  <tr
                    key={patient.id}
                    className="group transition-colors hover:bg-brand-50/40"
                  >
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-3">
                        <PatientAvatar name={name} size="md" />
                        <div className="min-w-0">
                          <Link
                            href={`/patients/${patient.id}`}
                            className="block truncate text-[13px] font-semibold text-ink transition-colors group-hover:text-brand-800 focus-visible:rounded-sm"
                          >
                            {name}
                          </Link>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-[12.5px] text-muted">
                      {patient.gender}
                    </td>
                    <td className="px-4 py-3.5 text-[12.5px] text-muted">
                      {patient.age} yrs
                    </td>
                    <td className="px-4 py-3.5">
                      <a
                        href={`tel:${patient.phone.replace(/[^\d+]/g, "")}`}
                        className="text-[12.5px] text-muted transition-colors hover:text-brand-700"
                      >
                        {patient.phone}
                      </a>
                    </td>
                    <td className="px-4 py-3.5 text-[12.5px] text-muted">
                      {formatDate(patient.createdAt)}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Link
                        href={`/patients/${patient.id}`}
                        aria-label={`Open ${name}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-subtle transition-colors hover:bg-surface hover:text-brand-700"
                      >
                        <AppIcon name="chevronRight" className="h-4 w-4" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <ul
          className={cn(
            "divide-y divide-line transition-opacity duration-200 md:hidden",
            updating && "opacity-55",
          )}
        >
          {result.items.map((patient) => {
            const name = patientName(patient);

            return (
              <li key={patient.id}>
                <Link
                  href={`/patients/${patient.id}`}
                  className="block px-4 py-4 transition-colors hover:bg-brand-50/40"
                >
                  <div className="flex items-center gap-3">
                    <PatientAvatar name={name} size="md" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-semibold text-ink">
                        {name}
                      </p>
                      <p className="mt-0.5 text-[11.5px] text-muted">
                        {patient.age} yrs
                        <span
                          className="mx-1.5 text-line-strong"
                          aria-hidden="true"
                        >
                          ·
                        </span>
                        {patient.gender}
                      </p>
                    </div>
                    <AppIcon
                      name="chevronRight"
                      className="h-4 w-4 shrink-0 text-subtle"
                    />
                  </div>

                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 pl-[52px] text-[11.5px]">
                    <div className="min-w-0">
                      <dt className="text-subtle">Phone</dt>
                      <dd className="mt-0.5 truncate text-muted">
                        {patient.phone}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-subtle">Registered</dt>
                      <dd className="mt-0.5 truncate text-muted">
                        {formatDate(patient.createdAt)}
                      </dd>
                    </div>
                  </dl>
                </Link>
              </li>
            );
          })}
        </ul>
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
          <Link
            href="/dashboard"
            className="group inline-flex items-center gap-1.5 text-[11px] font-medium text-muted transition-colors hover:text-ink"
          >
            <AppIcon
              name="arrowLeft"
              className="h-3.5 w-3.5 transition-transform duration-150 group-hover:-translate-x-0.5"
            />
            Overview
          </Link>

          <div className="mt-4 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-2.5 py-1 text-[11.5px] font-medium text-brand-800 ring-1 ring-inset ring-brand-100">
                <AppIcon name="patients" className="h-3.5 w-3.5" />
                Patient care
              </span>
              <h1 className="mt-3.5 text-[30px] font-semibold leading-tight tracking-[-0.04em] text-ink sm:text-[34px]">
                Patients
              </h1>
              <p className="mt-2 max-w-[600px] text-[13.5px] leading-6 text-muted">
                Register new patients, keep demographics current and review
                clinical history from one record.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {meta ? (
                <Badge tone="neutral" className="h-9 px-3 text-[10px]">
                  {formatNumber(meta.total)}{" "}
                  {meta.total === 1 ? "patient" : "patients"}
                </Badge>
              ) : null}
              {canWrite ? (
                <Link
                  href="/patients/new"
                  className={buttonClassName({ className: "h-9 px-3.5" })}
                >
                  <AppIcon name="plus" className="h-4 w-4" />
                  Register patient
                </Link>
              ) : null}
            </div>
          </div>
        </header>

        <Card className="mt-7 overflow-hidden enter-1">
          <div className="flex flex-col gap-3 border-b border-line px-4 py-3.5 sm:px-5 lg:flex-row lg:items-center">
            <div className="relative min-w-0 flex-1">
              <AppIcon
                name="search"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle"
              />
              <label htmlFor="patient-search" className="sr-only">
                Search patients
              </label>
              <Input
                id="patient-search"
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search by name or phone"
                className="h-9 pl-9"
                autoComplete="off"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center">
              <div className="relative">
                <label htmlFor="patient-gender" className="sr-only">
                  Filter by gender
                </label>
                <select
                  id="patient-gender"
                  value={query.gender}
                  onChange={(event) => setGender(event.target.value)}
                  className={cn(
                    inputClassName,
                    "h-9 appearance-none pr-8 text-[12.5px]",
                  )}
                >
                  <option value="">All genders</option>
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Other">Other</option>
                </select>
                <AppIcon
                  name="chevronDown"
                  className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-subtle"
                />
              </div>

              <div className="relative">
                <label htmlFor="patient-sort" className="sr-only">
                  Sort patients
                </label>
                <select
                  id="patient-sort"
                  value={query.sort}
                  onChange={(event) => setSort(event.target.value as SortValue)}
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
                  className="col-span-2 h-9 justify-self-start text-[12px] sm:col-span-1"
                >
                  Reset
                </Button>
              ) : null}

              <Button
                variant="secondary"
                size="sm"
                aria-label="Refresh patients"
                onClick={() => applyQuery(queryRef.current)}
                disabled={updating || status === "loading"}
                className="col-span-2 h-9 justify-self-start px-2.5 sm:col-span-1"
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
              Couldn’t refresh the registry — showing the last results.
            </p>
          ) : null}

          <div aria-busy={updating || status === "loading"}>{content}</div>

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
                  onClick={() => setPage(Math.max(1, query.page - 1))}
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
                  onClick={() => setPage(query.page + 1)}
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

        <p className="mt-4 text-[11px] text-subtle">
          Patient records are confidential. Access is limited by your role and
          recorded in the hospital audit trail.
        </p>
      </div>
    </div>
  );
}
