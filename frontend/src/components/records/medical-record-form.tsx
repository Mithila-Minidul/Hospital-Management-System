"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AppIcon } from "@/components/app-icon";
import { SectionPage } from "@/components/section-page";
import { Button, buttonClassName } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DoctorAvatar } from "@/components/staff/doctor-avatar";
import { PatientAvatar } from "@/components/patients/patient-avatar";
import { Field } from "@/components/ui/field";
import { Input, inputClassName } from "@/components/ui/input";
import { useAppSession } from "@/lib/app-session";
import {
  ApiError,
  MAX_PAGE_SIZE,
  appointmentRequest,
  appointmentsRequest,
  createRecordRequest,
  doctorsRequest,
  medicineOptionsRequest,
  patientsRequest,
  type Appointment,
  type DoctorSummary,
  type MedicalRecordStatus,
  type MedicineOption,
  type PatientSummary,
} from "@/lib/api";
import { cn } from "@/lib/cn";
import { hasAnyPermission } from "@/lib/permissions";

type RxRow = {
  medicineId: string;
  quantity: string;
  dosage: string;
};

const EMPTY_ROW: RxRow = { medicineId: "", quantity: "1", dosage: "" };

export function MedicalRecordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const user = useAppSession();
  const canWrite = hasAnyPermission(user.permissions, ["records:write"]);

  const [patients, setPatients] = useState<PatientSummary[]>([]);
  const [doctors, setDoctors] = useState<DoctorSummary[]>([]);
  const [medicines, setMedicines] = useState<MedicineOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [patientId, setPatientId] = useState(
    () => searchParams.get("patientId") ?? "",
  );
  const [doctorId, setDoctorId] = useState("");
  const [appointmentId, setAppointmentId] = useState(
    () => searchParams.get("appointmentId") ?? "",
  );
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [diagnosis, setDiagnosis] = useState("");
  const [symptoms, setSymptoms] = useState("");
  const [treatment, setTreatment] = useState("");
  const [notes, setNotes] = useState("");
  const [followUpDate, setFollowUpDate] = useState("");
  const [status, setStatus] = useState<MedicalRecordStatus>("FINAL");
  const [rows, setRows] = useState<RxRow[]>([]);

  useEffect(() => {
    let active = true;

    Promise.all([
      patientsRequest({ pageSize: MAX_PAGE_SIZE, sortBy: "firstName" }),
      doctorsRequest({ pageSize: MAX_PAGE_SIZE }),
      medicineOptionsRequest(),
    ])
      .then(([patientResult, doctorResult, medicineResult]) => {
        if (!active) return;

        setPatients(patientResult.items);
        setDoctors(
          doctorResult.items.filter((doctor) => doctor.status === "ACTIVE"),
        );
        setMedicines(medicineResult.items);
      })
      .catch(() => {
        if (active) {
          setError("Could not load patients, doctors or medicines.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!patientId) return;

    let active = true;

    appointmentsRequest({
      patientId,
      status: "COMPLETED",
      pageSize: MAX_PAGE_SIZE,
      sortBy: "dateTime",
      sortOrder: "desc",
    })
      .then((result) => {
        if (active) setAppointments(result.items);
      })
      .catch(() => {
        if (active) setAppointments([]);
      });

    return () => {
      active = false;
    };
  }, [patientId]);

  useEffect(() => {
    if (!appointmentId) return;

    let active = true;

    appointmentRequest(appointmentId)
      .then((appointment) => {
        if (!active) return;
        setPatientId(appointment.patient.id);
        setDoctorId(appointment.doctor.id);
      })
      .catch(() => {
        // Leave the fields for manual selection if the appointment is missing.
      });

    return () => {
      active = false;
    };
  }, [appointmentId]);

  const linkedAppointment = appointments.find(
    (appointment) => appointment.id === appointmentId,
  );

  function handlePatientChange(value: string) {
    setPatientId(value);
    setAppointmentId("");
    setAppointments([]);
  }

  function handleAppointmentChange(value: string) {
    setAppointmentId(value);

    const appointment = appointments.find((item) => item.id === value);

    if (appointment) {
      setPatientId(appointment.patient.id);
      setDoctorId(appointment.doctor.id);
    }
  }

  function updateRow(index: number, patch: Partial<RxRow>) {
    setRows((prev) =>
      prev.map((row, rowIndex) =>
        rowIndex === index ? { ...row, ...patch } : row,
      ),
    );
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();

    if (!patientId && !appointmentId) {
      setError("Select a patient");
      return;
    }

    if (!doctorId && !appointmentId) {
      setError("Select a doctor");
      return;
    }

    if (!diagnosis.trim()) {
      setError("Enter a diagnosis");
      return;
    }

    const prescriptions = rows
      .filter(
        (row) =>
          row.medicineId && Number(row.quantity) > 0 && row.dosage.trim(),
      )
      .map((row) => ({
        medicineId: row.medicineId,
        quantity: Number(row.quantity),
        dosage: row.dosage.trim(),
      }));

    setSaving(true);
    setError(null);

    try {
      const record = await createRecordRequest({
        patientId: patientId || undefined,
        doctorId: doctorId || undefined,
        appointmentId: appointmentId || undefined,
        diagnosis: diagnosis.trim(),
        symptoms: symptoms.trim() || undefined,
        treatment: treatment.trim() || undefined,
        notes: notes.trim() || undefined,
        followUpDate: followUpDate || undefined,
        status,
        prescriptions: prescriptions.length > 0 ? prescriptions : undefined,
      });

      router.push(`/medical-records/${record.id}`);
    } catch (submitError) {
      setError(
        submitError instanceof ApiError
          ? submitError.message
          : "Failed to save the record. Please try again.",
      );
      setSaving(false);
    }
  }

  if (!canWrite) {
    return (
      <SectionPage
        title="New medical record"
        description="Document a consultation, diagnosis and prescription."
        backHref="/medical-records"
        backLabel="Medical records"
      >
        <Card className="max-w-[640px] p-6 sm:p-8">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-warning-soft text-warning">
            <AppIcon name="lock" className="h-5 w-5" />
          </span>
          <h2 className="mt-4 text-[20px] font-semibold tracking-[-0.02em] text-ink">
            Your role cannot write medical records
          </h2>
          <p className="mt-2 text-[13px] leading-6 text-muted">
            Doctors and administrators can add consultation notes. You can still
            review records from the list.
          </p>
          <Button
            variant="secondary"
            className="mt-5 h-9"
            onClick={() => router.push("/medical-records")}
          >
            <AppIcon name="arrowLeft" className="h-4 w-4" />
            Back to records
          </Button>
        </Card>
      </SectionPage>
    );
  }

  const selectedPatient = patients.find((patient) => patient.id === patientId);
  const selectedDoctor = doctors.find((doctor) => doctor.id === doctorId);

  return (
    <SectionPage
      title="New medical record"
      description="Document a consultation from a patient or a completed appointment, then add a prescription if needed."
      backHref="/medical-records"
      backLabel="Medical records"
      actions={
        <Button
          variant="secondary"
          onClick={() => router.push("/medical-records")}
          disabled={saving}
          className="h-9"
        >
          Cancel
        </Button>
      }
    >
      <form onSubmit={handleSubmit} className="grid gap-5 xl:grid-cols-[1fr_320px]">
        <div className="space-y-5">
          {error ? (
            <p
              role="alert"
              className="rounded-lg border border-danger-soft bg-danger-soft/50 px-3.5 py-2.5 text-[12px] leading-5 text-danger"
            >
              {error}
            </p>
          ) : null}

          <Card className="p-5 sm:p-6">
            <h2 className="text-[13px] font-semibold text-ink">Visit</h2>
            <p className="mt-1 text-[12px] text-muted">
              Link the record to a completed appointment, or create a standalone
              record.
            </p>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field id="record-patient" label="Patient" required>
                <select
                  id="record-patient"
                  value={patientId}
                  disabled={loading || Boolean(linkedAppointment)}
                  onChange={(event) => handlePatientChange(event.target.value)}
                  className={cn(inputClassName, "h-9")}
                >
                  <option value="">Select a patient</option>
                  {patients.map((patient) => (
                    <option key={patient.id} value={patient.id}>
                      {patient.firstName} {patient.lastName} ({patient.age} yrs,{" "}
                      {patient.gender})
                    </option>
                  ))}
                </select>
                {selectedPatient ? (
                  <div className="mt-2 flex items-center gap-2 rounded-md border border-line bg-slate-50/60 px-2.5 py-2">
                    <PatientAvatar
                      name={`${selectedPatient.firstName} ${selectedPatient.lastName}`}
                      src={selectedPatient.photoUrl}
                      size="xs"
                    />
                    <span className="truncate text-[12px] text-muted">
                      {selectedPatient.firstName} {selectedPatient.lastName}
                    </span>
                  </div>
                ) : null}
              </Field>

              <Field
                id="record-appointment"
                label="Completed appointment (optional)"
                hint="Linking an appointment keeps the visit history connected."
              >
                <select
                  id="record-appointment"
                  value={appointmentId}
                  disabled={!patientId}
                  onChange={(event) => handleAppointmentChange(event.target.value)}
                  className={cn(inputClassName, "h-9")}
                >
                  <option value="">Standalone record</option>
                  {appointments.map((appointment) => (
                    <option key={appointment.id} value={appointment.id}>
                      {new Date(appointment.dateTime).toLocaleDateString("en-GB")}{" "}
                      · {appointment.doctor.fullName}
                    </option>
                  ))}
                </select>
              </Field>

              <Field id="record-doctor" label="Doctor" required>
                <select
                  id="record-doctor"
                  value={doctorId}
                  disabled={loading || Boolean(linkedAppointment)}
                  onChange={(event) => setDoctorId(event.target.value)}
                  className={cn(inputClassName, "h-9")}
                >
                  <option value="">Select a doctor</option>
                  {doctors.map((doctor) => (
                    <option key={doctor.id} value={doctor.id}>
                      {doctor.fullName} — {doctor.specialization}
                    </option>
                  ))}
                </select>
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

              <Field id="record-status" label="Status">
                <select
                  id="record-status"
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
          </Card>

          <Card className="p-5 sm:p-6">
            <h2 className="text-[13px] font-semibold text-ink">Clinical notes</h2>

            <div className="mt-4 space-y-4">
              <Field id="record-diagnosis" label="Diagnosis" required>
                <Input
                  id="record-diagnosis"
                  value={diagnosis}
                  onChange={(event) => setDiagnosis(event.target.value)}
                  placeholder="e.g. Essential hypertension"
                  className="h-9"
                  maxLength={500}
                />
              </Field>

              <Field id="record-symptoms" label="Symptoms">
                <textarea
                  id="record-symptoms"
                  value={symptoms}
                  onChange={(event) => setSymptoms(event.target.value)}
                  placeholder="Presenting symptoms and duration"
                  className={cn(inputClassName, "min-h-[80px] py-2")}
                  maxLength={1000}
                />
              </Field>

              <Field id="record-treatment" label="Treatment">
                <textarea
                  id="record-treatment"
                  value={treatment}
                  onChange={(event) => setTreatment(event.target.value)}
                  placeholder="Treatment plan and advice"
                  className={cn(inputClassName, "min-h-[100px] py-2")}
                  maxLength={2000}
                />
              </Field>

              <Field id="record-notes" label="Additional notes">
                <textarea
                  id="record-notes"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Follow-up instructions or observations"
                  className={cn(inputClassName, "min-h-[80px] py-2")}
                  maxLength={4000}
                />
              </Field>

              <Field id="record-follow-up" label="Follow-up date">
                <Input
                  id="record-follow-up"
                  type="date"
                  value={followUpDate}
                  onChange={(event) => setFollowUpDate(event.target.value)}
                  className="h-9"
                />
              </Field>
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-[13px] font-semibold text-ink">
                  Prescription
                </h2>
                <p className="mt-1 text-[12px] text-muted">
                  Optional. Medicines are recorded now and dispensed by the
                  pharmacy later.
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setRows((prev) => [...prev, { ...EMPTY_ROW }])}
                className="h-8 shrink-0"
              >
                <AppIcon name="plus" className="h-3.5 w-3.5" />
                Add medicine
              </Button>
            </div>

            {rows.length === 0 ? (
              <p className="mt-4 rounded-lg border border-dashed border-line-strong bg-slate-50/60 px-3 py-4 text-[12px] text-muted">
                No medicines added.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {rows.map((row, index) => (
                  <div
                    key={index}
                    className="grid gap-2 rounded-lg border border-line p-3 sm:grid-cols-[1fr_90px_1fr_auto]"
                  >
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
                      placeholder="Dosage, e.g. 1 tablet daily"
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
                ))}
              </div>
            )}
          </Card>

          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={saving} className="h-9">
              {saving ? (
                <>
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Saving…
                </>
              ) : (
                <>
                  <AppIcon name="check" className="h-4 w-4" />
                  Save record
                </>
              )}
            </Button>
            <Link
              href="/medical-records"
              className={buttonClassName({ variant: "secondary", className: "h-9" })}
            >
              Cancel
            </Link>
          </div>
        </div>

        <aside className="space-y-4">
          <Card className="p-5">
            <h3 className="text-[12px] font-semibold text-ink">Writing a record</h3>
            <ul className="mt-3 space-y-2.5 text-[11.5px] leading-5 text-muted">
              <li className="flex gap-2">
                <AppIcon name="check" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
                A diagnosis is required. Use the treatment field for the plan.
              </li>
              <li className="flex gap-2">
                <AppIcon name="check" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
                Save as draft while the consultation is in progress.
              </li>
              <li className="flex gap-2">
                <AppIcon name="check" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
                Prescriptions are recorded here and dispensed in Pharmacy.
              </li>
            </ul>
          </Card>
        </aside>
      </form>
    </SectionPage>
  );
}