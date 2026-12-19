"use client";

import { useEffect, useMemo, useState } from "react";
import { AppIcon } from "@/components/app-icon";
import { DoctorAvatar } from "@/components/staff/doctor-avatar";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, inputClassName } from "@/components/ui/input";
import { Modal } from "@/components/staff/staff-dialog";
import { cn } from "@/lib/cn";
import {
  ApiError,
  MAX_PAGE_SIZE,
  dischargeAdmissionRequest,
  doctorsRequest,
  transferAdmissionRequest,
  updateAdmissionRequest,
  wardsRequest,
  type AdmissionDetail,
  type DoctorSummary,
  type WardSummary,
} from "@/lib/api";
import { formatCurrency } from "@/lib/format";
import { toDateInputValue, toDateTimeLocalValue } from "./admission-utils";

function useDoctors(open: boolean) {
  const [doctors, setDoctors] = useState<DoctorSummary[]>([]);

  useEffect(() => {
    if (!open) return;
    let active = true;

    void doctorsRequest({ pageSize: MAX_PAGE_SIZE })
      .then((result) => {
        if (active) setDoctors(result.items);
      })
      .catch(() => {
        if (active) setDoctors([]);
      });

    return () => {
      active = false;
    };
  }, [open]);

  return doctors;
}

export function TransferAdmissionDialog({
  open,
  admission,
  onClose,
  onSuccess,
}: {
  open: boolean;
  admission: AdmissionDetail;
  onClose: () => void;
  onSuccess: (admission: AdmissionDetail) => void;
}) {
  const [wards, setWards] = useState<WardSummary[]>([]);
  const [wardId, setWardId] = useState(admission.ward?.id ?? "");
  const [bedId, setBedId] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;

    let active = true;
    void wardsRequest()
      .then((result) => {
        if (active) setWards(result.items.filter((ward) => ward.isActive));
      })
      .catch(() => {
        if (active) setWards([]);
      });

    return () => {
      active = false;
    };
  }, [open]);

  const ward = wards.find((entry) => entry.id === wardId) ?? null;
  const beds = useMemo(
    () =>
      ward?.beds.filter(
        (bed) => bed.status === "AVAILABLE" && bed.id !== admission.bed?.id,
      ) ?? [],
    [ward, admission.bed?.id],
  );

  async function submit() {
    if (!ward || !bedId) {
      setError("Select the destination ward and bed.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const updated = await transferAdmissionRequest(admission.id, {
        wardId,
        bedId,
        reason: reason.trim() || undefined,
      });
      onSuccess(updated);
    } catch (submitError) {
      setError(
        submitError instanceof ApiError
          ? submitError.message
          : "The patient could not be transferred. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Transfer patient"
      description={`Move ${admission.patient.fullName} to another ward or bed.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving} className="h-9">
            Cancel
          </Button>
          <Button onClick={() => void submit()} disabled={saving} className="h-9">
            {saving ? "Transferring…" : "Transfer patient"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-lg border border-line bg-slate-50/70 px-3.5 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
            Current location
          </p>
          <p className="mt-1 text-[13px] font-medium text-ink">{admission.roomNumber}</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="transfer-ward" label="Destination ward" required>
            <div className="relative">
              <select
                id="transfer-ward"
                value={wardId}
                onChange={(event) => {
                  setWardId(event.target.value);
                  setBedId("");
                }}
                className={cn(inputClassName, "appearance-none pr-8 text-[13px]")}
              >
                <option value="">Select ward</option>
                {wards.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.name} · {entry.occupiedBeds}/{entry.bedCount} beds
                  </option>
                ))}
              </select>
              <AppIcon
                name="chevronDown"
                className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-subtle"
              />
            </div>
          </Field>

          <Field
            id="transfer-bed"
            label="Destination bed"
            required
            hint={
              ward && beds.length === 0 ? "No beds are available in this ward." : undefined
            }
          >
            <div className="relative">
              <select
                id="transfer-bed"
                value={bedId}
                onChange={(event) => setBedId(event.target.value)}
                disabled={!ward || beds.length === 0}
                className={cn(inputClassName, "appearance-none pr-8 text-[13px]")}
              >
                <option value="">Select bed</option>
                {beds.map((bed) => (
                  <option key={bed.id} value={bed.id}>
                    Bed {bed.label}
                  </option>
                ))}
              </select>
              <AppIcon
                name="chevronDown"
                className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-subtle"
              />
            </div>
          </Field>
        </div>

        <Field id="transfer-reason" label="Reason for transfer">
          <textarea
            id="transfer-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={2}
            maxLength={500}
            className={cn(inputClassName, "h-auto resize-y py-2 leading-6")}
            placeholder="e.g. Needs closer monitoring after desaturation"
          />
        </Field>

        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-danger-soft px-3 py-2.5 text-[12.5px] leading-5 text-danger"
          >
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

export function DischargeAdmissionDialog({
  open,
  admission,
  onClose,
  onSuccess,
}: {
  open: boolean;
  admission: AdmissionDetail;
  onClose: () => void;
  onSuccess: (admission: AdmissionDetail) => void;
}) {
  const [dischargeDate, setDischargeDate] = useState(toDateTimeLocalValue());
  const [summary, setSummary] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stayDays = useMemo(() => {
    const end = dischargeDate ? new Date(dischargeDate) : new Date();
    const start = new Date(admission.admissionDate);
    if (Number.isNaN(end.getTime()) || Number.isNaN(start.getTime())) {
      return admission.stayDays;
    }
    return Math.max(1, Math.ceil((end.getTime() - start.getTime()) / 86_400_000));
  }, [admission.admissionDate, admission.stayDays, dischargeDate]);

  const estimatedBill = stayDays * (admission.ward?.dailyRate ?? 0);

  async function submit() {
    setSaving(true);
    setError(null);

    try {
      const updated = await dischargeAdmissionRequest(admission.id, {
        dischargeDate: dischargeDate || undefined,
        dischargeSummary: summary.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      onSuccess(updated);
    } catch (submitError) {
      setError(
        submitError instanceof ApiError
          ? submitError.message
          : "The patient could not be discharged. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Discharge patient"
      description={`Close the inpatient stay for ${admission.patient.fullName} and hand the bill to finance.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving} className="h-9">
            Cancel
          </Button>
          <Button onClick={() => void submit()} disabled={saving} className="h-9">
            {saving ? "Discharging…" : "Discharge patient"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-lg border border-brand-200 bg-brand-50/60 px-3.5 py-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-brand-700">
                Estimated accommodation charge
              </p>
              <p className="mt-0.5 text-[11px] text-muted">
                {stayDays} night{stayDays === 1 ? "" : "s"} ×{" "}
                {formatCurrency(admission.ward?.dailyRate ?? 0)} ward rate
              </p>
            </div>
            <p className="text-[20px] font-semibold tracking-[-0.03em] text-ink">
              {formatCurrency(estimatedBill)}
            </p>
          </div>
        </div>

        <Field id="discharge-date" label="Discharge date" required>
          <Input
            id="discharge-date"
            type="datetime-local"
            value={dischargeDate}
            min={toDateTimeLocalValue(new Date(admission.admissionDate))}
            onChange={(event) => setDischargeDate(event.target.value)}
          />
        </Field>

        <Field
          id="discharge-summary"
          label="Discharge summary"
          hint="Diagnosis, treatment given and follow-up instructions."
        >
          <textarea
            id="discharge-summary"
            value={summary}
            onChange={(event) => setSummary(event.target.value)}
            rows={4}
            maxLength={4000}
            className={cn(inputClassName, "h-auto resize-y py-2 leading-6")}
            placeholder="Recovered well, mobilising independently, review in two weeks…"
          />
        </Field>

        <Field
          id="discharge-notes"
          label="Discharge note"
          hint="Optional note added to the ward observation timeline."
        >
          <textarea
            id="discharge-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={2}
            maxLength={4000}
            className={cn(inputClassName, "h-auto resize-y py-2 leading-6")}
            placeholder="Bed released, transport arranged, discharge letter issued…"
          />
        </Field>

        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-danger-soft px-3 py-2.5 text-[12.5px] leading-5 text-danger"
          >
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

export function EditAdmissionDialog({
  open,
  admission,
  onClose,
  onSuccess,
}: {
  open: boolean;
  admission: AdmissionDetail;
  onClose: () => void;
  onSuccess: (admission: AdmissionDetail) => void;
}) {
  const doctors = useDoctors(open);
  const [doctorId, setDoctorId] = useState(admission.doctor?.id ?? "");
  const [expected, setExpected] = useState(
    toDateInputValue(admission.expectedDischargeDate),
  );
  const [reason, setReason] = useState(admission.reason ?? "");
  const [notes, setNotes] = useState(admission.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const selectedDoctor = doctors.find((doctor) => doctor.id === doctorId) ?? null;

  async function submit() {
    setSaving(true);
    setError(null);

    try {
      const updated = await updateAdmissionRequest(admission.id, {
        doctorId: doctorId || null,
        expectedDischargeDate: expected || null,
        reason: reason.trim(),
        notes: notes.trim(),
      });
      onSuccess(updated);
    } catch (submitError) {
      setError(
        submitError instanceof ApiError
          ? submitError.message
          : "The admission could not be updated. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Edit stay details"
      description="Update the attending doctor, planned discharge date and ward notes."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving} className="h-9">
            Cancel
          </Button>
          <Button onClick={() => void submit()} disabled={saving} className="h-9">
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field id="edit-admission-doctor" label="Attending doctor">
          <div className="relative">
            <select
              id="edit-admission-doctor"
              value={doctorId}
              onChange={(event) => setDoctorId(event.target.value)}
              className={cn(inputClassName, "appearance-none pr-8 text-[13px]")}
            >
              <option value="">Unassigned</option>
              {doctors.map((doctor) => (
                <option key={doctor.id} value={doctor.id}>
                  {doctor.fullName} · {doctor.specialization}
                </option>
              ))}
            </select>
            <AppIcon
              name="chevronDown"
              className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-subtle"
            />
          </div>
          {selectedDoctor ? (
            <div className="mt-2 flex items-center gap-2 rounded-md border border-line bg-slate-50/60 px-2.5 py-2">
              <DoctorAvatar
                name={selectedDoctor.fullName}
                src={selectedDoctor.avatarUrl}
                size="xs"
              />
              <span className="truncate text-[12px] text-muted">
                {selectedDoctor.fullName}
              </span>
            </div>
          ) : null}
        </Field>

        <Field id="edit-admission-expected" label="Expected discharge">
          <Input
            id="edit-admission-expected"
            type="date"
            value={expected}
            min={admission.admissionDate.slice(0, 10)}
            onChange={(event) => setExpected(event.target.value)}
          />
        </Field>

        <Field id="edit-admission-reason" label="Reason for admission">
          <Input
            id="edit-admission-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={500}
          />
        </Field>

        <Field id="edit-admission-notes" label="Admission notes">
          <textarea
            id="edit-admission-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={4}
            maxLength={4000}
            className={cn(inputClassName, "h-auto resize-y py-2 leading-6")}
          />
        </Field>

        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-danger-soft px-3 py-2.5 text-[12.5px] leading-5 text-danger"
          >
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
