"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { AppIcon } from "@/components/app-icon";
import { Avatar } from "@/components/ui/avatar";
import { DispensePrescriptionDialog } from "@/components/pharmacy/pharmacy-dialogs";
import {
  formatElapsed,
  formatShortDate,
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
  type PrescriptionItem,
  prescriptionRequest,
} from "@/lib/api";
import { formatCurrency } from "@/lib/format";
import { hasAnyPermission } from "@/lib/permissions";

type Status = "loading" | "ready" | "error";

export function PharmacyPrescriptionDetailView({ id }: { id: string }) {
  const user = useAppSession();
  const canDispense = hasAnyPermission(user.permissions, ["pharmacy:dispense"]);

  const [prescription, setPrescription] = useState<Prescription | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [refreshError, setRefreshError] = useState(false);
  const [dispenseOpen, setDispenseOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const hasPrescription = useRef(false);

  useEffect(() => {
    let active = true;

    prescriptionRequest(id)
      .then((data) => {
        if (!active) return;
        hasPrescription.current = true;
        setPrescription(data);
        setStatus("ready");
        setRefreshError(false);
      })
      .catch(() => {
        if (!active) return;
        if (hasPrescription.current) {
          setRefreshError(true);
        } else {
          setStatus("error");
        }
      });

    return () => {
      active = false;
    };
  }, [id, reloadKey]);

  function reload(showLoading: boolean) {
    if (showLoading) setStatus("loading");
    setReloadKey((key) => key + 1);
  }

  function handleDispensed() {
    setDispenseOpen(false);
    reload(false);
  }

  function handleDispense() {
    if (!prescription) return;
    setDispenseOpen(true);
  }

  const actions = (
    <>
      {prescription ? (
        <Badge
          tone={prescriptionStatusTone(prescription.status)}
          className="h-9 px-3 text-[10px]"
        >
          {prescription.statusLabel}
        </Badge>
      ) : null}
      {canDispense && prescription?.status === "PENDING" ? (
        <Button onClick={handleDispense} className="h-9 px-3.5">
          <AppIcon name="pharmacy" className="h-4 w-4" />
          Dispense
        </Button>
      ) : prescription?.status !== "PENDING" ? (
        <Badge tone="neutral" className="h-8 px-3 text-[9px]">
          Cannot dispense
        </Badge>
      ) : (
        <Badge tone="neutral" className="h-8 px-3 text-[9px]">
          Read-only access
        </Badge>
      )}
    </>
  );

  let content: ReactNode;

  if (status === "loading") {
    content = <DetailSkeleton />;
  } else if (status === "error" || !prescription) {
    content = (
      <Card className="p-5 sm:p-6">
        <EmptyState
          icon={<AppIcon name="alert" className="h-5 w-5" />}
          title="We couldn't load this prescription"
          description="The prescription could not be found or the pharmacy service did not respond."
          action={
            <Button variant="secondary" onClick={() => reload(true)}>
              Try again
            </Button>
          }
        />
      </Card>
    );
  } else {
    content = (
      <>
        {refreshError ? (
          <p
            role="status"
            className="mb-4 rounded-lg border border-amber-200 bg-warning-soft px-3 py-2 text-[12px] text-warning"
          >
            Could not refresh the prescription — showing the last known state.
          </p>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <DetailStat
            icon="user"
            label="Patient"
            value={prescription.patient.fullName}
            detail={`${prescription.patient.age} yrs · ${prescription.patient.gender}`}
            avatarName={prescription.patient.fullName}
            avatarSrc={prescription.patient.photoUrl}
          />
          <DetailStat
            icon="user"
            label="Prescriber"
            value={prescription.doctor.fullName}
            detail={`${prescription.doctor.specialization} · ${prescription.doctor.department}`}
            avatarName={prescription.doctor.fullName}
            avatarSrc={prescription.doctor.avatarUrl}
          />
          <DetailStat
            icon="calendar"
            label="Prescribed"
            value={formatShortDate(prescription.createdAt)}
            detail={formatElapsed(prescription.createdAt)}
          />
          {prescription.dispensedAt ? (
            <DetailStat
              icon="check"
              label="Dispensed"
              value={formatShortDate(prescription.dispensedAt)}
              detail={`By ${prescription.dispensedBy ?? "—"}`}
              avatarName={prescription.dispensedBy ?? "Pharmacist"}
              avatarSrc={prescription.dispensedByAvatarUrl}
            />
          ) : prescription.cancelledAt ? (
            <DetailStat
              icon="alert"
              label="Cancelled"
              value={formatShortDate(prescription.cancelledAt)}
              detail={prescription.cancelReason ?? "No reason given"}
            />
          ) : (
            <DetailStat
              icon="clock"
              label="Awaiting dispensing"
              value="—"
              detail={`Created ${formatElapsed(prescription.createdAt)}`}
            />
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-4 text-[11px] text-muted">
          <span>Record: {prescription.record.diagnosis}</span>
          {prescription.notes && (
            <span>Notes: {prescription.notes}</span>
          )}
        </div>

        <Card className="mt-5 overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div>
              <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
                Prescription items
              </h2>
              <p className="mt-1 text-[12px] text-muted">
                {prescription.itemCount} item(s) · Total quantity:{" "}
                {prescription.totalQuantity} · Total: {formatCurrency(prescription.total)}
              </p>
            </div>
          </div>

          <ul className="divide-y divide-line">
            {prescription.items.map((item) => (
              <PrescriptionItemRow
                key={item.id}
                item={item}
                onViewMedicine={() => {}}
              />
            ))}
          </ul>
        </Card>

        {(prescription.notes || prescription.dispenseNotes || prescription.cancelReason) && (
          <Card className="mt-4 p-5">
            <h3 className="text-[13px] font-semibold text-ink">Notes</h3>
            {prescription.notes && (
              <div className="mt-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                  Prescriber notes
                </p>
                <p className="mt-1 text-[12.5px] text-muted whitespace-pre-wrap">
                  {prescription.notes}
                </p>
              </div>
            )}
            {prescription.dispenseNotes && (
              <div className="mt-3 border-t border-line pt-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                  Dispensing notes
                </p>
                <p className="mt-1 text-[12.5px] text-muted whitespace-pre-wrap">
                  {prescription.dispenseNotes}
                </p>
              </div>
            )}
            {prescription.cancelReason && (
              <div className="mt-3 border-t border-line pt-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                  Cancellation reason
                </p>
                <p className="mt-1 text-[12.5px] text-muted whitespace-pre-wrap">
                  {prescription.cancelReason}
                </p>
              </div>
            )}
          </Card>
        )}

        <p className="mt-4 text-[11px] text-subtle">
          This prescription was created from a medical record. Dispensing will
          decrement stock for each medicine and record a stock movement.
        </p>
      </>
    );
  }

  return (
    <SectionPage
      title={`Prescription #${id.slice(-8).toUpperCase()}`}
      description="View prescription details and dispense medicines."
      actions={actions}
      backHref="/pharmacy/prescriptions"
      backLabel="Prescriptions"
    >
      {content}

      {dispenseOpen ? (
        <DispensePrescriptionDialog
          open={dispenseOpen}
          prescription={prescription}
          onClose={() => setDispenseOpen(false)}
          onSuccess={handleDispensed}
        />
      ) : null}
    </SectionPage>
  );
}

function PrescriptionItemRow({
  item,
  onViewMedicine,
}: {
  item: PrescriptionItem;
  onViewMedicine: () => void;
}) {
  return (
    <li className="flex items-center justify-between gap-4 px-5 py-4">
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-semibold text-ink">{item.medicineName}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted">
          <span>{item.dosage}</span>
          <span aria-hidden="true">·</span>
          <span>{item.quantity} {item.unit}</span>
          <span aria-hidden="true">·</span>
          <span>Stock: {item.stockQuantity}</span>
          {item.expired && (
            <Badge tone="danger" className="text-[8px]">
              Expired
            </Badge>
          )}
          {!item.isActive && (
            <Badge tone="neutral" className="text-[8px]">
              Inactive
            </Badge>
          )}
        </p>
      </div>

      <div className="text-right shrink-0">
        <p className="text-[15px] font-semibold text-ink">
          {formatCurrency(item.lineTotal)}
        </p>
        <p className="mt-0.5 text-[11px] text-muted">
          {formatCurrency(item.unitPrice)} per {item.unit}
        </p>
      </div>
    </li>
  );
}

function DetailStat({
  icon,
  label,
  value,
  detail,
  avatarName,
  avatarSrc,
}: {
  icon: "user" | "calendar" | "check" | "alert" | "clock";
  label: string;
  value: string;
  detail: string;
  avatarName?: string;
  avatarSrc?: string | null;
}) {
  return (
    <Card className="flex items-center gap-3.5 p-4">
      {avatarName ? (
        <Avatar name={avatarName} src={avatarSrc} size="md" />
      ) : (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
          <AppIcon name={icon} className="h-[18px] w-[18px]" />
        </span>
      )}
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
          {label}
        </p>
        <p className="mt-0.5 truncate text-[14px] font-semibold leading-none text-ink">
          {value}
        </p>
        <p className="mt-1 truncate text-[10.5px] text-muted">{detail}</p>
      </div>
    </Card>
  );
}

function DetailSkeleton() {
  return (
    <div aria-busy="true">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Card key={index} className="flex items-center gap-3.5 p-4">
            <Skeleton className="h-10 w-10 rounded-lg" />
            <div className="space-y-2">
              <Skeleton className="h-2.5 w-20" />
              <Skeleton className="h-5 w-10" />
              <Skeleton className="h-3 w-16" />
            </div>
          </Card>
        ))}
      </div>

      <Card className="mt-5 overflow-hidden">
        <div className="border-b border-line px-5 py-4">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="mt-1 h-3 w-48" />
        </div>
        <ul className="divide-y divide-line">
          {Array.from({ length: 4 }).map((_, index) => (
            <li key={index} className="flex items-center justify-between gap-4 px-5 py-4">
              <div className="space-y-1 min-w-0">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3 w-48" />
              </div>
              <div className="text-right space-y-1 shrink-0">
                <Skeleton className="h-5 w-24" />
                <Skeleton className="h-3 w-20" />
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}