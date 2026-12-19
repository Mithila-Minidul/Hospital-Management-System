"use client";

import { useEffect, useMemo, useState } from "react";
import { AppIcon } from "@/components/app-icon";
import { DoctorAvatar } from "@/components/staff/doctor-avatar";
import { PatientAvatar } from "@/components/patients/patient-avatar";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, inputClassName } from "@/components/ui/input";
import { Modal } from "@/components/staff/staff-dialog";
import { cn } from "@/lib/cn";
import {
  ApiError,
  MAX_PAGE_SIZE,
  createAdmissionRequest,
  doctorsRequest,
  patientsRequest,
  type AdmissionDetail,
  type DoctorSummary,
  type PatientSummary,
  type WardSummary,
} from "@/lib/api";
import { formatShortDate } from "@/lib/format";
import { toDateTimeLocalValue } from "./admission-utils";

export function AdmitPatientModal({
  open,
  onClose,
  wards,
  presetWardId = "",
  presetBedId = "",
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  wards: WardSummary[];
  presetWardId?: string;
  presetBedId?: string;
  onSuccess: (admission: AdmissionDetail) => void;
}) {
  const [patients, setPatients] = useState<PatientSummary[]>([]);
  const [patientSearch, setPatientSearch] = useState("");
  const [patientId, setPatientId] = useState("");
  const [patientsLoading, setPatientsLoading] = useState(false);
  const [doctors, setDoctors] = useState<DoctorSummary[]>([]);

  const [wardId, setWardId] = useState(presetWardId);
  const [bedId, setBedId] = useState(presetBedId);
  const [doctorId, setDoctorId] = useState("");
  const [admissionDate, setAdmissionDate] = useState(toDateTimeLocalValue());
  const [expectedDischargeDate, setExpectedDischargeDate] = useState("");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    patient?: string;
    bed?: string;
  }>({});

  const ward = useMemo(
    () => wards.find((entry) => entry.id === wardId) ?? null,
    [wards, wardId],
  );

  const beds = useMemo(
    () => ward?.beds.filter((bed) => bed.status === "AVAILABLE") ?? [],
    [ward],
  );

  const selectedPatient = patients.find((patient) => patient.id === patientId) ?? null;
  const selectedDoctor = doctors.find((doctor) => doctor.id === doctorId) ?? null;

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

  useEffect(() => {
    if (!open) return;

    let active = true;

    const timer = window.setTimeout(() => {
      setPatientsLoading(true);

      void patientsRequest({
        pageSize: 8,
        search: patientSearch.trim(),
        sortBy: "firstName",
      })
        .then((result) => {
          if (active) setPatients(result.items);
        })
        .catch(() => {
          if (active) setPatients([]);
        })
        .finally(() => {
          if (active) setPatientsLoading(false);
        });
    }, 250);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [open, patientSearch]);

  function chooseWard(nextWardId: string) {
    setWardId(nextWardId);
    setBedId("");
  }

  async function submit() {
    const nextErrors: { patient?: string; bed?: string } = {};

    if (!patientId) nextErrors.patient = "Select the patient being admitted.";
    if (!ward || !bedId) nextErrors.bed = "Select an available ward and bed.";

    setFieldErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    setError(null);

    try {
      const admission = await createAdmissionRequest({
        patientId,
        wardId,
        bedId,
        doctorId: doctorId || undefined,
        admissionDate: admissionDate || undefined,
        expectedDischargeDate: expectedDischargeDate || undefined,
        reason: reason.trim() || undefined,
        notes: notes.trim() || undefined,
      });

      onSuccess(admission);
    } catch (submitError) {
      setError(
        submitError instanceof ApiError
          ? submitError.message
          : "The patient could not be admitted. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Admit patient"
      description="Allocate an available bed and record the admission details."
      className="max-w-[620px]"
      footer={
        <>
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={saving}
            className="h-9"
          >
            Cancel
          </Button>
          <Button onClick={() => void submit()} disabled={saving} className="h-9">
            {saving ? "Admitting…" : "Admit patient"}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <Field
          id="admit-patient"
          label="Patient"
          required
          error={fieldErrors.patient}
          hint="Search the patient registry by name or phone number."
        >
          {selectedPatient ? (
            <div className="flex items-center gap-3 rounded-lg border border-brand-200 bg-brand-50/60 px-3 py-2.5">
              <PatientAvatar
                name={selectedPatient.firstName}
                src={selectedPatient.photoUrl}
                size="sm"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold text-ink">
                  {selectedPatient.firstName} {selectedPatient.lastName}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-muted">
                  {selectedPatient.age} yrs · {selectedPatient.gender} ·{" "}
                  {selectedPatient.phone}
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setPatientId("");
                  setPatientSearch("");
                }}
                className="h-8 px-2.5 text-[11.5px]"
              >
                Change
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="relative">
                <AppIcon
                  name="search"
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle"
                />
                <Input
                  id="admit-patient"
                  type="search"
                  value={patientSearch}
                  onChange={(event) => setPatientSearch(event.target.value)}
                  placeholder="Search by patient name or phone"
                  className="pl-9"
                  autoComplete="off"
                  aria-invalid={Boolean(fieldErrors.patient)}
                />
              </div>

              <div className="max-h-44 overflow-y-auto rounded-lg border border-line">
                {patientsLoading ? (
                  <p className="px-3 py-4 text-center text-[12px] text-muted">
                    Searching patients…
                  </p>
                ) : patients.length === 0 ? (
                  <p className="px-3 py-4 text-center text-[12px] text-muted">
                    No patients match this search.
                  </p>
                ) : (
                  <ul className="divide-y divide-line">
                    {patients.map((patient) => (
                      <li key={patient.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setPatientId(patient.id);
                            setFieldErrors((current) => ({
                              ...current,
                              patient: undefined,
                            }));
                          }}
                          className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-slate-50"
                        >
                          <PatientAvatar
                            name={patient.firstName}
                            src={patient.photoUrl}
                            size="sm"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[12.5px] font-medium text-ink">
                              {patient.firstName} {patient.lastName}
                            </span>
                            <span className="mt-0.5 block truncate text-[11px] text-muted">
                              {patient.age} yrs · {patient.gender} · {patient.phone}
                            </span>
                          </span>
                          <span className="text-[10.5px] text-subtle">
                            {formatShortDate(patient.createdAt)}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="admit-ward" label="Ward" required>
            <div className="relative">
              <select
                id="admit-ward"
                value={wardId}
                onChange={(event) => chooseWard(event.target.value)}
                className={cn(
                  inputClassName,
                  "appearance-none pr-8 text-[13px]",
                )}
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
            id="admit-bed"
            label="Bed"
            required
            error={fieldErrors.bed}
            hint={
              ward && beds.length === 0
                ? "No beds are available in this ward."
                : undefined
            }
          >
            <div className="relative">
              <select
                id="admit-bed"
                value={bedId}
                onChange={(event) => {
                  setBedId(event.target.value);
                  setFieldErrors((current) => ({ ...current, bed: undefined }));
                }}
                disabled={!ward || beds.length === 0}
                className={cn(
                  inputClassName,
                  "appearance-none pr-8 text-[13px]",
                )}
                aria-invalid={Boolean(fieldErrors.bed)}
              >
                <option value="">Select bed</option>
                {beds.map((bed) => (
                  <option key={bed.id} value={bed.id}>
                    Bed {bed.label}
                    {bed.notes ? ` · ${bed.notes}` : ""}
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

        {wards.length === 0 ? (
          <p
            role="status"
            className="rounded-lg border border-amber-200 bg-warning-soft px-3 py-2.5 text-[12px] leading-5 text-warning"
          >
            No wards are configured yet. Ask an administrator to add wards and beds
            before admitting patients.
          </p>
        ) : null}

        <Field
          id="admit-doctor"
          label="Attending doctor"
          hint="Optional. The doctor can be assigned or changed later."
        >
          <div className="relative">
            <select
              id="admit-doctor"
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

        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="admit-date" label="Admission date" required>
            <Input
              id="admit-date"
              type="datetime-local"
              value={admissionDate}
              onChange={(event) => setAdmissionDate(event.target.value)}
            />
          </Field>

          <Field
            id="admit-expected"
            label="Expected discharge"
            hint="Optional planning date; can be updated later."
          >
            <Input
              id="admit-expected"
              type="date"
              value={expectedDischargeDate}
              min={admissionDate.slice(0, 10)}
              onChange={(event) => setExpectedDischargeDate(event.target.value)}
            />
          </Field>
        </div>

        <Field id="admit-reason" label="Reason for admission">
          <Input
            id="admit-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="e.g. Chest pain evaluation and monitoring"
            maxLength={500}
          />
        </Field>

        <Field id="admit-notes" label="Admission notes" hint="Optional handover notes for the ward team.">
          <textarea
            id="admit-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={3}
            maxLength={4000}
            className={cn(inputClassName, "h-auto resize-y py-2 leading-6")}
            placeholder="Allergies, mobility, special requirements…"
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
