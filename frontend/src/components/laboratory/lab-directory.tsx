"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppIcon } from "@/components/app-icon";
import { LabOrderDialog } from "@/components/laboratory/lab-dialogs";
import {
  LAB_CATEGORY_OPTIONS,
  LAB_PRIORITY_OPTIONS,
  LAB_STATUS_OPTIONS,
  labPriorityTone,
  labStatusTone,
  labTabs,
} from "@/components/laboratory/laboratory-utils";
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
  labTestsRequest,
  type LabCategory,
  type LabPriority,
  type LabStatus,
  type LabTest,
  type LabTestListResult,
} from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDate, formatNumber, formatTime } from "@/lib/format";
import { hasAnyPermission } from "@/lib/permissions";

const PAGE_SIZE = 12;

const SORT_OPTIONS = [
  { value: "createdAt:desc", label: "Newest first" },
  { value: "createdAt:asc", label: "Oldest first" },
  { value: "testName:asc", label: "Test name A–Z" },
] as const;

type SortValue = (typeof SORT_OPTIONS)[number]["value"];
type Status = "loading" | "ready" | "error";

type Query = {
  search: string;
  status: LabStatus | "";
  priority: LabPriority | "";
  category: LabCategory | "";
  sort: SortValue;
  page: number;
};

const DEFAULT_QUERY: Query = {
  search: "",
  status: "",
  priority: "",
  category: "",
  sort: "createdAt:desc",
  page: 1,
};

export function LabDirectory() {
  const router = useRouter();
  const user = useAppSession();
  const canRequest = hasAnyPermission(user.permissions, ["lab:request"]);
  const canConfigure = hasAnyPermission(user.permissions, ["lab:configure"]);

  const [result, setResult] = useState<LabTestListResult | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [updating, setUpdating] = useState(false);
  const [updateError, setUpdateError] = useState(false);
  const [query, setQuery] = useState<Query>(DEFAULT_QUERY);
  const [searchInput, setSearchInput] = useState("");
  const [orderOpen, setOrderOpen] = useState(false);

  const resultRef = useRef<LabTestListResult | null>(null);
  const queryRef = useRef<Query>(DEFAULT_QUERY);
  const requestId = useRef(0);

  const fetchTests = useCallback(async (next: Query) => {
    const id = ++requestId.current;
    const [sortBy, sortOrder] = next.sort.split(":");

    try {
      const data = await labTestsRequest({
        page: next.page,
        pageSize: PAGE_SIZE,
        search: next.search,
        status: next.status || undefined,
        priority: next.priority || undefined,
        category: next.category || undefined,
        sortBy: sortBy === "testName" ? "testName" : "createdAt",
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
      void fetchTests(next);
    },
    [fetchTests],
  );

  useEffect(() => {
    void fetchTests(queryRef.current);
  }, [fetchTests]);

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
    query.priority.length > 0 ||
    query.category.length > 0 ||
    query.sort !== DEFAULT_QUERY.sort;

  function resetFilters() {
    setSearchInput("");
    applyQuery(DEFAULT_QUERY);
  }

  function handleCreated(test: LabTest) {
    setOrderOpen(false);
    router.push(`/laboratory/${test.id}`);
  }

  const actions = (
    <>
      {result ? (
        <Badge tone="neutral" className="h-9 px-3 text-[10px]">
          {formatNumber(result.meta.total)}{" "}
          {result.meta.total === 1 ? "order" : "orders"}
        </Badge>
      ) : null}
      {canRequest ? (
        <Button onClick={() => setOrderOpen(true)} className="h-9 px-3.5">
          <AppIcon name="plus" className="h-4 w-4" />
          New order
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
    content = <DirectorySkeleton />;
  } else if (status === "error" || !result) {
    content = (
      <Card className="p-5 sm:p-6">
        <EmptyState
          icon={<AppIcon name="alert" className="h-5 w-5" />}
          title="We couldn't load the laboratory orders"
          description="The laboratory service did not respond. Check that the backend is running, then try again."
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setStatus("loading");
                void fetchTests(queryRef.current);
              }}
            >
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
          icon={<AppIcon name="lab" className="h-5 w-5" />}
          title={
            hasFilters
              ? "No laboratory orders match these filters"
              : "No laboratory orders yet"
          }
          description={
            hasFilters
              ? "Try a different search, status or priority, or reset the filters."
              : "Raise the first test order to start the laboratory workflow."
          }
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={resetFilters}>
                Reset filters
              </Button>
            ) : canRequest ? (
              <Button onClick={() => setOrderOpen(true)} className="h-9">
                <AppIcon name="plus" className="h-4 w-4" />
                New order
              </Button>
            ) : null
          }
        />
      </Card>
    );
  } else {
    const meta = result.meta;
    const firstRecord = (meta.page - 1) * meta.pageSize + 1;
    const lastRecord = Math.min(meta.page * meta.pageSize, meta.total);

    content = (
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line px-4 py-3.5 sm:px-5 lg:flex-row lg:items-center">
          <div className="relative min-w-0 flex-1">
            <AppIcon
              name="search"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle"
            />
            <label htmlFor="lab-search" className="sr-only">
              Search laboratory orders
            </label>
            <Input
              id="lab-search"
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search by patient, test, clinician or phone"
              className="h-9 pl-9"
              autoComplete="off"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center">
            <div className="relative">
              <label htmlFor="lab-status-filter" className="sr-only">
                Filter by status
              </label>
              <select
                id="lab-status-filter"
                value={query.status}
                onChange={(event) =>
                  applyQuery({
                    ...queryRef.current,
                    status: event.target.value as LabStatus | "",
                    page: 1,
                  })
                }
                className={cn(inputClassName, "h-9 appearance-none pr-8 text-[12.5px]")}
              >
                <option value="">All statuses</option>
                {LAB_STATUS_OPTIONS.map((option) => (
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

            <div className="relative">
              <label htmlFor="lab-priority-filter" className="sr-only">
                Filter by priority
              </label>
              <select
                id="lab-priority-filter"
                value={query.priority}
                onChange={(event) =>
                  applyQuery({
                    ...queryRef.current,
                    priority: event.target.value as LabPriority | "",
                    page: 1,
                  })
                }
                className={cn(inputClassName, "h-9 appearance-none pr-8 text-[12.5px]")}
              >
                <option value="">All priorities</option>
                {LAB_PRIORITY_OPTIONS.map((option) => (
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

            <div className="relative">
              <label htmlFor="lab-category-filter" className="sr-only">
                Filter by category
              </label>
              <select
                id="lab-category-filter"
                value={query.category}
                onChange={(event) =>
                  applyQuery({
                    ...queryRef.current,
                    category: event.target.value as LabCategory | "",
                    page: 1,
                  })
                }
                className={cn(inputClassName, "h-9 appearance-none pr-8 text-[12.5px]")}
              >
                <option value="">All categories</option>
                {LAB_CATEGORY_OPTIONS.map((option) => (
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

            <div className="relative">
              <label htmlFor="lab-sort" className="sr-only">
                Sort laboratory orders
              </label>
              <select
                id="lab-sort"
                value={query.sort}
                onChange={(event) =>
                  applyQuery({
                    ...queryRef.current,
                    sort: event.target.value as SortValue,
                    page: 1,
                  })
                }
                className={cn(inputClassName, "h-9 appearance-none pr-8 text-[12.5px]")}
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
              aria-label="Refresh laboratory orders"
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
            <table className="w-full min-w-[960px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line bg-slate-50/70">
                  {[
                    "Patient",
                    "Test",
                    "Priority",
                    "Ordering clinician",
                    "Requested",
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
                {result.items.map((test) => (
                  <tr
                    key={test.id}
                    className="group transition-colors hover:bg-brand-50/40"
                  >
                    <td className="px-4 py-3.5 pl-6">
                      <div className="flex items-center gap-2.5">
                        <PatientAvatar
                          name={test.patient.fullName}
                          src={test.patient.photoUrl}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <Link
                            href={`/patients/${test.patient.id}`}
                            className="block truncate text-[13px] font-semibold text-ink transition-colors group-hover:text-brand-800"
                          >
                            {test.patient.fullName}
                          </Link>
                          <p className="mt-0.5 truncate text-[10.5px] text-subtle">
                            {test.patient.age} yrs · {test.patient.gender}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="text-[12.5px] font-medium text-ink">
                        {test.testName}
                      </p>
                      <p className="mt-0.5 truncate text-[10.5px] text-muted">
                        {test.categoryLabel} · {test.sampleTypeLabel}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge
                        tone={labPriorityTone(test.priority)}
                        className="text-[9px]"
                      >
                        {test.priorityLabel}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <DoctorAvatar
                          name={test.doctor.fullName}
                          src={test.doctor.avatarUrl}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="text-[12.5px] font-medium text-ink">
                            {test.doctor.fullName}
                          </p>
                          <p className="mt-0.5 truncate text-[10.5px] text-muted">
                            {test.doctor.specialization}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="text-[12px] text-muted">
                        {formatDate(test.createdAt)}
                      </p>
                      <p className="mt-0.5 text-[10.5px] text-subtle">
                        {formatTime(test.createdAt)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge
                        tone={labStatusTone(test.status)}
                        className="text-[9px]"
                      >
                        {test.statusLabel}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 pr-6 text-right">
                      <Link
                        href={`/laboratory/${test.id}`}
                        aria-label={`Open ${test.testName} for ${test.patient.fullName}`}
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
            {result.items.map((test) => (
              <li key={test.id}>
                <Link
                  href={`/laboratory/${test.id}`}
                  className="block px-4 py-4 transition-colors hover:bg-brand-50/40"
                >
                  <div className="flex items-center gap-3">
                    <PatientAvatar
                      name={test.patient.fullName}
                      src={test.patient.photoUrl}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-semibold text-ink">
                        {test.testName}
                      </p>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        <PatientAvatar
                          name={test.patient.fullName}
                          src={test.patient.photoUrl}
                          size="xs"
                          className="h-3.5 w-3.5 text-[6px]"
                        />
                        <p className="truncate text-[11.5px] text-muted">
                          {test.patient.fullName}
                        </p>
                        <DoctorAvatar
                          name={test.doctor.fullName}
                          src={test.doctor.avatarUrl}
                          size="xs"
                          className="h-3.5 w-3.5 text-[6px]"
                        />
                        <p className="truncate text-[11.5px] text-muted">
                          {test.doctor.fullName}
                        </p>
                      </div>
                    </div>
                    <Badge
                      tone={labStatusTone(test.status)}
                      className="shrink-0 text-[8.5px]"
                    >
                      {test.statusLabel}
                    </Badge>
                  </div>

                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 pl-[48px] text-[11.5px]">
                    <div className="min-w-0">
                      <dt className="text-subtle">Priority</dt>
                      <dd className="mt-0.5 truncate text-muted">
                        {test.priorityLabel}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-subtle">Requested</dt>
                      <dd className="mt-0.5 truncate text-muted">
                        {formatDate(test.createdAt)}
                      </dd>
                    </div>
                  </dl>
                </Link>
              </li>
            ))}
          </ul>
        </div>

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
              onClick={() => applyQuery({ ...queryRef.current, page: query.page + 1 })}
              disabled={meta.page >= meta.totalPages || updating}
              className="h-8"
            >
              Next
              <AppIcon name="arrowRight" className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <SectionPage
      title="Laboratory"
      description="Every laboratory order, current and past. Search by patient, test or clinician, follow the sample through the bench and open an order to record or release a result."
      actions={actions}
      tabs={labTabs(canConfigure)}
    >
      {content}

      {orderOpen ? (
        <LabOrderDialog
          open={orderOpen}
          onClose={() => setOrderOpen(false)}
          onSuccess={handleCreated}
        />
      ) : null}

      <p className="mt-4 text-[11px] text-subtle">
        Orders are retained after a result is released for clinical history and
        audit.
      </p>
    </SectionPage>
  );
}

function DirectorySkeleton() {
  return (
    <div aria-busy="true">
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line px-4 py-3.5 sm:px-5 lg:flex-row">
          <Skeleton className="h-9 flex-1" />
          <div className="flex gap-2.5">
            <Skeleton className="h-9 w-28" />
            <Skeleton className="h-9 w-28" />
            <Skeleton className="h-9 w-28" />
          </div>
        </div>

        <div className="divide-y divide-line">
          {Array.from({ length: 7 }).map((_, index) => (
            <div key={index} className="flex items-center gap-4 px-4 py-4 sm:px-6">
              <Skeleton className="h-8 w-8 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3.5 w-48 max-w-[55%]" />
                <Skeleton className="h-3 w-32 max-w-[38%]" />
              </div>
              <Skeleton className="hidden h-3.5 w-32 lg:block" />
              <Skeleton className="h-5 w-20 rounded-full" />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
