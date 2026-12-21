"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { AppIcon } from "@/components/app-icon";
import { Modal } from "@/components/staff/staff-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { DoctorAvatar } from "@/components/staff/doctor-avatar";
import { PatientAvatar } from "@/components/patients/patient-avatar";
import { humanizeValue } from "@/components/patients/patient-utils";
import { PersonCombobox, type PersonOption } from "./person-combobox";
import { Input, inputClassName } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ApiError,
  MAX_PAGE_SIZE,
  appointmentAvailabilityRequest,
  createAppointmentRequest,
  doctorsRequest,
  patientsRequest,
  type AppointmentAvailability,
  type DoctorSummary,
  type PatientSummary,
} from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatClinicTimeRange } from "@/components/staff/staff-utils";
import { formatShortDate, startOfDay } from "@/lib/format";

type Step = "select" | "slots" | "confirm";

type Values = {
  patientId: string;
  doctorId: string;
  date: string;
  scheduleId: string;
  slotStart: string;
  reason: string;
};

const EMPTY_VALUES: Values = {
  patientId: "",
  doctorId: "",
  date: "",
  scheduleId: "",
  slotStart: "",
  reason: "",
};

type FieldKey = keyof Values;
type Errors = Partial<Record<FieldKey, string>>;

interface BookAppointmentModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function BookAppointmentModal({
  open,
  onClose,
  onSuccess,
}: BookAppointmentModalProps) {
  const [step, setStep] = useState<Step>("select");
  const [values, setValues] = useState<Values>(EMPTY_VALUES);
  const [errors, setErrors] = useState<Errors>({});
  const [patients, setPatients] = useState<PatientSummary[]>([]);
  const [doctors, setDoctors] = useState<DoctorSummary[]>([]);
  const [availability, setAvailability] = useState<AppointmentAvailability | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;

    let active = true;

    async function load() {
      setLoading(true);
      try {
        const [patientResult, doctorResult] = await Promise.all([
          patientsRequest({ pageSize: MAX_PAGE_SIZE }),
          doctorsRequest({ pageSize: MAX_PAGE_SIZE, withSchedules: true }),
        ]);

        if (!active) return;

        setPatients(patientResult.items);
        setDoctors(doctorResult.items.filter((d) => d.status === "ACTIVE"));
      } catch {
        if (active) setFormError("Could not load patients and doctors. Please try again.");
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [open]);

  useEffect(() => {
    let active = true;

    async function fetchAvailability() {
      if (!values.doctorId || !values.date) return;

      try {
        const data = await appointmentAvailabilityRequest({
          doctorId: values.doctorId,
          date: values.date,
        });

        if (active) setAvailability(data);
      } catch {
        if (active) setAvailability(null);
      }
    }

    void fetchAvailability();

    return () => {
      active = false;
    };
  }, [values.doctorId, values.date]);

  const patient = patients.find((p) => p.id === values.patientId);
  const doctor = doctors.find((d) => d.id === values.doctorId);
  const selectedSlot = availability?.slots.find((s) => s.start === values.slotStart);

  const patientOptions: PersonOption[] = patients.map((item) => ({
    id: item.id,
    name: `${item.firstName} ${item.lastName}`,
    avatarUrl: item.photoUrl,
    meta: `${item.age} yrs · ${humanizeValue(item.gender)}${
      item.phone ? ` · ${item.phone}` : ""
    }`,
    searchText: `${item.firstName} ${item.lastName} ${item.phone} ${item.gender}`,
  }));

  const doctorOptions: PersonOption[] = doctors.map((item) => ({
    id: item.id,
    name: item.fullName,
    avatarUrl: item.avatarUrl,
    meta: `${item.specialization} · ${item.department.name}`,
    searchText: `${item.fullName} ${item.specialization} ${item.department.name}`,
  }));

  const today = formatDateInput(startOfDay(new Date()));

  function formatDateInput(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function validateStep(currentStep: Step): boolean {
    const newErrors: Errors = {};

    if (currentStep === "select" || currentStep === "slots" || currentStep === "confirm") {
      if (!values.patientId) newErrors.patientId = "Select a patient";
      if (!values.doctorId) newErrors.doctorId = "Select a doctor";
      if (!values.date) newErrors.date = "Select a date";
    }

    if (currentStep === "slots" || currentStep === "confirm") {
      if (!values.scheduleId) newErrors.scheduleId = "Select a clinic";
      if (!values.slotStart) newErrors.slotStart = "Select an available time slot";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  function handleChange<K extends FieldKey>(key: K, value: Values[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
    if (key === "doctorId" || key === "date") setAvailability(null);
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  }

  function handleNext() {
    if (!validateStep(step)) return;

    if (step === "select") {
      setStep("slots");
    } else if (step === "slots") {
      setStep("confirm");
    }
  }

  function handleBack() {
    if (step === "confirm") setStep("slots");
    else if (step === "slots") setStep("select");
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();

    if (!validateStep("confirm")) return;

    setSaving(true);
    setFormError(null);

    try {
      await createAppointmentRequest({
        patientId: values.patientId,
        doctorId: values.doctorId,
        dateTime: values.slotStart,
        reason: values.reason.trim() || undefined,
      });

      onSuccess();
    } catch (error) {
      if (error instanceof ApiError) {
        setFormError(error.message);
      } else {
        setFormError("Failed to book appointment. Please try again.");
      }
    } finally {
      setSaving(false);
    }
  }

  if (!open) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={step === "select" ? "Book appointment" : step === "slots" ? "Choose time slot" : "Confirm booking"}
      description={
        step === "select"
          ? "Select the patient, doctor and preferred date."
          : step === "slots"
          ? "Pick an available clinic slot for the appointment."
          : "Review the details and confirm the booking."
      }
      footer={
        <>
          {step !== "select" && (
            <Button variant="secondary" onClick={handleBack} disabled={saving} className="h-9">
              <AppIcon name="arrowLeft" className="h-4 w-4" />
              Back
            </Button>
          )}
          {step === "confirm" ? (
            <Button variant="primary" onClick={handleSubmit} disabled={saving} className="h-9">
              {saving ? (
                <>
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Booking…
                </>
              ) : (
                <>
                  <AppIcon name="check" className="h-4 w-4" />
                  Book appointment
                </>
              )}
            </Button>
          ) : (
            <Button variant="primary" onClick={handleNext} disabled={loading || saving} className="h-9">
              {loading ? (
                <>
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Loading…
                </>
              ) : (
                <>
                  <AppIcon name="arrowRight" className="h-4 w-4" />
                  Next
                </>
              )}
            </Button>
          )}
        </>
      }
    >
      {formError && (
        <p
          role="alert"
          className="mb-4 rounded-lg border border-red-200 bg-danger-soft px-3.5 py-2.5 text-[12px] leading-5 text-danger"
        >
          {formError}
        </p>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-8">
          <Skeleton className="h-6 w-48 animate-pulse" />
        </div>
      ) : step === "select" ? (
        <div className="space-y-5">
          <Field
            id="book-patient"
            label="Patient"
            required
            error={errors.patientId}
            hint={
              patient
                ? undefined
                : "Type to search by name or phone, or scroll the list."
            }
          >
            <PersonCombobox
              id="book-patient"
              value={values.patientId}
              onChange={(id) => handleChange("patientId", id)}
              options={patientOptions}
              placeholder="Search patients by name or phone"
              invalid={Boolean(errors.patientId)}
              describedBy={
                errors.patientId
                  ? "book-patient-error"
                  : patient
                  ? undefined
                  : "book-patient-hint"
              }
              emptyMessage="No patients match your search."
            />
          </Field>

          <Field
            id="book-doctor"
            label="Doctor"
            required
            error={errors.doctorId}
            hint={
              doctor
                ? undefined
                : "Type to search by name, specialization or department."
            }
          >
            <PersonCombobox
              id="book-doctor"
              value={values.doctorId}
              onChange={(id) => {
                handleChange("doctorId", id);
                handleChange("scheduleId", "");
                handleChange("slotStart", "");
              }}
              options={doctorOptions}
              placeholder="Search doctors by name or specialty"
              invalid={Boolean(errors.doctorId)}
              describedBy={
                errors.doctorId
                  ? "book-doctor-error"
                  : doctor
                  ? undefined
                  : "book-doctor-hint"
              }
              emptyMessage="No doctors match your search."
            />
          </Field>

          <Field
            id="book-date"
            label="Date"
            required
            error={errors.date}
            hint="Only dates with active clinic blocks will show available slots"
          >
            <Input
              id="book-date"
              type="date"
              min={today}
              value={values.date}
              onChange={(event) => {
                handleChange("date", event.target.value);
                handleChange("scheduleId", "");
                handleChange("slotStart", "");
              }}
              className={cn(inputClassName, "h-9")}
            />
          </Field>

          {values.doctorId && values.date && !availability?.slots.length && (
            <p className="text-[12px] text-warning">
              This doctor has no available slots on the selected date. Choose another date or doctor.
            </p>
          )}
        </div>
      ) : step === "slots" ? (
        <div className="space-y-5">
          <div className="rounded-lg border border-line bg-slate-50/50 p-4">
            <dl className="grid gap-2 sm:grid-cols-2 text-[12.5px]">
              <div>
                <dt className="text-subtle">Patient</dt>
                <dd className="mt-1 flex items-center gap-2 font-medium text-ink">
                  {patient ? (
                    <>
                      <PatientAvatar
                        name={`${patient.firstName} ${patient.lastName}`}
                        src={patient.photoUrl}
                        size="xs"
                      />
                      <span>{patient.firstName} {patient.lastName}</span>
                    </>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-subtle">Doctor</dt>
                <dd className="mt-1 flex items-center gap-2 font-medium text-ink">
                  {doctor ? (
                    <>
                      <DoctorAvatar
                        name={doctor.fullName}
                        src={doctor.avatarUrl}
                        size="xs"
                      />
                      <span>{doctor.fullName}</span>
                    </>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-subtle">Date</dt>
                <dd className="mt-0.5 text-muted">{formatShortDate(values.date + "T12:00:00")}</dd>
              </div>
              <div>
                <dt className="text-subtle">Department</dt>
                <dd className="mt-0.5 text-muted">{doctor?.department.name ?? "—"}</dd>
              </div>
            </dl>
          </div>

          <Field
            id="book-clinic"
            label="Clinic block"
            required
            error={errors.scheduleId}
          >
            <select
              value={values.scheduleId}
              onChange={(event) => {
                handleChange("scheduleId", event.target.value);
                handleChange("slotStart", "");
              }}
              className={cn(inputClassName, "h-9")}
            >
              <option value="">Select a clinic</option>
              {availability?.schedules.map((schedule) => (
                <option key={schedule.id} value={schedule.id}>
                  {formatClinicTimeRange(schedule.startTime, schedule.endTime)}
                  {schedule.room && ` — ${schedule.room}`}
                  · {schedule.slotMinutes} min slots
                </option>
              ))}
            </select>
          </Field>

          {values.scheduleId && availability ? (
            <>
              <p className="text-[11px] font-medium text-subtle">Available slots</p>
              <div className="max-h-60 overflow-y-auto rounded-lg border border-line bg-surface p-2">
                {availability.slots
                  .filter((slot) => slot.scheduleId === values.scheduleId)
                  .map((slot) => (
                    <button
                      key={slot.start}
                      type="button"
                      onClick={() => {
                        handleChange("slotStart", slot.start);
                        setErrors((prev) => ({ ...prev, slotStart: undefined }));
                      }}
                      disabled={!slot.available || saving}
                      className={cn(
                        "w-full flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition-all duration-150",
                        slot.state === "available"
                          ? "border-line hover:border-brand-300 hover:bg-brand-50/60"
                          : slot.state === "booked"
                          ? "border-line-strong bg-slate-50/80 text-muted cursor-not-allowed"
                          : "border-dashed border-line-strong bg-slate-50/80 text-subtle cursor-not-allowed",
                        values.slotStart === slot.start &&
                          "border-brand-700 bg-brand-50/60",
                      )}
                    >
                      <span className="font-medium text-ink">
                        {slot.startTime} – {slot.endTime}
                      </span>
                      <span className="shrink-0 text-[11px] text-muted">
                        {slot.durationMinutes} min
                      </span>
                      {slot.state === "booked" && (
                        <Badge tone="neutral" className="text-[8px] ml-2">
                          Booked
                        </Badge>
                      )}
                      {slot.state === "past" && (
                        <Badge tone="warning" className="text-[8px] ml-2">
                          Past
                        </Badge>
                      )}
                    </button>
                  ))}
              </div>
            </>
          ) : (
            <p className="text-[12px] text-muted">Select a clinic to see available time slots.</p>
          )}

          <Field
            id="book-reason"
            label="Reason (optional)"
          >
            <Input
              id="book-reason"
              type="text"
              value={values.reason}
              onChange={(event) => handleChange("reason", event.target.value)}
              placeholder="Reason for visit"
              className={cn(inputClassName, "h-9")}
              maxLength={500}
            />
          </Field>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="rounded-lg border border-line bg-slate-50/50 p-4">
            <dl className="grid gap-3 sm:grid-cols-2 text-[12.5px]">
              <div>
                <dt className="text-subtle">Patient</dt>
                <dd className="mt-1 flex items-center gap-2 font-medium text-ink">
                  {patient ? (
                    <>
                      <PatientAvatar
                        name={`${patient.firstName} ${patient.lastName}`}
                        src={patient.photoUrl}
                        size="xs"
                      />
                      <span>{patient.firstName} {patient.lastName}</span>
                    </>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-subtle">Doctor</dt>
                <dd className="mt-1 flex items-center gap-2 font-medium text-ink">
                  {doctor ? (
                    <>
                      <DoctorAvatar
                        name={doctor.fullName}
                        src={doctor.avatarUrl}
                        size="xs"
                      />
                      <span>{doctor.fullName}</span>
                    </>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-subtle">Department</dt>
                <dd className="mt-0.5 text-muted">{doctor?.department.name ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-subtle">Date & time</dt>
                <dd className="mt-0.5 font-medium text-ink">
                  {selectedSlot
                    ? `${formatShortDate(selectedSlot.start)} at ${selectedSlot.startTime} – ${selectedSlot.endTime}`
                    : "—"}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-subtle">Duration</dt>
                <dd className="mt-0.5 text-muted">{selectedSlot ? `${selectedSlot.durationMinutes} min` : "—"}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-subtle">Room</dt>
                <dd className="mt-0.5 text-muted">{selectedSlot?.room ?? doctor?.department.name ?? "—"}</dd>
              </div>
              {values.reason && (
                <div className="sm:col-span-2">
                  <dt className="text-subtle">Reason</dt>
                  <dd className="mt-0.5 text-muted">{values.reason}</dd>
                </div>
              )}
            </dl>
          </div>
        </div>
      )}
    </Modal>
  );
}


