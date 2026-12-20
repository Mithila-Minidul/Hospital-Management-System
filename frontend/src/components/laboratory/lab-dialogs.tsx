"use client";

import { useEffect, useMemo, useState } from "react";
import { AppIcon } from "@/components/app-icon";
import { DoctorAvatar } from "@/components/staff/doctor-avatar";
import { PatientAvatar } from "@/components/patients/patient-avatar";
import { Modal } from "@/components/staff/staff-dialog";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, inputClassName } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import {
  ApiError,
  MAX_PAGE_SIZE,
  cancelLabTestRequest,
  collectLabTestRequest,
  createLabTestRequest,
  doctorsRequest,
  enterLabResultRequest,
  labCatalogRequest,
  patientsRequest,
  updateLabTestRequest,
  verifyLabTestRequest,
  type DoctorSummary,
  type EnterLabResultInput,
  type LabCatalogEntry,
  type LabPriority,
  type LabSampleType,
  type LabTest,
  type PatientSummary,
} from "@/lib/api";
import { formatCurrency, formatShortDate } from "@/lib/format";
import {
  LAB_PRIORITY_OPTIONS,
  LAB_SAMPLE_OPTIONS,
} from "./laboratory-utils";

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

function useLabCatalog(open: boolean) {
  const [catalog, setCatalog] = useState<LabCatalogEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!open) return;
    let active = true;

    void labCatalogRequest()
      .then((result) => {
        if (active) {
          setCatalog(result.items.filter((entry) => entry.isActive));
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setCatalog([]);
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [open]);

  return { catalog, loading };
}

export function LabOrderDialog({
  open,
  onClose,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  onSuccess: (test: LabTest) => void;
}) {
  const doctors = useDoctors(open);
  const { catalog, loading: catalogLoading } = useLabCatalog(open);

  const [patients, setPatients] = useState<PatientSummary[]>([]);
  const [patientSearch, setPatientSearch] = useState("");
  const [patientId, setPatientId] = useState("");
  const [patientsLoading, setPatientsLoading] = useState(false);

  const [doctorId, setDoctorId] = useState("");
  const [catalogId, setCatalogId] = useState("");
  const [priority, setPriority] = useState<LabPriority>("ROUTINE");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    patient?: string;
    doctor?: string;
    test?: string;
  }>({});

  const selectedPatient =
    patients.find((patient) => patient.id === patientId) ?? null;
  const selectedDoctor =
    doctors.find((doctor) => doctor.id === doctorId) ?? null;
  const selectedTest =
    catalog.find((entry) => entry.id === catalogId) ?? null;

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

  async function submit() {
    const nextErrors: {
      patient?: string;
      doctor?: string;
      test?: string;
    } = {};

    if (!patientId) nextErrors.patient = "Select the patient this order is for.";
    if (!doctorId) nextErrors.doctor = "Select the ordering clinician.";
    if (!catalogId) nextErrors.test = "Select a test from the catalogue.";

    setFieldErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    setError(null);

    try {
      const test = await createLabTestRequest({
        patientId,
        doctorId,
        catalogId,
        priority,
        notes: notes.trim() || undefined,
      });

      onSuccess(test);
    } catch (submitError) {
      setError(
        submitError instanceof ApiError
          ? submitError.message
          : "The laboratory order could not be created. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New laboratory order"
      description="Raise a test order for a patient and send it to the laboratory worklist."
      className="max-w-[640px]"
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
            {saving ? "Requesting…" : "Create order"}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <Field
          id="lab-order-patient"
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
                  id="lab-order-patient"
                  type="search"
                  value={patientSearch}
                  onChange={(event) => setPatientSearch(event.target.value)}
                  placeholder="Search by patient name or phone"
                  className="pl-9"
                  autoComplete="off"
                  aria-invalid={Boolean(fieldErrors.patient)}
                />
              </div>

              <div className="max-h-40 overflow-y-auto rounded-lg border border-line">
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
                              {patient.age} yrs · {patient.gender} ·{" "}
                              {patient.phone}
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
          <Field
            id="lab-order-doctor"
            label="Ordering clinician"
            required
            error={fieldErrors.doctor}
          >
            <div className="relative">
              <select
                id="lab-order-doctor"
                value={doctorId}
                onChange={(event) => {
                  setDoctorId(event.target.value);
                  setFieldErrors((current) => ({
                    ...current,
                    doctor: undefined,
                  }));
                }}
                className={cn(
                  inputClassName,
                  "appearance-none pr-8 text-[13px]",
                )}
              >
                <option value="">Select clinician</option>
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

          <Field
            id="lab-order-priority"
            label="Priority"
            hint="STAT orders are flagged on the worklist immediately."
          >
            <div className="relative">
              <select
                id="lab-order-priority"
                value={priority}
                onChange={(event) =>
                  setPriority(event.target.value as LabPriority)
                }
                className={cn(
                  inputClassName,
                  "appearance-none pr-8 text-[13px]",
                )}
              >
                {LAB_PRIORITY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label} — {option.description}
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

        <Field
          id="lab-order-test"
          label="Test"
          required
          error={fieldErrors.test}
          hint={
            catalogLoading
              ? "Loading the test catalogue…"
              : catalog.length === 0
                ? "No active tests are configured yet. An administrator must add them to the catalogue."
                : undefined
          }
        >
          <div className="relative">
            <select
              id="lab-order-test"
              value={catalogId}
              onChange={(event) => {
                setCatalogId(event.target.value);
                setFieldErrors((current) => ({ ...current, test: undefined }));
              }}
              disabled={catalogLoading || catalog.length === 0}
              className={cn(inputClassName, "appearance-none pr-8 text-[13px]")}
              aria-invalid={Boolean(fieldErrors.test)}
            >
              <option value="">Select test</option>
              {catalog.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name} · {entry.categoryLabel} ·{" "}
                  {formatCurrency(entry.price)}
                </option>
              ))}
            </select>
            <AppIcon
              name="chevronDown"
              className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-subtle"
            />
          </div>
        </Field>

        {selectedTest ? (
          <div className="rounded-lg border border-brand-200 bg-brand-50/50 px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[13px] font-semibold text-ink">
                  {selectedTest.name}
                </p>
                <p className="mt-0.5 text-[11px] text-muted">
                  {selectedTest.categoryLabel} ·{" "}
                  {selectedTest.sampleTypeLabel} ·{" "}
                  {selectedTest.turnaroundHours} h turnaround
                </p>
              </div>
              <p className="text-[15px] font-semibold text-ink">
                {formatCurrency(selectedTest.price)}
              </p>
            </div>
            {selectedTest.referenceRange ? (
              <p className="mt-2 border-t border-brand-200/60 pt-2 text-[11px] leading-5 text-muted">
                Reference range: {selectedTest.referenceRange}
              </p>
            ) : null}
          </div>
        ) : null}

        <Field
          id="lab-order-notes"
          label="Clinical notes"
          hint="Optional. Preparations, suspected diagnosis or instructions for the laboratory."
        >
          <textarea
            id="lab-order-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={3}
            maxLength={2000}
            className={cn(inputClassName, "h-auto resize-y py-2 leading-6")}
            placeholder="e.g. Fasting sample, suspected dengue, repeat after transfusion…"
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

export function CollectSampleDialog({
  open,
  test,
  onClose,
  onSuccess,
}: {
  open: boolean;
  test: LabTest;
  onClose: () => void;
  onSuccess: (test: LabTest) => void;
}) {
  const [sampleType, setSampleType] = useState<LabSampleType>(test.sampleType);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setSaving(true);
    setError(null);

    try {
      const updated = await collectLabTestRequest(test.id, {
        sampleType,
        notes: notes.trim() || undefined,
      });
      onSuccess(updated);
    } catch (submitError) {
      setError(
        submitError instanceof ApiError
          ? submitError.message
          : "The sample could not be logged. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Log sample collection"
      description={`Record the sample for ${test.testName} — ${test.patient.fullName}.`}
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
            {saving ? "Saving…" : "Mark collected"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-lg border border-line bg-slate-50/70 px-3.5 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
            Ordered test
          </p>
          <p className="mt-1 text-[13px] font-medium text-ink">
            {test.testName}
          </p>
          <p className="mt-0.5 text-[11.5px] text-muted">
            {test.categoryLabel} · expected {test.sampleTypeLabel}
          </p>
        </div>

        <Field id="lab-collect-sample" label="Sample type" required>
          <div className="relative">
            <select
              id="lab-collect-sample"
              value={sampleType}
              onChange={(event) =>
                setSampleType(event.target.value as LabSampleType)
              }
              className={cn(inputClassName, "appearance-none pr-8 text-[13px]")}
            >
              {LAB_SAMPLE_OPTIONS.map((option) => (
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
        </Field>

        <Field
          id="lab-collect-notes"
          label="Collection note"
          hint="Optional. Tube type, collection site or any difficulty encountered."
        >
          <textarea
            id="lab-collect-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={3}
            maxLength={2000}
            className={cn(inputClassName, "h-auto resize-y py-2 leading-6")}
            placeholder="e.g. EDTA tube, left antecubital fossa, good flow…"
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

export function EnterResultDialog({
  open,
  test,
  onClose,
  onSuccess,
}: {
  open: boolean;
  test: LabTest;
  onClose: () => void;
  onSuccess: (test: LabTest) => void;
}) {
  const [summary, setSummary] = useState(test.resultSummary ?? "");
  const [data, setData] = useState(test.resultData ?? "");
  const [reference, setReference] = useState(test.referenceRange ?? "");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (summary.trim().length === 0) {
      setError("Enter a short result summary before saving.");
      return;
    }

    setSaving(true);
    setError(null);

    const input: EnterLabResultInput = {
      resultSummary: summary.trim(),
      resultData: data.trim() || undefined,
      referenceRange: reference.trim() || undefined,
      notes: notes.trim() || undefined,
    };

    try {
      const updated = await enterLabResultRequest(test.id, input);
      onSuccess(updated);
    } catch (submitError) {
      setError(
        submitError instanceof ApiError
          ? submitError.message
          : "The result could not be saved. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Enter result"
      description={`Record the analysis outcome for ${test.testName}. A second reviewer verifies before release.`}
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
            {saving ? "Saving…" : "Save result"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field
          id="lab-result-summary"
          label="Result summary"
          required
          hint="One line the requesting doctor sees first, for example “Mild normocytic anaemia”."
        >
          <Input
            id="lab-result-summary"
            value={summary}
            onChange={(event) => setSummary(event.target.value)}
            maxLength={500}
            placeholder="e.g. Within reference range"
          />
        </Field>

        <Field
          id="lab-result-data"
          label="Full result"
          hint="Optional. Paste the analyser output or structured values, one per line."
        >
          <textarea
            id="lab-result-data"
            value={data}
            onChange={(event) => setData(event.target.value)}
            rows={6}
            maxLength={8000}
            className={cn(
              inputClassName,
              "h-auto resize-y py-2 font-mono text-[12.5px] leading-6",
            )}
            placeholder={"Haemoglobin: 11.4 g/dL\nWhite cell count: 6.8 ×10⁹/L\nPlatelets: 248 ×10⁹/L"}
          />
        </Field>

        <Field
          id="lab-result-reference"
          label="Reference range"
          hint="Shown beside the result so the clinician can interpret it."
        >
          <Input
            id="lab-result-reference"
            value={reference}
            onChange={(event) => setReference(event.target.value)}
            maxLength={300}
            placeholder="e.g. Hb 13.0–17.0 g/dL"
          />
        </Field>

        <Field
          id="lab-result-notes"
          label="Laboratory comment"
          hint="Optional. Interference, repeat runs or clinical advice."
        >
          <textarea
            id="lab-result-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={2}
            maxLength={2000}
            className={cn(inputClassName, "h-auto resize-y py-2 leading-6")}
            placeholder="e.g. Sample slightly haemolysed; repeat recommended in 48 hours…"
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

export function VerifyResultDialog({
  open,
  test,
  onClose,
  onSuccess,
}: {
  open: boolean;
  test: LabTest;
  onClose: () => void;
  onSuccess: (test: LabTest) => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setSaving(true);
    setError(null);

    try {
      const updated = await verifyLabTestRequest(test.id);
      onSuccess(updated);
    } catch (submitError) {
      setError(
        submitError instanceof ApiError
          ? submitError.message
          : "The result could not be released. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Verify & release result"
      description={`Release the verified result for ${test.testName} to ${test.doctor.fullName}.`}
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
            {saving ? "Releasing…" : "Verify & release"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-lg border border-line bg-slate-50/70 px-4 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
            Result summary
          </p>
          <p className="mt-1 text-[13.5px] font-medium leading-6 text-ink">
            {test.resultSummary ?? "No summary recorded"}
          </p>
          {test.referenceRange ? (
            <p className="mt-2 border-t border-line pt-2 text-[11.5px] text-muted">
              Reference range: {test.referenceRange}
            </p>
          ) : null}
        </div>

        <p className="text-[12.5px] leading-6 text-muted">
          Check the values against the reference range before releasing. Once
          verified, the result is visible to the requesting clinician and cannot
          be cancelled.
        </p>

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

export function CancelLabTestDialog({
  open,
  test,
  onClose,
  onSuccess,
}: {
  open: boolean;
  test: LabTest;
  onClose: () => void;
  onSuccess: (test: LabTest) => void;
}) {
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (reason.trim().length < 2) {
      setError("Enter a reason for cancelling this order.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const updated = await cancelLabTestRequest(test.id, {
        reason: reason.trim(),
      });
      onSuccess(updated);
    } catch (submitError) {
      setError(
        submitError instanceof ApiError
          ? submitError.message
          : "The order could not be cancelled. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Cancel laboratory order"
      description={`Cancel ${test.testName} for ${test.patient.fullName}. The reason is kept in the audit trail.`}
      footer={
        <>
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={saving}
            className="h-9"
          >
            Keep order
          </Button>
          <Button
            variant="danger"
            onClick={() => void submit()}
            disabled={saving}
            className="h-9"
          >
            {saving ? "Cancelling…" : "Cancel order"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field id="lab-cancel-reason" label="Cancellation reason" required>
          <textarea
            id="lab-cancel-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={3}
            maxLength={500}
            className={cn(inputClassName, "h-auto resize-y py-2 leading-6")}
            placeholder="e.g. Duplicate request, sample rejected, test no longer required…"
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

export function EditLabOrderDialog({
  open,
  test,
  onClose,
  onSuccess,
}: {
  open: boolean;
  test: LabTest;
  onClose: () => void;
  onSuccess: (test: LabTest) => void;
}) {
  const doctors = useDoctors(open);
  const [doctorId, setDoctorId] = useState(test.doctor.id);
  const [priority, setPriority] = useState<LabPriority>(test.priority);
  const [sampleType, setSampleType] = useState<LabSampleType>(test.sampleType);
  const [reference, setReference] = useState(test.referenceRange ?? "");
  const [notes, setNotes] = useState(test.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const doctorOptions = useMemo(
    () =>
      doctors.some((doctor) => doctor.id === test.doctor.id)
        ? doctors.map((doctor) => ({
            id: doctor.id,
            fullName: doctor.fullName,
            avatarUrl: doctor.avatarUrl,
            specialization: doctor.specialization,
          }))
        : [
            {
              id: test.doctor.id,
              fullName: test.doctor.fullName,
              avatarUrl: test.doctor.avatarUrl,
              specialization: test.doctor.specialization,
            },
            ...doctors.map((doctor) => ({
              id: doctor.id,
              fullName: doctor.fullName,
              avatarUrl: doctor.avatarUrl,
              specialization: doctor.specialization,
            })),
          ],
    [doctors, test.doctor],
  );
  const selectedDoctor = doctorOptions.find(
    (doctor) => doctor.id === doctorId,
  );

  async function submit() {
    setSaving(true);
    setError(null);

    try {
      const updated = await updateLabTestRequest(test.id, {
        doctorId,
        priority,
        sampleType,
        referenceRange: reference.trim(),
        notes: notes.trim(),
      });
      onSuccess(updated);
    } catch (submitError) {
      setError(
        submitError instanceof ApiError
          ? submitError.message
          : "The order could not be updated. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Edit laboratory order"
      description="Update the ordering clinician, priority, sample type and instructions."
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
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field id="lab-edit-doctor" label="Ordering clinician">
          <div className="relative">
            <select
              id="lab-edit-doctor"
              value={doctorId}
              onChange={(event) => setDoctorId(event.target.value)}
              className={cn(inputClassName, "appearance-none pr-8 text-[13px]")}
            >
              {doctorOptions.map((doctor) => (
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
          <Field id="lab-edit-priority" label="Priority">
            <div className="relative">
              <select
                id="lab-edit-priority"
                value={priority}
                onChange={(event) =>
                  setPriority(event.target.value as LabPriority)
                }
                className={cn(
                  inputClassName,
                  "appearance-none pr-8 text-[13px]",
                )}
              >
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
          </Field>

          <Field id="lab-edit-sample" label="Sample type">
            <div className="relative">
              <select
                id="lab-edit-sample"
                value={sampleType}
                onChange={(event) =>
                  setSampleType(event.target.value as LabSampleType)
                }
                className={cn(
                  inputClassName,
                  "appearance-none pr-8 text-[13px]",
                )}
              >
                {LAB_SAMPLE_OPTIONS.map((option) => (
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
          </Field>
        </div>

        <Field id="lab-edit-reference" label="Reference range">
          <Input
            id="lab-edit-reference"
            value={reference}
            onChange={(event) => setReference(event.target.value)}
            maxLength={300}
          />
        </Field>

        <Field id="lab-edit-notes" label="Clinical notes">
          <textarea
            id="lab-edit-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={3}
            maxLength={2000}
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
