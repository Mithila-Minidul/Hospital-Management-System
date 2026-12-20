"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AppIcon } from "@/components/app-icon";
import { DoctorAvatar } from "@/components/staff/doctor-avatar";
import { PatientAvatar } from "@/components/patients/patient-avatar";
import {
  DispensePrescriptionDialog,
  CancelPrescriptionDialog,
} from "@/components/pharmacy/pharmacy-dialogs";
import {
  PRESCRIPTION_STATUS_OPTIONS,
  formatElapsed,
  formatShortDate,
  pharmacyTabs,
  prescriptionStatusTone,
} from "@/components/pharmacy/pharmacy-utils";
import { SectionPage } from "@/components/section-page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppSession } from "@/lib/app-session";
import {
  type Prescription,
  type PrescriptionListQuery,
  type PrescriptionListResult,
  prescriptionsRequest,
} from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatCurrency, formatNumber } from "@/lib/format";
import { hasAnyPermission } from "@/lib/permissions";

type Status = "loading" | "ready" | "error";

export function PharmacyPrescriptionsView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const user = useAppSession();
  const canDispense = hasAnyPermission(user.permissions, ["pharmacy:dispense"]);

  const [result, setResult] = useState<PrescriptionListResult | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState(false);
  const [dispenseOpen, setDispenseOpen] = useState(false);
  const [dispensePrescription, setDispensePrescription] = useState<
    Prescription | null
  >(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelPrescription, setCancelPrescription] = useState<
    Prescription | null
  >(null);

  const searchParamsString = searchParams.toString();
  const query = useMemo<PrescriptionListQuery>(() => {
    const params = new URLSearchParams(searchParamsString);
    return {
      page: Number(params.get("page")) || 1,
      pageSize: 20,
      search: params.get("search") || undefined,
      status:
        (params.get("status") as PrescriptionListQuery["status"]) ||
        undefined,
      patientId: params.get("patientId") || undefined,
      doctorId: params.get("doctorId") || undefined,
      sortBy:
        (params.get("sortBy") as PrescriptionListQuery["sortBy"]) ||
        "createdAt",
      sortOrder:
        (params.get("sortOrder") as "asc" | "desc") || "desc",
    };
  }, [searchParamsString]);

  const requestId = useRef(0);

  const load = useCallback(() => {
    const id = ++requestId.current;

    return prescriptionsRequest(query)
      .then((data) => {
        if (id !== requestId.current) return;

        setResult(data);
        setStatus("ready");
        setRefreshError(false);
      })
      .catch(() => {
        if (id !== requestId.current) return;

        if (result) {
          setRefreshError(true);
        } else {
          setStatus("error");
        }
      })
      .finally(() => {
        if (id === requestId.current) setRefreshing(false);
      });
  }, [query]);

  useEffect(() => {
    void load();
  }, [load]);

  function handleDispensed() {
    setDispenseOpen(false);
    setDispensePrescription(null);
    void load();
  }

  function handleCancelled() {
    setCancelOpen(false);
    setCancelPrescription(null);
    void load();
  }

  function handleDispense(prescription: Prescription) {
    setDispensePrescription(prescription);
    setDispenseOpen(true);
  }

  function handleCancel(prescription: Prescription) {
    setCancelPrescription(prescription);
    setCancelOpen(true);
  }

  const actions = (
    <>
      {result ? (
        <Badge tone="brand" className="h-9 px-3 text-[10px]">
          {formatNumber(result.meta.total)} prescriptions
        </Badge>
      ) : null}
      {!canDispense ? (
        <Badge tone="neutral" className="h-8 px-3 text-[9px]">
          Read-only access
        </Badge>
      ) : null}
    </>
  );

  let content: ReactNode;

  if (status === "loading") {
    content = <PrescriptionsSkeleton />;
  } else if (status === "error" || !result) {
    content = (
      <Card className="p-5 sm:p-6">
        <EmptyState
          icon={<AppIcon name="alert" className="h-5 w-5" />}
          title="We couldn't load the prescriptions"
          description="The pharmacy service did not respond. Check that the backend is running, then try again."
          action={
            <Button variant="secondary" onClick={() => void load()}>
              Try again
            </Button>
          }
        />
      </Card>
    );
  } else {
    content = (
      <>
        <div className="flex flex-wrap items-center gap-2 border-b border-line pb-4">
          <div className="relative flex-1 min-w-[200px] max-w-[320px]">
            <AppIcon
              name="search"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle"
            />
            <input
              type="search"
              defaultValue={query.search ?? ""}
              onChange={(e) => {
                const params = new URLSearchParams(searchParams.toString());
                if (e.target.value) params.set("search", e.target.value);
                else params.delete("search");
                params.set("page", "1");
                router.push(`/pharmacy/prescriptions?${params.toString()}`);
              }}
              placeholder="Search prescriptions..."
              className="w-full pl-9 pr-4 py-2 text-[13px] rounded-lg border border-line bg-surface focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              aria-label="Search prescriptions"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <select
                defaultValue={query.status ?? ""}
                aria-label="Filter by status"
                onChange={(e) => {
                  const params = new URLSearchParams(searchParams.toString());
                  if (e.target.value) params.set("status", e.target.value);
                  else params.delete("status");
                  params.set("page", "1");
                  router.push(`/pharmacy/prescriptions?${params.toString()}`);
                }}
                className="px-3 py-2 text-[13px] rounded-lg border border-line bg-surface focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 appearance-none pr-8"
              >
                <option value="">All statuses</option>
                {PRESCRIPTION_STATUS_OPTIONS.map((option) => (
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
          </div>
        </div>

        {refreshError ? (
          <p
            role="status"
            className="mt-3 rounded-lg border border-amber-200 bg-warning-soft px-3 py-2 text-[12px] text-warning"
          >
            Could not refresh the list — showing the last known state.
          </p>
        ) : null}

        {result.items.length === 0 ? (
          <Card className="mt-4 p-5 sm:p-6">
            <EmptyState
              icon={<AppIcon name="records" className="h-5 w-5" />}
              title={query.search ? "No prescriptions match your search" : "No prescriptions found"}
              description={
                query.search
                  ? "Try adjusting your search or filters."
                  : "Prescriptions from medical records will appear here."
              }
            />
          </Card>
        ) : (
          <div className="mt-4 space-y-3">
            {result.items.map((rx) => (
              <PrescriptionRow
                key={rx.id}
                prescription={rx}
                canDispense={canDispense}
                onDispense={handleDispense}
                onCancel={handleCancel}
              />
            ))}
          </div>
        )}

        <Pagination
          currentPage={result.meta.page}
          total={result.meta.total}
          pageSize={result.meta.pageSize}
          onPageChange={(page) => {
            const params = new URLSearchParams(searchParams.toString());
            params.set("page", String(page));
            router.push(`/pharmacy/prescriptions?${params.toString()}`);
          }}
        />
      </>
    );
  }

  return (
    <SectionPage
      title="Pharmacy"
      description="Browse all prescriptions from medical records. Filter by status, search by patient or medicine, and dispense or cancel prescriptions."
      actions={actions}
      tabs={pharmacyTabs(
        hasAnyPermission(user.permissions, ["pharmacy:manage"]),
        canDispense,
      )}
    >
      {content}

      {dispenseOpen ? (
        <DispensePrescriptionDialog
          open={dispenseOpen}
          prescription={dispensePrescription}
          onClose={() => {
            setDispenseOpen(false);
            setDispensePrescription(null);
          }}
          onSuccess={handleDispensed}
        />
      ) : null}

      {cancelOpen ? (
        <CancelPrescriptionDialog
          open={cancelOpen}
          prescription={cancelPrescription}
          onClose={() => {
            setCancelOpen(false);
            setCancelPrescription(null);
          }}
          onSuccess={handleCancelled}
        />
      ) : null}
    </SectionPage>
  );
}

function PrescriptionRow({
  prescription,
  canDispense,
  onDispense,
  onCancel,
}: {
  prescription: Prescription;
  canDispense: boolean;
  onDispense: (rx: Prescription) => void;
  onCancel: (rx: Prescription) => void;
}) {
  return (
    <Link
      href={`/pharmacy/prescriptions/${prescription.id}`}
      className="group block rounded-lg border border-line bg-surface px-4 py-3 transition-all duration-150 hover:border-brand-300 hover:shadow-card"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <PatientAvatar
            name={prescription.patient.fullName}
            src={prescription.patient.photoUrl}
            size="sm"
          />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-ink">
              {prescription.patient.fullName}
            </p>
            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted">
              <span className="truncate">
                {prescription.patient.age} yrs · {prescription.patient.gender}
              </span>
              <DoctorAvatar
                name={prescription.doctor.fullName}
                src={prescription.doctor.avatarUrl}
                size="xs"
                className="h-3.5 w-3.5 text-[6px]"
              />
              <span className="truncate">Dr {prescription.doctor.fullName}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Badge
            tone={prescriptionStatusTone(prescription.status)}
            className="text-[9px]"
          >
            {prescription.statusLabel}
          </Badge>
          <span className="hidden text-[10px] text-subtle sm:block">
            #{prescription.id.slice(-8).toUpperCase()}
          </span>
        </div>
      </div>

      <p className="mt-2 truncate text-[12.5px] font-medium text-ink">
        {prescription.itemCount} item(s) · Total: {formatCurrency(prescription.total)}
      </p>

      <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-muted">
        <span>{prescription.doctor.department}</span>
        <span aria-hidden="true">·</span>
        <span>{formatElapsed(prescription.createdAt)}</span>
        {prescription.dispensedAt && (
          <>
            <span aria-hidden="true">·</span>
            <span>Dispensed {formatShortDate(prescription.dispensedAt)}</span>
          </>
        )}
        {prescription.cancelledAt && (
          <>
            <span aria-hidden="true">·</span>
            <span>Cancelled {formatShortDate(prescription.cancelledAt)}</span>
          </>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-2">
        <div className="flex flex-wrap items-center gap-2 text-[10px] text-muted">
          {prescription.items.slice(0, 3).map((item, index) => (
            <span key={item.id} className="truncate max-w-[160px]">
              {index > 0 && <span aria-hidden="true">, </span>}
              {item.medicineName} ({item.quantity} {item.unit})
            </span>
          ))}
          {prescription.items.length > 3 && (
            <span className="text-subtle">
              +{prescription.items.length - 3} more
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {canDispense && prescription.status === "PENDING" ? (
            <>
              <Button
                variant="primary"
                size="sm"
                onClick={(e) => {
                  e.preventDefault();
                  onDispense(prescription);
                }}
                className="h-8 px-2.5 text-[11px]"
              >
                Dispense
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={(e) => {
                  e.preventDefault();
                  onCancel(prescription);
                }}
                className="h-8 px-2.5 text-[11px] text-danger hover:bg-danger-soft"
              >
                Cancel
              </Button>
            </>
          ) : (
            <span className="inline-flex items-center gap-0.5 text-[9.5px] font-medium text-brand-700 opacity-0 transition-opacity group-hover:opacity-100">
              Open
              <AppIcon name="chevronRight" className="h-3 w-3" />
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}

function Pagination({
  currentPage,
  total,
  pageSize,
  onPageChange,
}: {
  currentPage: number;
  total: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}) {
  const first = total === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const last = Math.min(currentPage * pageSize, total);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-[11.5px] text-subtle" aria-live="polite">
        Showing{" "}
        <span className="font-medium text-ink">
          {formatNumber(first)}–{formatNumber(last)}
        </span>{" "}
        of {formatNumber(total)}
      </p>

      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1}
          className="h-8"
        >
          <AppIcon name="arrowLeft" className="h-3.5 w-3.5" />
          Previous
        </Button>
        <span className="px-1 text-[11.5px] text-muted">
          Page {formatNumber(currentPage)} of {formatNumber(pageCount)}
        </span>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= pageCount}
          className="h-8"
        >
          Next
          <AppIcon name="arrowRight" className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

function PrescriptionsSkeleton() {
  return (
    <div aria-busy="true">
      <div className="flex flex-wrap items-center gap-2 border-b border-line pb-4">
        <Skeleton className="flex-1 min-w-[200px] max-w-[320px] h-10 rounded-lg" />
        <Skeleton className="h-10 w-32 rounded-lg" />
      </div>

      <div className="mt-4 space-y-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="block rounded-lg border border-line bg-surface px-4 py-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <Skeleton className="h-9 w-9 rounded-full" />
                <div className="space-y-1 min-w-0">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-3 w-32" />
                </div>
              </div>
              <Skeleton className="h-6 w-20 rounded" />
            </div>
            <Skeleton className="mt-2 h-4 w-48" />
            <Skeleton className="mt-1 h-3 w-40" />
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-2">
              <Skeleton className="h-3 w-48" />
              <div className="flex gap-1.5">
                <Skeleton className="h-8 w-20 rounded" />
                <Skeleton className="h-8 w-16 rounded" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}