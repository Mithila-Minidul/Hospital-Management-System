"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AppIcon } from "@/components/app-icon";
import { PrintDocumentHeader } from "@/components/print/print-document-header";
import { SectionPage } from "@/components/section-page";
import { Badge } from "@/components/ui/badge";
import { DoctorAvatar } from "@/components/staff/doctor-avatar";
import { PatientAvatar } from "@/components/patients/patient-avatar";
import { Button, buttonClassName } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input, inputClassName } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Modal } from "@/components/staff/staff-dialog";
import { useAppSession } from "@/lib/app-session";
import {
  ApiError,
  addPrescriptionRequest,
  medicineOptionsRequest,
  recordRequest,
  updateRecordRequest,
  type MedicalRecord,
  type MedicalRecordStatus,
  type MedicineOption,
} from "@/lib/api";
import { cn } from "@/lib/cn";
import {
  formatDate,
  formatDateOnly,
  formatShortDate,
  formatTime,
  formatUpdatedAt,
} from "@/lib/format";
import { hasAnyPermission } from "@/lib/permissions";

type LoadState = "loading" | "ready" | "error" | "missing";

type RxRow = { medicineId: string; quantity: string; dosage: string };

function statusTone(
  status: MedicalRecordStatus,
): "brand" | "success" | "warning" | "neutral" {
  return status === "FINAL" ? "success" : "warning";
}

export function MedicalRecordDetailClient({
  recordId,
}: {
  recordId: string;
}) {
  const [record, setRecord] = useState<MedicalRecord | null>(null);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    recordRequest(recordId)
      .then((data) => {
        if (!active) return;
        setRecord(data);
        setLoadState("ready");
      })
      .catch((error: unknown) => {
        if (!active) return;

        if (error instanceof ApiError && error.status === 404) {
          setLoadState("missing");
          return;
        }

        setLoadState("error");
      });

    return () => {
      active = false;
    };
  }, [recordId, reloadKey]);

  if (loadState === "loading") {
    return (
      <SectionPage
        title="Medical record"
        description="Consultation notes, diagnosis and prescriptions."
        backHref="/medical-records"
        backLabel="Medical records"
      >
        <RecordDetailSkeleton />
      </SectionPage>
    );
  }

  if (loadState === "missing") {
    return (
      <SectionPage
        title="Medical record not found"
        description="The record you requested is not available."
        backHref="/medical-records"
        backLabel="Medical records"
      >
        <Card className="max-w-[680px] p-6 sm:p-8">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-warning-soft text-warning">
            <AppIcon name="alert" className="h-5 w-5" />
          </span>
          <h2 className="mt-4 text-[20px] font-semibold tracking-[-0.02em] text-ink">
            This record does not exist
          </h2>
          <p className="mt-2 text-[13px] leading-6 text-muted">
            It may have been removed, or the link is no longer valid.
          </p>
          <Link
            href="/medical-records"
            className={buttonClassName({
              variant: "secondary",
              className: "mt-5 h-9",
            })}
          >
            <AppIcon name="arrowLeft" className="h-4 w-4" />
            Back to records
          </Link>
        </Card>
      </SectionPage>
    );
  }

  if (loadState === "error" || !record) {
    return (
      <SectionPage
        title="Medical record"
        description="Consultation notes, diagnosis and prescriptions."
        backHref="/medical-records"
        backLabel="Medical records"
      >
        <Card className="max-w-[680px] p-6 sm:p-8">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-danger-soft text-danger">
            <AppIcon name="alert" className="h-5 w-5" />
          </span>
          <h2 className="mt-4 text-[20px] font-semibold tracking-[-0.02em] text-ink">
            We could not open this record
          </h2>
          <p className="mt-2 text-[13px] leading-6 text-muted">
            The records service did not respond. Check your connection and try
            again.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button
              onClick={() => {
                setLoadState("loading");
                setReloadKey((key) => key + 1);
              }}
            >
              Try again
            </Button>
            <Link
              href="/medical-records"
              className={buttonClassName({
                variant: "secondary",
                className: "h-10",
              })}
            >
              Back to records
            </Link>
          </div>
        </Card>
      </SectionPage>
    );
  }

  return (
    <RecordDetail
      record={record}
      onChanged={() => setReloadKey((key) => key + 1)}
    />
  );
}

function RecordDetail({
  record,
  onChanged,
}: {
  record: MedicalRecord;
  onChanged: () => void;
}) {
  const user = useAppSession();
  const canWrite = hasAnyPermission(user.permissions, ["records:write"]);

  const [showEdit, setShowEdit] = useState(false);
  const [showPrescription, setShowPrescription] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [diagnosis, setDiagnosis] = useState(record.diagnosis);
  const [symptoms, setSymptoms] = useState(record.symptoms ?? "");
  const [treatment, setTreatment] = useState(record.treatment ?? "");
  const [notes, setNotes] = useState(record.notes ?? "");
  const [followUpDate, setFollowUpDate] = useState(
    record.followUpDate?.slice(0, 10) ?? "",
  );
  const [status, setStatus] = useState<MedicalRecordStatus>(record.status);

  const [medicines, setMedicines] = useState<MedicineOption[]>([]);
  const [rows, setRows] = useState<RxRow[]>([]);

  useEffect(() => {
    let active = true;

    medicineOptionsRequest()
      .then((result) => {
        if (active) setMedicines(result.items);
      })
      .catch(() => {
        // The prescription modal still opens; the list may be empty.
      });

    return () => {
      active = false;
    };
  }, []);

  function openEdit() {
    setDiagnosis(record.diagnosis);
    setSymptoms(record.symptoms ?? "");
    setTreatment(record.treatment ?? "");
    setNotes(record.notes ?? "");
    setFollowUpDate(record.followUpDate?.slice(0, 10) ?? "");
    setStatus(record.status);
    setFormError(null);
    setShowEdit(true);
  }

  function openPrescription() {
    setRows([{ medicineId: "", quantity: "1", dosage: "" }]);
    setFormError(null);
    setShowPrescription(true);
  }

  function updateRow(index: number, patch: Partial<RxRow>) {
    setRows((prev) =>
      prev.map((row, rowIndex) =>
        rowIndex === index ? { ...row, ...patch } : row,
      ),
    );
  }

  async function saveEdit() {
    if (!diagnosis.trim()) {
      setFormError("Enter a diagnosis");
      return;
    }

    setSaving(true);
    setFormError(null);

    try {
      await updateRecordRequest(record.id, {
        diagnosis: diagnosis.trim(),
        symptoms: symptoms.trim() || null,
        treatment: treatment.trim() || null,
        notes: notes.trim() || null,
        followUpDate: followUpDate || null,
        status,
      });
      setShowEdit(false);
      onChanged();
    } catch (error) {
      setFormError(
        error instanceof ApiError
          ? error.message
          : "Failed to update the record. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function savePrescription() {
    const items = rows
      .filter(
        (row) =>
          row.medicineId && Number(row.quantity) > 0 && row.dosage.trim(),
      )
      .map((row) => ({
        medicineId: row.medicineId,
        quantity: Number(row.quantity),
        dosage: row.dosage.trim(),
      }));

    if (items.length === 0) {
      setFormError("Add at least one medicine with a dosage");
      return;
    }

    setSaving(true);
    setFormError(null);

    try {
      await addPrescriptionRequest(record.id, { items });
      setShowPrescription(false);
      onChanged();
    } catch (error) {
      setFormError(
        error instanceof ApiError
          ? error.message
          : "Failed to add the prescription. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  const actions = (
    <>
      <Button
        variant="secondary"
        onClick={() => window.print()}
        className="h-9"
      >
        <AppIcon name="file" className="h-4 w-4" />
        Print report
      </Button>
      {canWrite ? (
        <Button variant="secondary" onClick={openEdit} className="h-9">
          <AppIcon name="edit" className="h-4 w-4" />
          Edit record
        </Button>
      ) : null}
      {canWrite ? (
        <Button onClick={openPrescription} className="h-9">
          <AppIcon name="plus" className="h-4 w-4" />
          Add prescription
        </Button>
      ) : null}
    </>
  );

  return (
    <SectionPage
      title="Medical record"
      description={`${record.patient.fullName} · ${record.doctor.department.name}`}
      actions={actions}
      backHref="/medical-records"
      backLabel="Medical records"
      printHeader={
        <PrintDocumentHeader
          documentLabel="Medical record"
          title={record.diagnosis}
          description={`Patient: ${record.patient.fullName} · ${record.patient.age} yrs · ${record.patient.gender} · ${record.doctor.fullName} (${record.doctor.specialization}, ${record.doctor.department.name})`}
          meta={[
            `Recorded: ${formatDate(record.createdAt)} at ${formatTime(record.createdAt)}`,
            `Follow-up: ${record.followUpDate ? formatDateOnly(record.followUpDate) : "Not scheduled"}`,
            `Status: ${record.statusLabel}`,
          ]}
          badge={
            <Badge tone={statusTone(record.status)}>{record.statusLabel}</Badge>
          }
        />
      }
    >
      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <Card className="p-5 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <PatientAvatar
                  name={record.patient.fullName}
                  src={record.patient.photoUrl}
                  size="lg"
                />
                <div>
                  <p className="text-[20px] font-semibold tracking-[-0.02em] text-ink">
                    {record.patient.fullName}
                  </p>
                  <div className="mt-0.5 flex items-center gap-1.5">
                    <DoctorAvatar
                      name={record.doctor.fullName}
                      src={record.doctor.avatarUrl}
                      size="xs"
                      className="h-4 w-4 text-[7px]"
                    />
                    <p className="text-[12.5px] text-muted">
                      {record.doctor.fullName} · {record.doctor.specialization}
                    </p>
                  </div>
                </div>
              </div>
              <Badge
                tone={statusTone(record.status)}
                className="shrink-0 text-[11px] py-1.5"
              >
                {record.statusLabel}
              </Badge>
            </div>

            <dl className="mt-6 grid gap-3 sm:grid-cols-2">
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                  Recorded
                </dt>
                <dd className="mt-1 text-[13.5px] font-medium text-ink">
                  {formatDate(record.createdAt)}
                  <span className="ml-2 text-[12px] font-normal text-muted">
                    {formatTime(record.createdAt)}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                  Follow-up
                </dt>
                <dd className="mt-1 text-[13.5px] font-medium text-ink">
                  {record.followUpDate
                    ? formatDateOnly(record.followUpDate)
                    : "Not scheduled"}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                  Linked appointment
                </dt>
                <dd className="mt-1 text-[13px] text-muted">
                  {record.appointment ? (
                    <Link
                      href={`/appointments/${record.appointment.id}`}
                      className="inline-flex items-center gap-1.5 font-medium text-brand-700 hover:text-brand-800"
                    >
                      <AppIcon name="appointments" className="h-3.5 w-3.5" />
                      {formatDate(record.appointment.dateTime)} at{" "}
                      {formatTime(record.appointment.dateTime)}
                      <span className="text-subtle">
                        · {record.appointment.statusLabel}
                      </span>
                    </Link>
                  ) : (
                    "Standalone record (no linked appointment)"
                  )}
                </dd>
              </div>
            </dl>
          </Card>

          <Card className="p-5 sm:p-6">
            <h3 className="text-[13px] font-semibold text-ink">Diagnosis</h3>
            <p className="mt-2 text-[15px] font-medium text-ink">
              {record.diagnosis}
            </p>

            {record.symptoms ? (
              <div className="mt-5">
                <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                  Symptoms
                </dt>
                <dd className="mt-1 whitespace-pre-wrap text-[13px] leading-6 text-ink">
                  {record.symptoms}
                </dd>
              </div>
            ) : null}

            {record.treatment ? (
              <div className="mt-5">
                <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                  Treatment
                </dt>
                <dd className="mt-1 whitespace-pre-wrap text-[13px] leading-6 text-ink">
                  {record.treatment}
                </dd>
              </div>
            ) : null}

            {record.notes ? (
              <div className="mt-5">
                <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                  Notes
                </dt>
                <dd className="mt-1 whitespace-pre-wrap text-[13px] leading-6 text-muted">
                  {record.notes}
                </dd>
              </div>
            ) : null}
          </Card>

          <Card className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-[13px] font-semibold text-ink">
                Prescriptions
              </h3>
              <Badge tone="neutral">
                {record.prescriptions.length}
              </Badge>
            </div>

            {record.prescriptions.length === 0 ? (
              <p className="mt-4 rounded-lg border border-dashed border-line-strong bg-slate-50/60 px-3 py-4 text-[12px] text-muted">
                No medicines were prescribed for this visit.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {record.prescriptions.map((prescription) => (
                  <div
                    key={prescription.id}
                    className="rounded-lg border border-line p-4"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <AppIcon
                        name="pharmacy"
                        className="h-4 w-4 text-brand-700"
                      />
                      <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                        Prescription · {formatShortDate(prescription.createdAt)}
                      </span>
                      <Badge tone="neutral" className="ml-auto">
                        {prescription.statusLabel}
                      </Badge>
                    </div>
                    <ul className="mt-3 divide-y divide-line">
                      {prescription.items.map((item) => (
                        <li
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2 text-[12.5px]"
                        >
                          <span className="font-medium text-ink">
                            {item.medicine}
                          </span>
                          <span className="text-muted">
                            × {item.quantity}
                            <span className="text-subtle"> · {item.dosage}</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                    {prescription.notes ? (
                      <p className="mt-2 text-[11.5px] text-muted">
                        {prescription.notes}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <aside className="space-y-5">
          <Card className="p-5">
            <div className="flex items-center gap-2.5">
              <PatientAvatar
                name={record.patient.fullName}
                src={record.patient.photoUrl}
                size="sm"
              />
              <h3 className="text-[13px] font-semibold text-ink">Patient</h3>
            </div>
            <dl className="mt-3 space-y-2 text-[12.5px]">
              <div className="flex justify-between gap-3">
                <dt className="text-subtle">Age / Gender</dt>
                <dd className="text-right text-ink">
                  {record.patient.age} yrs · {record.patient.gender}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-subtle">Date of birth</dt>
                <dd className="text-right text-ink">
                  {formatDateOnly(record.patient.dateOfBirth)}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-subtle">Phone</dt>
                <dd className="text-right text-ink">{record.patient.phone}</dd>
              </div>
            </dl>
            <Link
              href={`/patients/${record.patient.id}`}
              className="mt-4 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-brand-700 hover:text-brand-800"
            >
              <AppIcon name="chevronRight" className="h-3.5 w-3.5" />
              Open patient record
            </Link>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2.5">
              <DoctorAvatar
                name={record.doctor.fullName}
                src={record.doctor.avatarUrl}
                size="sm"
              />
              <h3 className="text-[13px] font-semibold text-ink">Doctor</h3>
            </div>
            <p className="mt-2 text-[13px] font-medium text-ink">
              {record.doctor.fullName}
            </p>
            <p className="mt-0.5 text-[12px] text-muted">
              {record.doctor.specialization}
            </p>
            <Link
              href={`/staff/doctors/${record.doctor.id}`}
              className="mt-4 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-brand-700 hover:text-brand-800"
            >
              <AppIcon name="chevronRight" className="h-3.5 w-3.5" />
              Open doctor profile
            </Link>
          </Card>

          <div className="rounded-lg border border-line bg-slate-50/50 p-4 text-[11px] text-muted">
            <p className="font-medium text-subtle">Audit</p>
            <dl className="mt-2 grid gap-1.5">
              <dt>Last updated</dt>
              <dd className="text-right">{formatUpdatedAt(record.updatedAt)}</dd>
            </dl>
          </div>
        </aside>
      </div>

      {showEdit ? (
        <Modal
          open={showEdit}
          onClose={() => {
            if (!saving) setShowEdit(false);
          }}
          title="Edit medical record"
          description="Update the consultation notes and status for this visit."
          footer={
            <>
              <Button
                variant="secondary"
                onClick={() => setShowEdit(false)}
                disabled={saving}
                className="h-9"
              >
                Cancel
              </Button>
              <Button
                onClick={() => void saveEdit()}
                disabled={saving}
                className="h-9"
              >
                {saving ? (
                  <>
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    Saving…
                  </>
                ) : (
                  <>
                    <AppIcon name="check" className="h-4 w-4" />
                    Save changes
                  </>
                )}
              </Button>
            </>
          }
        >
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void saveEdit();
            }}
            className="space-y-4"
          >
            {formError ? (
              <p role="alert" className="text-[12px] text-danger">
                {formError}
              </p>
            ) : null}

            <Field id="edit-diagnosis" label="Diagnosis" required>
              <Input
                id="edit-diagnosis"
                value={diagnosis}
                onChange={(event) => setDiagnosis(event.target.value)}
                className="h-9"
                maxLength={500}
              />
            </Field>

            <Field id="edit-symptoms" label="Symptoms">
              <textarea
                id="edit-symptoms"
                value={symptoms}
                onChange={(event) => setSymptoms(event.target.value)}
                className={cn(inputClassName, "min-h-[70px] py-2")}
                maxLength={1000}
              />
            </Field>

            <Field id="edit-treatment" label="Treatment">
              <textarea
                id="edit-treatment"
                value={treatment}
                onChange={(event) => setTreatment(event.target.value)}
                className={cn(inputClassName, "min-h-[80px] py-2")}
                maxLength={2000}
              />
            </Field>

            <Field id="edit-notes" label="Notes">
              <textarea
                id="edit-notes"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                className={cn(inputClassName, "min-h-[70px] py-2")}
                maxLength={4000}
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="edit-follow-up" label="Follow-up date">
                <Input
                  id="edit-follow-up"
                  type="date"
                  value={followUpDate}
                  onChange={(event) => setFollowUpDate(event.target.value)}
                  className="h-9"
                />
              </Field>
              <Field id="edit-status" label="Status">
                <select
                  id="edit-status"
                  value={status}
                  onChange={(event) =>
                    setStatus(event.target.value as MedicalRecordStatus)
                  }
                  className={cn(inputClassName, "h-9")}
                >
                  <option value="FINAL">Final</option>
                  <option value="DRAFT">Draft</option>
                </select>
              </Field>
            </div>
          </form>
        </Modal>
      ) : null}

      {showPrescription ? (
        <Modal
          open={showPrescription}
          onClose={() => {
            if (!saving) setShowPrescription(false);
          }}
          title="Add prescription"
          description="Record the medicines for this visit. Pharmacy will dispense them."
          footer={
            <>
              <Button
                variant="secondary"
                onClick={() => setShowPrescription(false)}
                disabled={saving}
                className="h-9"
              >
                Cancel
              </Button>
              <Button
                onClick={() => void savePrescription()}
                disabled={saving}
                className="h-9"
              >
                {saving ? (
                  <>
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    Saving…
                  </>
                ) : (
                  <>
                    <AppIcon name="check" className="h-4 w-4" />
                    Add prescription
                  </>
                )}
              </Button>
            </>
          }
        >
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void savePrescription();
            }}
            className="space-y-3"
          >
            {formError ? (
              <p role="alert" className="text-[12px] text-danger">
                {formError}
              </p>
            ) : null}

            {rows.map((row, index) => (
              <div key={index} className="space-y-2 rounded-lg border border-line p-3">
                <select
                  value={row.medicineId}
                  onChange={(event) =>
                    updateRow(index, { medicineId: event.target.value })
                  }
                  className={cn(inputClassName, "h-9 text-[12.5px]")}
                  aria-label="Medicine"
                >
                  <option value="">Select medicine</option>
                  {medicines.map((medicine) => (
                    <option key={medicine.id} value={medicine.id}>
                      {medicine.name}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-[90px_1fr_auto] gap-2">
                  <Input
                    type="number"
                    min={1}
                    max={1000}
                    value={row.quantity}
                    onChange={(event) =>
                      updateRow(index, { quantity: event.target.value })
                    }
                    className="h-9"
                    aria-label="Quantity"
                  />
                  <Input
                    value={row.dosage}
                    onChange={(event) =>
                      updateRow(index, { dosage: event.target.value })
                    }
                    placeholder="Dosage"
                    className="h-9"
                    aria-label="Dosage"
                    maxLength={200}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setRows((prev) =>
                        prev.filter((_, rowIndex) => rowIndex !== index),
                      )
                    }
                    className="h-9 px-2"
                    aria-label="Remove medicine"
                  >
                    <AppIcon name="trash" className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() =>
                setRows((prev) => [
                  ...prev,
                  { medicineId: "", quantity: "1", dosage: "" },
                ])
              }
              className="h-8"
            >
              <AppIcon name="plus" className="h-3.5 w-3.5" />
              Add another medicine
            </Button>
          </form>
        </Modal>
      ) : null}
    </SectionPage>
  );
}

function RecordDetailSkeleton() {
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
      <div className="space-y-5">
        <Card className="p-5 sm:p-6">
          <div className="flex items-center gap-3.5">
            <Skeleton className="h-12 w-12 rounded-xl" />
            <div className="space-y-2">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-3 w-32" />
            </div>
          </div>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-10 w-full" />
            ))}
          </div>
        </Card>
        <Card className="p-5 sm:p-6">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="mt-3 h-6 w-64" />
          <Skeleton className="mt-4 h-16 w-full" />
        </Card>
      </div>
      <div className="space-y-5">
        <Card className="p-5">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="mt-4 h-10 w-full" />
          <Skeleton className="mt-2 h-10 w-full" />
          <Skeleton className="mt-2 h-10 w-full" />
        </Card>
      </div>
    </div>
  );
}