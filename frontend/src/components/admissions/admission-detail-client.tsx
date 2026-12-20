"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  DischargeAdmissionDialog,
  EditAdmissionDialog,
  TransferAdmissionDialog,
} from "@/components/admissions/admission-dialogs";
import {
  admissionStatusTone,
  expectedDischargeLabel,
} from "@/components/admissions/admission-utils";
import { AppIcon } from "@/components/app-icon";
import { Avatar } from "@/components/ui/avatar";
import { DoctorAvatar } from "@/components/staff/doctor-avatar";
import { PatientAvatar } from "@/components/patients/patient-avatar";
import { SectionPage } from "@/components/section-page";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClassName } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppSession } from "@/lib/app-session";
import {
  ApiError,
  addAdmissionNoteRequest,
  admissionRequest,
  type AdmissionDetail,
  type AdmissionObservation,
} from "@/lib/api";
import { formatCurrency, formatDate, formatTime } from "@/lib/format";
import { hasAnyPermission } from "@/lib/permissions";

type Status = "loading" | "ready" | "error";
type DialogKind = "transfer" | "discharge" | "edit" | null;

export function AdmissionDetailClient({ admissionId }: { admissionId: string }) {
  const user = useAppSession();
  const canManage = hasAnyPermission(user.permissions, ["admissions:manage"]);
  const canAddClinicalNotes = hasAnyPermission(user.permissions, ["admissions:clinical"]);

  const [admission, setAdmission] = useState<AdmissionDetail | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [note, setNote] = useState("");
  const [noteSaving, setNoteSaving] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);
  const requestId = useRef(0);

  const load = useCallback(() => {
    const id = ++requestId.current;

    return admissionRequest(admissionId)
      .then((data) => {
        if (id !== requestId.current) return;

        setAdmission(data);
        setStatus("ready");
      })
      .catch(() => {
        if (id !== requestId.current) return;
        setStatus("error");
      });
  }, [admissionId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function submitNote() {
    if (!admission || note.trim().length < 2) return;

    setNoteSaving(true);
    setNoteError(null);

    try {
      const observation = await addAdmissionNoteRequest(admission.id, note.trim());
      setAdmission((current) =>
        current
          ? {
              ...current,
              observations: [observation, ...current.observations],
            }
          : current,
      );
      setNote("");
    } catch (error) {
      setNoteError(
        error instanceof ApiError
          ? error.message
          : "The observation could not be saved. Please try again.",
      );
    } finally {
      setNoteSaving(false);
    }
  }

  function applyUpdate(updated: AdmissionDetail) {
    setAdmission(updated);
    setDialog(null);
  }

  if (status === "loading") {
    return (
      <SectionPage
        title="Admission"
        description="Loading the inpatient stay…"
        backHref="/admissions/list"
        backLabel="Admissions"
      >
        <DetailSkeleton />
      </SectionPage>
    );
  }

  if (status === "error" || !admission) {
    return (
      <SectionPage
        title="Admission"
        description="Inpatient stay details, ward activity and discharge."
        backHref="/admissions/list"
        backLabel="Admissions"
      >
        <Card className="p-5 sm:p-6">
          <EmptyState
            icon={<AppIcon name="alert" className="h-5 w-5" />}
            title="We couldn't load this admission"
            description="The admission may have been removed, or the service did not respond."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button variant="secondary" onClick={() => void load()}>
                  Try again
                </Button>
                <Link
                  href="/admissions/list"
                  className={buttonClassName({ variant: "ghost", className: "h-10" })}
                >
                  Back to admissions
                </Link>
              </div>
            }
          />
        </Card>
      </SectionPage>
    );
  }

  const admitted = admission.status === "ADMITTED";
  const estimatedBill =
    admission.stayDays * (admission.ward?.dailyRate ?? 0);
  const billingAmount = admission.billingAmount ?? estimatedBill;

  return (
    <SectionPage
      title={admission.patient.fullName}
      description={`${admission.roomNumber} · ${
        admission.ward?.typeLabel ?? "Ward"
      } · Admitted ${formatDate(admission.admissionDate)}`}
      backHref="/admissions/list"
      backLabel="Admissions"
      actions={
        <>
          <Badge
            tone={admissionStatusTone(admission.status)}
            className="h-9 px-3 text-[10px]"
          >
            {admission.statusLabel}
          </Badge>

          {canManage ? (
            <>
              <Button
                variant="secondary"
                onClick={() => setDialog("edit")}
                className="h-9 px-3"
              >
                <AppIcon name="edit" className="h-3.5 w-3.5" />
                Edit details
              </Button>

              {admitted ? (
                <>
                  <Button
                    variant="secondary"
                    onClick={() => setDialog("transfer")}
                    className="h-9 px-3"
                  >
                    <AppIcon name="arrowRight" className="h-3.5 w-3.5" />
                    Transfer
                  </Button>
                  <Button
                    onClick={() => setDialog("discharge")}
                    className="h-9 px-3.5"
                  >
                    <AppIcon name="check" className="h-3.5 w-3.5" />
                    Discharge
                  </Button>
                </>
              ) : null}
            </>
          ) : (
            <Badge tone="neutral" className="h-8 px-3 text-[9px]">
              Read-only access
            </Badge>
          )}
        </>
      }
    >
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
              <div>
                <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
                  Stay overview
                </h2>
                <p className="mt-1 text-[12px] text-muted">
                  Location, care team and admission timeline.
                </p>
              </div>
              <Badge tone={admissionStatusTone(admission.status)} className="text-[9px]">
                {admission.statusLabel}
              </Badge>
            </div>

            <div className="grid gap-x-6 gap-y-5 p-5 sm:grid-cols-2 lg:grid-cols-3">
              <DetailItem
                icon="building"
                label="Ward"
                value={
                  admission.ward
                    ? `${admission.ward.name}${
                        admission.ward.floor ? ` · ${admission.ward.floor}` : ""
                      }`
                    : "Not recorded"
                }
              />
              <DetailItem
                icon="admissions"
                label="Bed"
                value={admission.bed ? `Bed ${admission.bed.label}` : "Not assigned"}
              />
              <DetailItem
                icon="doctor"
                label="Attending doctor"
                value={admission.doctor?.fullName ?? "Unassigned"}
                hint={admission.doctor?.specialization}
              />
              <DetailItem
                icon="clock"
                label="Admitted"
                value={formatDate(admission.admissionDate)}
                hint={formatTime(admission.admissionDate)}
              />
              <DetailItem
                icon="calendar"
                label="Expected discharge"
                value={expectedDischargeLabel(admission)}
                hint={
                  admitted && admission.expectedDischargeDate
                    ? "Planned date"
                    : undefined
                }
              />
              <DetailItem
                icon="clock"
                label={admitted ? "Length of stay" : "Total stay"}
                value={`${admission.stayDays} day${admission.stayDays === 1 ? "" : "s"}`}
                hint={`${formatCurrency(admission.ward?.dailyRate ?? 0)} per night`}
              />
            </div>

            {admission.reason || admission.notes ? (
              <div className="grid gap-4 border-t border-line bg-slate-50/50 px-5 py-4 sm:grid-cols-2">
                {admission.reason ? (
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                      Reason for admission
                    </p>
                    <p className="mt-1 text-[12.5px] leading-6 text-ink">
                      {admission.reason}
                    </p>
                  </div>
                ) : null}
                {admission.notes ? (
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                      Admission notes
                    </p>
                    <p className="mt-1 whitespace-pre-line text-[12.5px] leading-6 text-ink">
                      {admission.notes}
                    </p>
                  </div>
                ) : null}
              </div>
            ) : null}
          </Card>

          <ObservationsCard
            observations={admission.observations}
            canAddNote={canAddClinicalNotes}
            note={note}
            onNoteChange={setNote}
            saving={noteSaving}
            error={noteError}
            onSubmit={() => void submitNote()}
          />

          <TransfersCard transfers={admission.transfers} />

          {!admitted ? (
            <Card className="overflow-hidden">
              <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
                <div>
                  <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
                    Discharge summary
                  </h2>
                  <p className="mt-1 text-[12px] text-muted">
                    {admission.dischargeDate
                      ? `Discharged ${formatDate(admission.dischargeDate)} at ${formatTime(
                          admission.dischargeDate,
                        )}`
                      : "This stay is closed."}
                  </p>
                </div>
                <Badge tone="success" className="text-[9px]">
                  Completed
                </Badge>
              </div>
              <div className="space-y-4 p-5">
                <p className="whitespace-pre-line text-[13px] leading-6 text-ink">
                  {admission.dischargeSummary ??
                    "No discharge summary was recorded for this stay."}
                </p>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg border border-line bg-slate-50/60 px-4 py-3 text-[12px] text-muted">
                  <span>
                    Accommodation charge:{" "}
                    <strong className="font-semibold text-ink">
                      {formatCurrency(billingAmount)}
                    </strong>
                  </span>
                  <span>
                    {admission.stayDays} night
                    {admission.stayDays === 1 ? "" : "s"} at{" "}
                    {formatCurrency(admission.ward?.dailyRate ?? 0)}
                  </span>
                </div>
              </div>
            </Card>
          ) : null}
        </div>

        <aside className="space-y-5">
          <Card className="overflow-hidden">
            <div className="flex flex-col items-center px-5 pb-4 pt-5 text-center">
              <PatientAvatar
                name={admission.patient.firstName}
                src={admission.patient.photoUrl}
                size="xl"
              />
              <p className="mt-3 text-[15px] font-semibold tracking-[-0.01em] text-ink">
                {admission.patient.fullName}
              </p>
              <p className="mt-1 text-[11.5px] text-muted">
                {admission.patient.age} yrs · {admission.patient.gender}
              </p>
              <p className="mt-2 text-[12px] text-muted">{admission.patient.phone}</p>
            </div>
            <div className="border-t border-line p-3">
              <Link
                href={`/patients/${admission.patient.id}`}
                className={buttonClassName({
                  variant: "secondary",
                  size: "sm",
                  className: "w-full justify-center",
                })}
              >
                <AppIcon name="patients" className="h-3.5 w-3.5" />
                Open patient record
              </Link>
            </div>
          </Card>

          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
              <h2 className="text-[13px] font-semibold tracking-[-0.01em] text-ink">
                Attending doctor
              </h2>
              {canManage ? (
                <button
                  type="button"
                  onClick={() => setDialog("edit")}
                  className="text-[11px] font-medium text-brand-700 transition-colors hover:text-brand-800"
                >
                  Change
                </button>
              ) : null}
            </div>
            <div className="p-5">
              {admission.doctor ? (
                <div className="flex items-start gap-3">
                  <DoctorAvatar
                    name={admission.doctor.fullName}
                    src={admission.doctor.avatarUrl}
                    size="md"
                  />
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-ink">
                      {admission.doctor.fullName}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {admission.doctor.specialization}
                    </p>
                    <p className="mt-1 text-[11px] text-subtle">
                      {admission.doctor.department}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-[12px] text-muted">
                  No doctor is assigned to this stay yet.
                </p>
              )}
            </div>
          </Card>

          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
              <h2 className="text-[13px] font-semibold tracking-[-0.01em] text-ink">
                Billing handoff
              </h2>
              <Badge tone={admitted ? "warning" : "success"} className="text-[9px]">
                {admitted ? "Estimate" : "Bill generated"}
              </Badge>
            </div>
            <div className="p-5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                {admitted ? "Estimated accommodation" : "Accommodation charge"}
              </p>
              <p className="mt-1 text-[24px] font-semibold leading-none tracking-[-0.03em] text-ink">
                {formatCurrency(billingAmount)}
              </p>
              <p className="mt-2 text-[11.5px] leading-5 text-muted">
                {admission.stayDays} night{admission.stayDays === 1 ? "" : "s"} ×{" "}
                {formatCurrency(admission.ward?.dailyRate ?? 0)} ward rate
                {admitted
                  ? ". The final bill is calculated when the patient is discharged."
                  : ". Finance can invoice this stay from the billing module."}
              </p>
              <Link
                href="/billing"
                className={buttonClassName({
                  variant: "secondary",
                  size: "sm",
                  className: "mt-3 w-full justify-center",
                })}
              >
                <AppIcon name="billing" className="h-3.5 w-3.5" />
                Go to billing
              </Link>
            </div>
          </Card>
        </aside>
      </div>

      {dialog === "transfer" ? (
        <TransferAdmissionDialog
          open
          admission={admission}
          onClose={() => setDialog(null)}
          onSuccess={applyUpdate}
        />
      ) : null}

      {dialog === "discharge" ? (
        <DischargeAdmissionDialog
          open
          admission={admission}
          onClose={() => setDialog(null)}
          onSuccess={applyUpdate}
        />
      ) : null}

      {dialog === "edit" ? (
        <EditAdmissionDialog
          open
          admission={admission}
          onClose={() => setDialog(null)}
          onSuccess={applyUpdate}
        />
      ) : null}
    </SectionPage>
  );
}

function DetailItem({
  icon,
  label,
  value,
  hint,
}: {
  icon: "building" | "admissions" | "doctor" | "clock" | "calendar";
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-500">
        <AppIcon name={icon} className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
          {label}
        </p>
        <p className="mt-1 text-[12.5px] font-medium leading-5 text-ink">{value}</p>
        {hint ? <p className="mt-0.5 truncate text-[11px] text-muted">{hint}</p> : null}
      </div>
    </div>
  );
}

function ObservationsCard({
  observations,
  canAddNote,
  note,
  onNoteChange,
  onSubmit,
  saving,
  error,
}: {
  observations: AdmissionObservation[];
  canAddNote: boolean;
  note: string;
  onNoteChange: (value: string) => void;
  onSubmit: () => void;
  saving: boolean;
  error: string | null;
}) {
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
            Ward observations
          </h2>
          <p className="mt-1 text-[12px] text-muted">
            Shift notes and progress recorded by the care team.
          </p>
        </div>
        <Badge tone="neutral" className="text-[9px]">
          {observations.length}
        </Badge>
      </div>

      <div className="p-5">
        {canAddNote ? (
          <div className="mb-5 rounded-lg border border-line bg-slate-50/60 p-3">
            <label
              htmlFor="admission-note"
              className="text-[11px] font-medium text-ink"
            >
              Add an observation
            </label>
            <textarea
              id="admission-note"
              value={note}
              onChange={(event) => onNoteChange(event.target.value)}
              rows={2}
              maxLength={2000}
              className="mt-1.5 w-full resize-y rounded-md border border-line-strong bg-surface px-3 py-2 text-[13px] leading-6 text-ink placeholder:text-subtle focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              placeholder="Vitals stable, pain controlled, mobilising with assistance…"
            />
            {error ? (
              <p role="alert" className="mt-1.5 text-[11.5px] text-danger">
                {error}
              </p>
            ) : null}
            <div className="mt-2 flex justify-end">
              <Button
                size="sm"
                onClick={onSubmit}
                disabled={saving || note.trim().length < 2}
                className="h-8"
              >
                <AppIcon name="plus" className="h-3.5 w-3.5" />
                {saving ? "Saving…" : "Add note"}
              </Button>
            </div>
          </div>
        ) : null}

        {observations.length === 0 ? (
          <p className="rounded-lg border border-dashed border-line-strong px-4 py-6 text-center text-[12px] text-muted">
            No observations recorded yet.
          </p>
        ) : (
          <ol className="relative space-y-4 border-l border-line pl-5">
            {observations.map((observation) => (
              <li key={observation.id} className="relative">
                <span
                  aria-hidden="true"
                  className="absolute -left-[25px] top-1 flex h-2.5 w-2.5 items-center justify-center rounded-full border-2 border-surface bg-brand-400"
                />
                <p className="whitespace-pre-line text-[13px] leading-6 text-ink">
                  {observation.note}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-[10.5px] text-subtle">
                  <Avatar
                    name={observation.recordedByName}
                    src={observation.recordedByAvatarUrl}
                    size="xs"
                    className="h-3.5 w-3.5 text-[6px]"
                  />
                  <span>
                    {observation.recordedByName} ·{" "}
                    {formatDate(observation.recordedAt)} at{" "}
                    {formatTime(observation.recordedAt)}
                  </span>
                </p>
              </li>
            ))}
          </ol>
        )}
      </div>
    </Card>
  );
}

function TransfersCard({
  transfers,
}: {
  transfers: AdmissionDetail["transfers"];
}) {
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
            Transfer history
          </h2>
          <p className="mt-1 text-[12px] text-muted">
            Bed and ward movements during this stay.
          </p>
        </div>
        <Badge tone="neutral" className="text-[9px]">
          {transfers.length}
        </Badge>
      </div>

      <div className="p-5">
        {transfers.length === 0 ? (
          <p className="rounded-lg border border-dashed border-line-strong px-4 py-6 text-center text-[12px] text-muted">
            The patient has stayed in the same bed throughout this admission.
          </p>
        ) : (
          <ol className="space-y-4">
            {transfers.map((transfer) => (
              <li
                key={transfer.id}
                className="rounded-lg border border-line bg-slate-50/50 px-4 py-3"
              >
                <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
                  <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                    <AppIcon name="building" className="h-3.5 w-3.5 text-subtle" />
                    {transfer.fromWardName ?? "Unassigned"}
                    {transfer.fromBedLabel ? ` · ${transfer.fromBedLabel}` : ""}
                  </span>
                  <AppIcon name="arrowRight" className="h-3.5 w-3.5 text-subtle" />
                  <span className="inline-flex items-center gap-1.5 font-medium text-brand-800">
                    {transfer.toWardName} · {transfer.toBedLabel}
                  </span>
                </div>
                {transfer.reason ? (
                  <p className="mt-1.5 text-[12px] leading-5 text-muted">
                    {transfer.reason}
                  </p>
                ) : null}
                <p className="mt-1.5 text-[10.5px] text-subtle">
                  {formatDate(transfer.transferredAt)} at{" "}
                  {formatTime(transfer.transferredAt)}
                </p>
              </li>
            ))}
          </ol>
        )}
      </div>
    </Card>
  );
}

function DetailSkeleton() {
  return (
    <div aria-busy="true" className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-5">
        <Card className="p-5">
          <Skeleton className="h-5 w-40" />
          <div className="mt-5 grid gap-5 sm:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="space-y-2">
                <Skeleton className="h-2.5 w-20" />
                <Skeleton className="h-4 w-32" />
              </div>
            ))}
          </div>
        </Card>
        <Card className="p-5">
          <Skeleton className="h-5 w-44" />
          <Skeleton className="mt-4 h-20 w-full" />
        </Card>
      </div>
      <div className="space-y-5">
        <Card className="flex flex-col items-center p-5">
          <Skeleton className="h-16 w-16 rounded-full" />
          <Skeleton className="mt-3 h-4 w-36" />
          <Skeleton className="mt-2 h-3 w-24" />
        </Card>
        <Card className="p-5">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="mt-3 h-10 w-full" />
        </Card>
      </div>
    </div>
  );
}
