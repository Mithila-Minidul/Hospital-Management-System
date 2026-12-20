"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AdmitPatientModal } from "@/components/admissions/admit-patient-modal";
import {
  admissionStatusTone,
  admissionTabs,
} from "@/components/admissions/admission-utils";
import { AppIcon } from "@/components/app-icon";
import { DoctorAvatar } from "@/components/staff/doctor-avatar";
import { PatientAvatar } from "@/components/patients/patient-avatar";
import { SectionPage } from "@/components/section-page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, inputClassName } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppSession } from "@/lib/app-session";
import {
  admissionsRequest,
  wardsRequest,
  type AdmissionListResult,
  type AdmissionStatus,
  type AdmissionDetail,
  type WardSummary,
} from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDate, formatNumber, formatTime } from "@/lib/format";
import { hasAnyPermission } from "@/lib/permissions";

const PAGE_SIZE = 12;

const SORT_OPTIONS = [
  { value: "admissionDate:desc", label: "Newest admission" },
  { value: "admissionDate:asc", label: "Oldest admission" },
  { value: "createdAt:desc", label: "Recently recorded" },
] as const;

type SortValue = (typeof SORT_OPTIONS)[number]["value"];
type Status = "loading" | "ready" | "error";

type Query = {
  search: string;
  status: AdmissionStatus | "";
  wardId: string;
  sort: SortValue;
  page: number;
};

const DEFAULT_QUERY: Query = {
  search: "",
  status: "",
  wardId: "",
  sort: "admissionDate:desc",
  page: 1,
};

export function AdmissionDirectory() {
  const router = useRouter();
  const user = useAppSession();
  const canManage = hasAnyPermission(user.permissions, ["admissions:manage"]);
  const canConfigure = hasAnyPermission(user.permissions, ["admissions:configure"]);

  const [result, setResult] = useState<AdmissionListResult | null>(null);
  const [wards, setWards] = useState<WardSummary[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [updating, setUpdating] = useState(false);
  const [updateError, setUpdateError] = useState(false);
  const [query, setQuery] = useState<Query>(DEFAULT_QUERY);
  const [searchInput, setSearchInput] = useState("");
  const [admitOpen, setAdmitOpen] = useState(false);

  const resultRef = useRef<AdmissionListResult | null>(null);
  const queryRef = useRef<Query>(DEFAULT_QUERY);
  const requestId = useRef(0);

  const fetchAdmissions = useCallback(async (next: Query) => {
    const id = ++requestId.current;
    const [sortBy, sortOrder] = next.sort.split(":");

    try {
      const data = await admissionsRequest({
        page: next.page,
        pageSize: PAGE_SIZE,
        search: next.search,
        status: next.status || undefined,
        wardId: next.wardId || undefined,
        sortBy: sortBy === "createdAt" ? "createdAt" : "admissionDate",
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

  const loadWards = useCallback(async () => {
    try {
      const data = await wardsRequest();
      setWards(data.items);
    } catch {
      setWards([]);
    }
  }, []);

  const applyQuery = useCallback(
    (next: Query) => {
      queryRef.current = next;
      setQuery(next);
      if (resultRef.current) setUpdating(true);
      setUpdateError(false);
      void fetchAdmissions(next);
    },
    [fetchAdmissions],
  );

  useEffect(() => {
    void fetchAdmissions(queryRef.current);
    void loadWards();
  }, [fetchAdmissions, loadWards]);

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
    query.wardId.length > 0 ||
    query.sort !== DEFAULT_QUERY.sort;

  function resetFilters() {
    setSearchInput("");
    applyQuery(DEFAULT_QUERY);
  }

  const actions = (
    <>
      {result ? (
        <Badge tone="neutral" className="h-9 px-3 text-[10px]">
          {formatNumber(result.meta.total)}{" "}
          {result.meta.total === 1 ? "admission" : "admissions"}
        </Badge>
      ) : null}
      {canManage ? (
        <Button onClick={() => setAdmitOpen(true)} className="h-9 px-3.5">
          <AppIcon name="plus" className="h-4 w-4" />
          Admit patient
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
          title="We couldn't load the admission list"
          description="The admissions service did not respond. Check that the backend is running, then try again."
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setStatus("loading");
                void fetchAdmissions(queryRef.current);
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
          icon={<AppIcon name="admissions" className="h-5 w-5" />}
          title={
            hasFilters
              ? "No admissions match these filters"
              : "No admissions recorded yet"
          }
          description={
            hasFilters
              ? "Try a different search, ward or status, or reset the filters."
              : "Admit the first patient to start tracking inpatient stays."
          }
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={resetFilters}>
                Reset filters
              </Button>
            ) : canManage ? (
              <Button onClick={() => setAdmitOpen(true)} className="h-9">
                <AppIcon name="plus" className="h-4 w-4" />
                Admit patient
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
            <label htmlFor="admission-search" className="sr-only">
              Search admissions
            </label>
            <Input
              id="admission-search"
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search by patient, room, bed or doctor"
              className="h-9 pl-9"
              autoComplete="off"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center">
            <div className="relative">
              <label htmlFor="admission-status" className="sr-only">
                Filter by status
              </label>
              <select
                id="admission-status"
                value={query.status}
                onChange={(event) =>
                  applyQuery({
                    ...queryRef.current,
                    status: event.target.value as AdmissionStatus | "",
                    page: 1,
                  })
                }
                className={cn(inputClassName, "h-9 appearance-none pr-8 text-[12.5px]")}
              >
                <option value="">All statuses</option>
                <option value="ADMITTED">Admitted</option>
                <option value="DISCHARGED">Discharged</option>
              </select>
              <AppIcon
                name="chevronDown"
                className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-subtle"
              />
            </div>

            <div className="relative">
              <label htmlFor="admission-ward" className="sr-only">
                Filter by ward
              </label>
              <select
                id="admission-ward"
                value={query.wardId}
                onChange={(event) =>
                  applyQuery({
                    ...queryRef.current,
                    wardId: event.target.value,
                    page: 1,
                  })
                }
                className={cn(inputClassName, "h-9 appearance-none pr-8 text-[12.5px]")}
              >
                <option value="">All wards</option>
                {wards.map((ward) => (
                  <option key={ward.id} value={ward.id}>
                    {ward.name}
                  </option>
                ))}
              </select>
              <AppIcon
                name="chevronDown"
                className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-subtle"
              />
            </div>

            <div className="relative">
              <label htmlFor="admission-sort" className="sr-only">
                Sort admissions
              </label>
              <select
                id="admission-sort"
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
              aria-label="Refresh admissions"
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
            <table className="w-full min-w-[920px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line bg-slate-50/70">
                  {[
                    "Patient",
                    "Location",
                    "Doctor",
                    "Admitted",
                    "Stay",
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
                {result.items.map((admission) => (
                  <tr
                    key={admission.id}
                    className="group transition-colors hover:bg-brand-50/40"
                  >
                    <td className="px-4 py-3.5 pl-6">
                      <div className="flex items-center gap-2.5">
                        <PatientAvatar
                          name={admission.patient.fullName}
                          src={admission.patient.photoUrl}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <Link
                            href={`/patients/${admission.patient.id}`}
                            className="block truncate text-[13px] font-semibold text-ink transition-colors group-hover:text-brand-800"
                          >
                            {admission.patient.fullName}
                          </Link>
                          <p className="mt-0.5 truncate text-[10.5px] text-subtle">
                            {admission.patient.age} yrs · {admission.patient.gender}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="text-[12.5px] font-medium text-ink">
                        {admission.roomNumber}
                      </p>
                      <p className="mt-0.5 truncate text-[10.5px] text-muted">
                        {admission.ward?.typeLabel ?? "Ward not recorded"}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      {admission.doctor ? (
                        <div className="flex items-center gap-2.5">
                          <DoctorAvatar
                            name={admission.doctor.fullName}
                            src={admission.doctor.avatarUrl}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="text-[12.5px] font-medium text-ink">
                              {admission.doctor.fullName}
                            </p>
                            <p className="mt-0.5 truncate text-[10.5px] text-muted">
                              {admission.doctor.specialization}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <span className="text-[12px] text-subtle">Unassigned</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="text-[12px] text-muted">
                        {formatDate(admission.admissionDate)}
                      </p>
                      <p className="mt-0.5 text-[10.5px] text-subtle">
                        {formatTime(admission.admissionDate)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="text-[12px] text-muted">
                        {admission.stayDays} day{admission.stayDays === 1 ? "" : "s"}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge
                        tone={admissionStatusTone(admission.status)}
                        className="text-[9.5px]"
                      >
                        {admission.statusLabel}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 pr-6 text-right">
                      <Link
                        href={`/admissions/${admission.id}`}
                        aria-label={`Open ${admission.patient.fullName}`}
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
            {result.items.map((admission) => (
              <li key={admission.id}>
                <Link
                  href={`/admissions/${admission.id}`}
                  className="block px-4 py-4 transition-colors hover:bg-brand-50/40"
                >
                  <div className="flex items-center gap-3">
                    <PatientAvatar
                      name={admission.patient.fullName}
                      src={admission.patient.photoUrl}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-semibold text-ink">
                        {admission.patient.fullName}
                      </p>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-muted">
                        <span className="truncate">
                          {admission.roomNumber} ·{" "}
                          {admission.doctor?.fullName ?? "Unassigned"}
                        </span>
                        {admission.doctor ? (
                          <DoctorAvatar
                            name={admission.doctor.fullName}
                            src={admission.doctor.avatarUrl}
                            size="xs"
                            className="h-3.5 w-3.5 text-[6px]"
                          />
                        ) : null}
                      </div>
                    </div>
                    <Badge
                      tone={admissionStatusTone(admission.status)}
                      className="shrink-0 text-[9px]"
                    >
                      {admission.statusLabel}
                    </Badge>
                  </div>

                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 pl-[48px] text-[11.5px]">
                    <div className="min-w-0">
                      <dt className="text-subtle">Admitted</dt>
                      <dd className="mt-0.5 truncate text-muted">
                        {formatDate(admission.admissionDate)}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-subtle">Stay</dt>
                      <dd className="mt-0.5 truncate text-muted">
                        {admission.stayDays} day{admission.stayDays === 1 ? "" : "s"}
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
      title="Admissions"
      description="Every inpatient stay, current and past. Search the admission book, review locations and open a stay for transfers, observations and discharge."
      actions={actions}
      tabs={admissionTabs(canConfigure)}
    >
      {content}

      {admitOpen ? (
        <AdmitPatientModal
          open={admitOpen}
          onClose={() => setAdmitOpen(false)}
          wards={wards}
          onSuccess={(admission: AdmissionDetail) => {
            setAdmitOpen(false);
            router.push(`/admissions/${admission.id}`);
          }}
        />
      ) : null}

      <p className="mt-4 text-[11px] text-subtle">
        Admission records are retained after discharge for clinical history and billing.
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
            <Skeleton className="h-9 w-32" />
            <Skeleton className="h-9 w-32" />
            <Skeleton className="h-9 w-32" />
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
              <Skeleton className="h-5 w-16 rounded-full" />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
