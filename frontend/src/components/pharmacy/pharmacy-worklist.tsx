"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppIcon } from "@/components/app-icon";
import { DoctorAvatar } from "@/components/staff/doctor-avatar";
import { PatientAvatar } from "@/components/patients/patient-avatar";
import {
  AddMedicineDialog,
  AdjustStockDialog,
  DispensePrescriptionDialog,
  MedicineDetailDialog,
} from "@/components/pharmacy/pharmacy-dialogs";
import {
  DISPENSE_STAGES,
  formatElapsed,
  formatShortDate,
  pharmacyTabs,
  stockStatusTone,
} from "@/components/pharmacy/pharmacy-utils";
import { SectionPage } from "@/components/section-page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppSession } from "@/lib/app-session";
import {
  medicineRequest,
  type Medicine,
  type MedicineDetail,
  type MedicineSummary,
  type Prescription,
  type PrescriptionWorklist,
  pharmacySummaryRequest,
  pharmacyWorklistRequest,
} from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatCurrency, formatNumber } from "@/lib/format";
import { hasAnyPermission } from "@/lib/permissions";

type Status = "loading" | "ready" | "error";

export function PharmacyWorklistView() {
  const router = useRouter();
  const user = useAppSession();
  const canManage = hasAnyPermission(user.permissions, ["pharmacy:manage"]);
  const canDispense = hasAnyPermission(user.permissions, ["pharmacy:dispense"]);

  const [board, setBoard] = useState<PrescriptionWorklist | null>(null);
  const [summary, setSummary] = useState<MedicineSummary | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState(false);
  const [addMedicineOpen, setAddMedicineOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedMedicine, setSelectedMedicine] =
    useState<MedicineDetail | null>(null);
  const [adjustStockOpen, setAdjustStockOpen] = useState(false);
  const [adjustStockMedicine, setAdjustStockMedicine] = useState<Medicine | null>(
    null,
  );
  const [dispenseOpen, setDispenseOpen] = useState(false);
  const [dispensePrescription, setDispensePrescription] = useState<
    Prescription | null
  >(null);

  const boardRef = useRef<PrescriptionWorklist | null>(null);
  const requestId = useRef(0);

  const load = useCallback(() => {
    const id = ++requestId.current;

    return Promise.all([
      pharmacyWorklistRequest(),
      pharmacySummaryRequest(),
    ])
      .then(([worklist, summaryData]) => {
        if (id !== requestId.current) return;

        boardRef.current = worklist;
        setBoard(worklist);
        setSummary(summaryData);
        setStatus("ready");
        setRefreshError(false);
      })
      .catch(() => {
        if (id !== requestId.current) return;

        if (boardRef.current) {
          setRefreshError(true);
        } else {
          setStatus("error");
        }
      })
      .finally(() => {
        if (id === requestId.current) setRefreshing(false);
      });
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function handleMedicineCreated() {
    setAddMedicineOpen(false);
    void load();
  }

  function handleStockAdjusted() {
    setAdjustStockOpen(false);
    void load();
  }

  function handleDispensed() {
    setDispenseOpen(false);
    void load();
  }

  async function handleViewMedicine(medicine: Medicine) {
    setSelectedMedicine(null);
    setDetailOpen(true);
    try {
      setSelectedMedicine(await medicineRequest(medicine.id));
    } catch {
      setSelectedMedicine({ ...medicine, movements: [] });
    }
  }

  function handleAdjustStock(medicine: Medicine) {
    setAdjustStockMedicine(medicine);
    setAdjustStockOpen(true);
  }

  function handleDispense(prescription: Prescription) {
    setDispensePrescription(prescription);
    setDispenseOpen(true);
  }

  const actions = (
    <>
      {summary ? (
        <Badge tone="brand" className="h-9 px-3 text-[10px]">
          {formatNumber(summary.activeMedicines)} active medicines
        </Badge>
      ) : null}
      {canManage ? (
        <Button
          onClick={() => setAddMedicineOpen(true)}
          className="h-9 px-3.5"
        >
          <AppIcon name="plus" className="h-4 w-4" />
          Add medicine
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
    content = <WorklistSkeleton />;
  } else if (status === "error" || !board) {
    content = (
      <Card className="p-5 sm:p-6">
        <EmptyState
          icon={<AppIcon name="alert" className="h-5 w-5" />}
          title="We couldn't load the pharmacy worklist"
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
    const worklistSummary = board.summary;

    content = (
      <>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            icon="pharmacy"
            label="Active medicines"
            value={formatNumber(worklistSummary.activeMedicines)}
            detail={`${formatNumber(worklistSummary.lowStock)} low stock`}
          />
          <StatCard
            icon="alert"
            label="Critical alerts"
            value={
              formatNumber(
                worklistSummary.criticalStock + worklistSummary.outOfStock,
              )
            }
            detail={`${formatNumber(worklistSummary.expired)} expired`}
          />
          <StatCard
            icon="clock"
            label="Awaiting dispensing"
            value={formatNumber(worklistSummary.pendingPrescriptions)}
            detail="Prescriptions in the queue"
          />
          <StatCard
            icon="check"
            label="Dispensed today"
            value={formatNumber(worklistSummary.dispensedToday)}
            detail="Completed prescriptions"
          />
        </div>

        <div className="mt-5 flex items-center justify-end">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setRefreshing(true);
              void load();
            }}
            disabled={refreshing}
            className="h-8"
          >
            <AppIcon
              name="refresh"
              className={cn("h-3.5 w-3.5", refreshing && "animate-spin")}
            />
            Refresh
          </Button>
        </div>

        {refreshError ? (
          <p
            role="status"
            className="mt-3 rounded-lg border border-amber-200 bg-warning-soft px-3 py-2 text-[12px] text-warning"
          >
            Could not refresh the worklist — showing the last known state.
          </p>
        ) : null}

        <div
          aria-busy={refreshing}
          className={cn(
            "mt-4 grid gap-4 transition-opacity duration-200 lg:grid-cols-2",
            refreshing && "opacity-60",
          )}
        >
          {DISPENSE_STAGES.map((stage) => {
            const items =
              stage.status === "DISPENSED" ? board.dispensed : board.queue;

            return (
              <section
                key={stage.status}
                aria-label={stage.label}
                className="flex min-w-0 flex-col"
              >
                <header className="rounded-t-xl border border-line border-b-0 bg-slate-50/70 px-4 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink">
                      {stage.label}
                    </h2>
                    <Badge
                      tone={stage.status === "DISPENSED" ? "success" : "brand"}
                      className="text-[9px]"
                    >
                      {items.length}
                    </Badge>
                  </div>
                  <p className="mt-1 text-[10.5px] leading-4 text-muted">
                    {stage.description}
                  </p>
                </header>

                <div className="flex-1 space-y-2.5 rounded-b-xl border border-line bg-surface p-3">
                  {items.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-line-strong px-3 py-6 text-center text-[11px] text-subtle">
                      {stage.status === "DISPENSED"
                        ? "No prescriptions dispensed today yet."
                        : "No prescriptions awaiting dispensing."}
                    </p>
                  ) : (
                    items.map((rx) => (
                      <PrescriptionCard
                        key={rx.id}
                        prescription={rx}
                        canDispense={canDispense}
                        onDispense={handleDispense}
                        onViewMedicine={handleViewMedicine}
                      />
                    ))
                  )}
                </div>
              </section>
            );
          })}
        </div>

        {board.alerts.length > 0 ? (
          <Card className="mt-4 overflow-hidden">
            <div className="border-b border-line px-5 py-4">
              <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
                Stock alerts
              </h2>
              <p className="mt-1 text-[12px] text-muted">
                Medicines requiring attention.
              </p>
            </div>
            <ul className="divide-y divide-line">
              {board.alerts.map((alert) => (
                <li key={alert.id}>
                  <div className="flex items-center gap-3 px-5 py-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-700">
                      <AppIcon name="pharmacy" className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold text-ink">
                        {alert.name}
                      </p>
                      <p className="mt-0.5 truncate text-[11.5px] text-muted">
                        {alert.stockQuantity} {alert.unit} ·{" "}
                        {alert.stockStatusLabel} · Expires{" "}
                        {formatShortDate(alert.expiryDate)}
                      </p>
                    </div>
                    <Badge
                      tone={stockStatusTone(alert.stockStatus)}
                      className="shrink-0 text-[9.5px]"
                    >
                      {alert.stockStatusLabel}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        ) : null}

        <p className="mt-4 text-[11px] text-subtle">
          Prescriptions move from awaiting dispensing to dispensed. Each dispense
          decrements stock and records a stock movement. Alerts flag expired,
          out-of-stock, critical, expiring and low-stock medicines.
        </p>
      </>
    );
  }

  return (
    <SectionPage
      title="Pharmacy"
      description="Live pharmacy worklist for medicine inventory, dispensing prescriptions and expiry alerts. Manage stock, dispense prescriptions and monitor low stock and expiry dates."
      actions={actions}
      tabs={pharmacyTabs(canManage, canDispense)}
    >
      {content}

      {addMedicineOpen ? (
        <AddMedicineDialog
          open={addMedicineOpen}
          onClose={() => setAddMedicineOpen(false)}
          onSuccess={handleMedicineCreated}
        />
      ) : null}

      {detailOpen ? (
        <MedicineDetailDialog
          open={detailOpen}
          medicine={selectedMedicine}
          onClose={() => {
            setDetailOpen(false);
            setSelectedMedicine(null);
          }}
        />
      ) : null}

      {adjustStockOpen ? (
        <AdjustStockDialog
          open={adjustStockOpen}
          medicine={adjustStockMedicine}
          onClose={() => {
            setAdjustStockOpen(false);
            setAdjustStockMedicine(null);
          }}
          onSuccess={handleStockAdjusted}
        />
      ) : null}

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
    </SectionPage>
  );
}

function PrescriptionCard({
  prescription,
  canDispense,
  onDispense,
  onViewMedicine,
}: {
  prescription: Prescription;
  canDispense: boolean;
  onDispense: (rx: Prescription) => void;
  onViewMedicine: (medicine: Medicine) => void;
}) {
  return (
    <Link
      href={`/pharmacy/prescriptions/${prescription.id}`}
      className="group block rounded-lg border border-line bg-surface px-3 py-2.5 transition-all duration-150 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-card"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2">
          <PatientAvatar
            name={prescription.patient.fullName}
            src={prescription.patient.photoUrl}
            size="sm"
            className="h-7 w-7 text-[9px]"
          />
          <span className="min-w-0">
            <span className="block truncate text-[12px] font-semibold text-ink group-hover:text-brand-800">
              {prescription.patient.fullName}
            </span>
            <span className="mt-0.5 block truncate text-[10px] text-subtle">
              {prescription.patient.age} yrs ·{" "}
              {prescription.patient.gender}
            </span>
          </span>
        </span>

        <Badge tone="brand" className="shrink-0 px-1.5 text-[8px]">
          #{prescription.id.slice(-6).toUpperCase()}
        </Badge>
      </div>

      <p className="mt-2 truncate text-[12.5px] font-medium text-ink">
        {prescription.itemCount} item(s) · {formatCurrency(prescription.total)}
      </p>
      <div className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-muted">
        <DoctorAvatar
          name={prescription.doctor.fullName}
          src={prescription.doctor.avatarUrl}
          size="xs"
          className="h-3.5 w-3.5 text-[6px]"
        />
        <span className="truncate">
          Dr {prescription.doctor.fullName} · {prescription.doctor.department}
        </span>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2 border-t border-line pt-1.5">
        <span className="inline-flex items-center gap-1 text-[10px] text-subtle">
          <AppIcon
            name={prescription.dispensedAt ? "check" : "clock"}
            className="h-3 w-3"
          />
          {prescription.dispensedAt
            ? `Dispensed ${formatTime(prescription.dispensedAt)}`
            : formatElapsed(prescription.createdAt)}
        </span>
        <div className="flex items-center gap-1.5">
          {canDispense && prescription.status === "PENDING" ? (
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
          ) : null}
          <span className="inline-flex items-center gap-0.5 text-[9.5px] font-medium text-brand-700 opacity-0 transition-opacity group-hover:opacity-100">
            Open
            <AppIcon name="chevronRight" className="h-3 w-3" />
          </span>
        </div>
      </div>
    </Link>
  );
}

function StatCard({
  icon,
  label,
  value,
  detail,
}: {
  icon: "pharmacy" | "alert" | "clock" | "check";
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

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function WorklistSkeleton() {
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

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        {Array.from({ length: 2 }).map((_, index) => (
          <div key={index}>
            <Skeleton className="h-14 rounded-t-xl" />
            <div className="space-y-2.5 rounded-b-xl border border-t-0 border-line p-3">
              {Array.from({ length: 3 }).map((__, card) => (
                <Skeleton key={card} className="h-24 rounded-lg" />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}