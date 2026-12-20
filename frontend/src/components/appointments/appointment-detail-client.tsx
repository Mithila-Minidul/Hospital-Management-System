"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AppIcon } from "@/components/app-icon";
import { SectionPage } from "@/components/section-page";
import { Badge } from "@/components/ui/badge";
import { DoctorAvatar } from "@/components/staff/doctor-avatar";
import { PatientAvatar } from "@/components/patients/patient-avatar";
import { Button, buttonClassName } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppSession } from "@/lib/app-session";
import {
  ApiError,
  MAX_PAGE_SIZE,
  appointmentAvailabilityRequest,
  appointmentRequest,
  doctorsRequest,
  rescheduleAppointmentRequest,
  updateAppointmentStatusRequest,
  type Appointment,
  type AppointmentAvailability,
  type AppointmentStatus,
  type DoctorSummary,
} from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatTime, formatShortDate, formatDate, formatDateOnly, formatUpdatedAt } from "@/lib/format";
import { hasAnyPermission } from "@/lib/permissions";
import { Modal } from "@/components/staff/staff-dialog";
import { formatClinicTimeRange } from "@/components/staff/staff-utils";
import { Field } from "@/components/ui/field";
import { Input, inputClassName } from "@/components/ui/input";

function statusTone(status: AppointmentStatus): "brand" | "success" | "neutral" | "warning" | "danger" {
  switch (status) {
    case "SCHEDULED":
      return "brand";
    case "COMPLETED":
      return "success";
    case "CANCELLED":
      return "neutral";
    case "NO_SHOW":
      return "warning";
    default:
      return "neutral";
  }
}

type LoadState = "loading" | "ready" | "error" | "missing";

export function AppointmentDetailClient({
  appointmentId,
}: {
  appointmentId: string;
}) {
  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [isPast, setIsPast] = useState(false);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    appointmentRequest(appointmentId)
      .then((data) => {
        if (!active) return;

        setAppointment(data);
        setIsPast(new Date(data.dateTime).getTime() < Date.now());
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
  }, [appointmentId, reloadKey]);

  if (loadState === "loading") {
    return (
      <SectionPage
        title="Appointment"
        description="Visit details, patient and doctor information."
        backHref="/appointments"
        backLabel="Appointments"
      >
        <AppointmentDetailSkeleton />
      </SectionPage>
    );
  }

  if (loadState === "missing") {
    return (
      <SectionPage
        title="Appointment not found"
        description="The appointment you requested is not available."
        backHref="/appointments"
        backLabel="Appointments"
      >
        <Card className="max-w-[680px] p-6 sm:p-8">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-warning-soft text-warning">
            <AppIcon name="alert" className="h-5 w-5" />
          </span>
          <h2 className="mt-4 text-[20px] font-semibold tracking-[-0.02em] text-ink">
            This appointment does not exist
          </h2>
          <p className="mt-2 text-[13px] leading-6 text-muted">
            The appointment may have been removed, or the link is no longer
            valid.
          </p>
          <Link
            href="/appointments"
            className={buttonClassName({
              variant: "secondary",
              className: "mt-5 h-9",
            })}
          >
            <AppIcon name="arrowLeft" className="h-4 w-4" />
            Back to appointments
          </Link>
        </Card>
      </SectionPage>
    );
  }

  if (loadState === "error" || !appointment) {
    return (
      <SectionPage
        title="Appointment"
        description="Visit details, patient and doctor information."
        backHref="/appointments"
        backLabel="Appointments"
      >
        <Card className="max-w-[680px] p-6 sm:p-8">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-danger-soft text-danger">
            <AppIcon name="alert" className="h-5 w-5" />
          </span>
          <h2 className="mt-4 text-[20px] font-semibold tracking-[-0.02em] text-ink">
            We could not open this appointment
          </h2>
          <p className="mt-2 text-[13px] leading-6 text-muted">
            The appointment service did not respond. Check your connection and
            try again.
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
              href="/appointments"
              className={buttonClassName({
                variant: "secondary",
                className: "h-10",
              })}
            >
              Back to appointments
            </Link>
          </div>
        </Card>
      </SectionPage>
    );
  }

  return <AppointmentDetail appointment={appointment} isPast={isPast} />;
}

function AppointmentDetail({
  appointment,
  isPast,
}: {
  appointment: Appointment;
  isPast: boolean;
}) {
  const user = useAppSession();
  const canWrite = hasAnyPermission(user.permissions, ["appointments:write"]);
  const canWriteRecord = hasAnyPermission(user.permissions, ["records:write"]);
  const isScheduled = appointment.status === "SCHEDULED";

  const [rescheduling, setRescheduling] = useState(false);
  const [rescheduleError, setRescheduleError] = useState<string | null>(null);
  const [showRescheduleDialog, setShowRescheduleDialog] = useState(false);
  const [doctors, setDoctors] = useState<DoctorSummary[]>([]);
  const [rescheduleDoctorId, setRescheduleDoctorId] = useState(
    appointment.doctor.id,
  );
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [minRescheduleDate, setMinRescheduleDate] = useState("");
  const [rescheduleScheduleId, setRescheduleScheduleId] = useState("");
  const [rescheduleSlotStart, setRescheduleSlotStart] = useState("");
  const [availability, setAvailability] =
    useState<AppointmentAvailability | null>(null);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [showNoShowDialog, setShowNoShowDialog] = useState(false);
  const [showCompleteDialog, setShowCompleteDialog] = useState(false);
  const [pendingAction, setPendingAction] = useState<"cancel" | "noShow" | "complete" | null>(null);
  const [actionReason, setActionReason] = useState("");
  const [statusError, setStatusError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    doctorsRequest({ pageSize: MAX_PAGE_SIZE, withSchedules: true })
      .then((result) => {
        if (active) {
          setDoctors(result.items.filter((doctor) => doctor.status === "ACTIVE"));
        }
      })
      .catch(() => {
        // The current doctor option still works if the directory fails.
      });

    return () => {
      active = false;
    };
  }, []);

  const availabilityRequestId = useRef(0);

  async function loadAvailability(doctorId: string, date: string) {
    if (!doctorId || !date) {
      setAvailability(null);
      setAvailabilityLoading(false);
      return;
    }

    const id = ++availabilityRequestId.current;
    setAvailabilityLoading(true);
    setAvailability(null);

    try {
      const data = await appointmentAvailabilityRequest({ doctorId, date });
      if (id === availabilityRequestId.current) setAvailability(data);
    } catch {
      if (id === availabilityRequestId.current) setAvailability(null);
    } finally {
      if (id === availabilityRequestId.current) setAvailabilityLoading(false);
    }
  }

  function openReschedule() {
    const now = new Date();
    const appointmentStart = new Date(appointment.dateTime);
    const suggested =
      appointmentStart.getTime() > now.getTime() ? appointmentStart : now;
    const date = formatInputDate(suggested);

    setRescheduleError(null);
    setRescheduleDoctorId(appointment.doctor.id);
    setRescheduleDate(date);
    setMinRescheduleDate(formatInputDate(now));
    setRescheduleScheduleId("");
    setRescheduleSlotStart("");
    setShowRescheduleDialog(true);

    void loadAvailability(appointment.doctor.id, date);
  }

  async function handleReschedule() {
    if (!rescheduleSlotStart) {
      setRescheduleError("Select an available time slot");
      return;
    }

    setRescheduling(true);
    setRescheduleError(null);

    try {
      await rescheduleAppointmentRequest(appointment.id, {
        dateTime: rescheduleSlotStart,
        doctorId:
          rescheduleDoctorId !== appointment.doctor.id
            ? rescheduleDoctorId
            : undefined,
      });
      window.location.reload();
    } catch (error) {
      if (error instanceof ApiError) {
        setRescheduleError(error.message);
      } else {
        setRescheduleError("Failed to reschedule. Please try again.");
      }
      setRescheduling(false);
    }
  }

  async function handleStatusUpdate(status: Exclude<AppointmentStatus, "SCHEDULED">) {
    setStatusError(null);
    setPendingAction(status === "CANCELLED" ? "cancel" : status === "NO_SHOW" ? "noShow" : "complete");

    if (status === "CANCELLED") setShowCancelDialog(true);
    else if (status === "NO_SHOW") setShowNoShowDialog(true);
    else setShowCompleteDialog(true);
  }

  async function confirmAction(status: Exclude<AppointmentStatus, "SCHEDULED">) {
    try {
      await updateAppointmentStatusRequest(appointment.id, {
        status,
        reason: actionReason.trim() || undefined,
      });
      window.location.reload();
    } catch (error) {
      setStatusError(
        error instanceof ApiError
          ? error.message
          : "Failed to update status. Please try again.",
      );
    } finally {
      setShowCancelDialog(false);
      setShowNoShowDialog(false);
      setShowCompleteDialog(false);
      setPendingAction(null);
      setActionReason("");
    }
  }

  const actions = (
    <>
      {canWrite && isScheduled && !isPast && (
        <Button
          variant="secondary"
          onClick={openReschedule}
          className="h-9"
        >
          <AppIcon name="edit" className="h-4 w-4" />
          Reschedule
        </Button>
      )}
      {canWrite && isScheduled && (
        <>
          <Button
            variant="secondary"
            onClick={() => handleStatusUpdate("COMPLETED")}
            className="h-9"
          >
            <AppIcon name="check" className="h-4 w-4" />
            Complete
          </Button>
          <Button
            variant="secondary"
            onClick={() => handleStatusUpdate("NO_SHOW")}
            className="h-9"
          >
            <AppIcon name="alert" className="h-4 w-4" />
            No-show
          </Button>
          <Button
            variant="danger"
            onClick={() => handleStatusUpdate("CANCELLED")}
            className="h-9"
          >
            <AppIcon name="close" className="h-4 w-4" />
            Cancel
          </Button>
        </>
      )}
      {canWriteRecord && appointment.status === "COMPLETED" ? (
        appointment.recordId ? (
          <Link
            href={`/medical-records/${appointment.recordId}`}
            className={buttonClassName({ variant: "secondary", className: "h-9" })}
          >
            <AppIcon name="records" className="h-4 w-4" />
            Medical record
          </Link>
        ) : (
          <Link
            href={`/medical-records/new?appointmentId=${appointment.id}`}
            className={buttonClassName({ variant: "secondary", className: "h-9" })}
          >
            <AppIcon name="plus" className="h-4 w-4" />
            Write note
          </Link>
        )
      ) : null}
    </>
  );

  return (
    <SectionPage
      title="Appointment"
      description={`Visit for ${appointment.patient.fullName} with ${appointment.doctor.fullName}`}
      actions={actions}
      backHref="/appointments"
      backLabel="Appointments"
    >
      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          <Card className="p-5 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <PatientAvatar
                  name={appointment.patient.fullName}
                  src={appointment.patient.photoUrl}
                  size="lg"
                />
                <div>
                  <p className="text-[20px] font-semibold tracking-[-0.02em] text-ink">
                    {appointment.patient.fullName}
                  </p>
                  <div className="mt-0.5 flex items-center gap-1.5">
                    <DoctorAvatar
                      name={appointment.doctor.fullName}
                      src={appointment.doctor.avatarUrl}
                      size="xs"
                      className="h-4 w-4 text-[7px]"
                    />
                    <p className="text-[12.5px] text-muted">
                      {appointment.doctor.fullName} · {appointment.doctor.department.name}
                    </p>
                  </div>
                </div>
              </div>
              <Badge tone={statusTone(appointment.status)} className="shrink-0 text-[11px] py-1.5">
                {appointment.statusLabel}
              </Badge>
            </div>

            <dl className="mt-6 grid gap-3 sm:grid-cols-2">
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                  Date & time
                </dt>
                <dd className="mt-1 flex items-center gap-3 text-[13.5px] font-medium text-ink">
                  <span className="inline-flex items-center justify-center rounded-md bg-brand-50 px-2 py-0.5 text-[12px] font-mono text-brand-700">
                    {formatTime(appointment.dateTime)}
                  </span>
                  <span className="text-[12.5px] text-muted">{formatDate(appointment.dateTime)}</span>
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                  Duration
                </dt>
                <dd className="mt-1 text-[13.5px] font-medium text-ink">
                  {appointment.durationMinutes} min
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                  Room
                </dt>
                <dd className="mt-1 text-[13.5px] text-ink">
                  {appointment.room ?? appointment.doctor.department.name}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                  Status
                </dt>
                <dd className="mt-1 flex items-center gap-2">
                  <Badge tone={statusTone(appointment.status)} className="text-[11px]">
                    {appointment.statusLabel}
                  </Badge>
                  {appointment.cancelledAt && (
                    <span className="text-[11.5px] text-muted">
                      Cancelled {formatShortDate(appointment.cancelledAt)}
                    </span>
                  )}
                  {appointment.completedAt && (
                    <span className="text-[11.5px] text-muted">
                      Completed {formatShortDate(appointment.completedAt)}
                    </span>
                  )}
                </dd>
              </div>
            </dl>

            {appointment.reason && (
              <div className="mt-6">
                <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                  Reason
                </dt>
                <dd className="mt-1 text-[13px] leading-6 text-ink">{appointment.reason}</dd>
              </div>
            )}

            {appointment.cancellationReason && (
              <div className="mt-6 p-4 rounded-lg bg-danger-soft/50 border border-danger-soft">
                <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-danger">
                  Cancellation reason
                </dt>
                <dd className="mt-1 text-[13px] leading-6 text-ink">{appointment.cancellationReason}</dd>
              </div>
            )}
          </Card>

          <Card className="p-5 sm:p-6">
            <div className="flex items-center gap-2.5">
              <PatientAvatar
                name={appointment.patient.fullName}
                src={appointment.patient.photoUrl}
                size="sm"
              />
              <h3 className="text-[13px] font-semibold text-ink">Patient details</h3>
            </div>
            <dl className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                  Name
                </dt>
                <dd className="mt-1 text-[13.5px] font-medium text-ink">
                  {appointment.patient.fullName}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                  Age / Gender
                </dt>
                <dd className="mt-1 text-[13.5px] text-muted">
                  {appointment.patient.age} yrs · {appointment.patient.gender}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                  Date of birth
                </dt>
                <dd className="mt-1 text-[13.5px] text-muted">
                  {formatDateOnly(appointment.patient.dateOfBirth)}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                  Phone
                </dt>
                <dd className="mt-1">
                  <a
                    href={`tel:${appointment.patient.phone.replace(/[^\d+]/g, "")}`}
                    className="text-[13.5px] text-muted transition-colors hover:text-brand-700"
                  >
                    {appointment.patient.phone}
                  </a>
                </dd>
              </div>
            </dl>
            <Link
              href={`/patients/${appointment.patient.id}`}
              className="mt-4 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-brand-700 hover:text-brand-800"
            >
              <AppIcon name="chevronRight" className="h-3.5 w-3.5" />
              Open patient record
            </Link>
          </Card>

          <Card className="p-5 sm:p-6">
            <div className="flex items-center gap-2.5">
              <DoctorAvatar
                name={appointment.doctor.fullName}
                src={appointment.doctor.avatarUrl}
                size="sm"
              />
              <h3 className="text-[13px] font-semibold text-ink">Doctor details</h3>
            </div>
            <dl className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                  Name
                </dt>
                <dd className="mt-1 text-[13.5px] font-medium text-ink">
                  {appointment.doctor.fullName}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                  Specialisation
                </dt>
                <dd className="mt-1 text-[13.5px] text-muted">
                  {appointment.doctor.specialization}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                  Department
                </dt>
                <dd className="mt-1 text-[13.5px] text-muted">
                  {appointment.doctor.department.name}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                  Contact
                </dt>
                <dd className="mt-1 text-[13.5px] text-muted">
                  {appointment.doctor.phone ?? "Not provided"}
                </dd>
              </div>
            </dl>
          </Card>

          <div className="rounded-lg border border-line bg-slate-50/50 p-4 text-[11px] text-muted">
            <p className="font-medium text-subtle">Audit</p>
            <dl className="mt-2 grid gap-1.5 sm:grid-cols-2">
              <dt>Created</dt>
              <dd className="text-right">{formatDate(appointment.createdAt)}</dd>
              <dt>Last updated</dt>
              <dd className="text-right">{formatUpdatedAt(appointment.updatedAt)}</dd>
            </dl>
          </div>
        </div>

        <aside className="space-y-5">
          <Card className="p-5">
            <h3 className="text-[13px] font-semibold text-ink">Actions</h3>
            <p className="mt-1 text-[12px] text-muted">
              Manage this appointment. Changes are recorded in the audit trail.
            </p>

            {canWrite && isScheduled && !isPast && (
              <Button
                variant="secondary"
                onClick={openReschedule}
                className="mt-4 w-full h-9 justify-start"
              >
                <AppIcon name="edit" className="h-4 w-4" />
                Reschedule appointment
              </Button>
            )}

            {canWrite && isScheduled && (
              <div className="mt-4 space-y-2">
                <Button
                  variant="primary"
                  onClick={() => handleStatusUpdate("COMPLETED")}
                  className="w-full h-9 justify-start"
                >
                  <AppIcon name="check" className="h-4 w-4" />
                  Mark completed
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => handleStatusUpdate("NO_SHOW")}
                  className="w-full h-9 justify-start"
                >
                  <AppIcon name="alert" className="h-4 w-4" />
                  Mark no-show
                </Button>
                <Button
                  variant="danger"
                  onClick={() => handleStatusUpdate("CANCELLED")}
                  className="w-full h-9 justify-start"
                >
                  <AppIcon name="close" className="h-4 w-4" />
                  Cancel appointment
                </Button>
              </div>
            )}

            {canWriteRecord && appointment.status === "COMPLETED" ? (
              <Link
                href={
                  appointment.recordId
                    ? `/medical-records/${appointment.recordId}`
                    : `/medical-records/new?appointmentId=${appointment.id}`
                }
                className={buttonClassName({
                  variant: "secondary",
                  className: "mt-4 w-full h-9 justify-start",
                })}
              >
                <AppIcon
                  name={appointment.recordId ? "records" : "plus"}
                  className="h-4 w-4"
                />
                {appointment.recordId
                  ? "View medical record"
                  : "Write consultation note"}
              </Link>
            ) : null}

            {statusError ? (
              <p
                role="alert"
                className="mt-3 rounded-md border border-danger-soft bg-danger-soft/50 px-3 py-2 text-[11.5px] text-danger"
              >
                {statusError}
              </p>
            ) : null}

            {!canWrite && (
              <p className="mt-4 text-[12px] text-muted">
                Your role does not permit appointment changes.
              </p>
            )}

            {isPast && isScheduled && canWrite && (
              <div className="mt-4 p-3 rounded-lg bg-warning-soft border border-warning">
                <p className="text-[11.5px] text-warning">
                  This appointment time has passed but is still scheduled. Consider
                  marking it as completed, no-show, or cancelled.
                </p>
              </div>
            )}

            {!isScheduled && (
              <div className="mt-4 p-3 rounded-lg bg-slate-100 border border-line">
                <p className="text-[11.5px] text-muted">
                  This appointment is <span className="font-medium">{appointment.statusLabel.toLowerCase()}</span>
                  and cannot be modified.
                </p>
              </div>
            )}
          </Card>

          <Card className="p-5">
            <h3 className="text-[13px] font-semibold text-ink">Related</h3>
            <div className="mt-3 space-y-2">
              <Link
                href={`/patients/${appointment.patient.id}`}
                className="flex items-center gap-3 rounded-lg p-3 text-[12.5px] transition-colors hover:bg-brand-50/60"
              >
                <PatientAvatar
                  name={appointment.patient.fullName}
                  src={appointment.patient.photoUrl}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="font-medium text-ink">Patient record</p>
                  <p className="text-[11px] text-muted">{appointment.patient.fullName}</p>
                </div>
              </Link>
              <Link
                href={`/staff/doctors/${appointment.doctor.id}`}
                className="flex items-center gap-3 rounded-lg p-3 text-[12.5px] transition-colors hover:bg-brand-50/60"
              >
                <DoctorAvatar
                  name={appointment.doctor.fullName}
                  src={appointment.doctor.avatarUrl}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="font-medium text-ink">Doctor profile</p>
                  <p className="text-[11px] text-muted">
                    {appointment.doctor.fullName} · {appointment.doctor.department.name}
                  </p>
                </div>
              </Link>
            </div>
          </Card>
        </aside>
      </div>

      {showRescheduleDialog && (
        <Modal
          open={showRescheduleDialog}
          onClose={() => {
            if (!rescheduling) setShowRescheduleDialog(false);
          }}
          title="Reschedule appointment"
          description="Choose a doctor, date and an available clinic slot for this visit."
          footer={
            <>
              <Button
                variant="secondary"
                onClick={() => setShowRescheduleDialog(false)}
                disabled={rescheduling}
                className="h-9"
              >
                Cancel
              </Button>
              <Button
                onClick={handleReschedule}
                disabled={!rescheduleSlotStart || rescheduling}
                className="h-9"
              >
                {rescheduling ? (
                  <>
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    Rescheduling…
                  </>
                ) : (
                  <>
                    <AppIcon name="arrowRight" className="h-4 w-4" />
                    Confirm reschedule
                  </>
                )}
              </Button>
            </>
          }
        >
          <RescheduleFields
            doctors={doctors}
            currentDoctorId={appointment.doctor.id}
            currentDoctorName={appointment.doctor.fullName}
            currentDoctorAvatarUrl={appointment.doctor.avatarUrl}
            doctorId={rescheduleDoctorId}
            onDoctorChange={(value) => {
              setRescheduleDoctorId(value);
              setRescheduleScheduleId("");
              setRescheduleSlotStart("");
              void loadAvailability(value, rescheduleDate);
            }}
            date={rescheduleDate}
            minDate={minRescheduleDate}
            onDateChange={(value) => {
              setRescheduleDate(value);
              setRescheduleScheduleId("");
              setRescheduleSlotStart("");
              void loadAvailability(rescheduleDoctorId, value);
            }}
            availability={availability}
            loading={availabilityLoading}
            scheduleId={rescheduleScheduleId}
            onScheduleChange={(value) => {
              setRescheduleScheduleId(value);
              setRescheduleSlotStart("");
            }}
            slotStart={rescheduleSlotStart}
            onSlotChange={setRescheduleSlotStart}
            error={rescheduleError}
          />
        </Modal>
      )}

      {showCancelDialog && (
        <Modal
          open={showCancelDialog}
          onClose={() => {
            setShowCancelDialog(false);
            setPendingAction(null);
            setActionReason("");
          }}
          title="Cancel appointment"
          description="This will mark the appointment as cancelled. The patient will need to book a new time."
          footer={
            <>
              <Button
                variant="secondary"
                onClick={() => {
                  setShowCancelDialog(false);
                  setPendingAction(null);
                  setActionReason("");
                }}
                disabled={pendingAction === "cancel"}
                className="h-9"
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                onClick={() => confirmAction("CANCELLED")}
                disabled={pendingAction === "cancel"}
                className="h-9"
              >
                {pendingAction === "cancel" ? (
                  <>
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    Cancelling…
                  </>
                ) : (
                  <>
                    <AppIcon name="close" className="h-4 w-4" />
                    Cancel appointment
                  </>
                )}
              </Button>
            </>
          }
        >
          <Field
            id="cancel-reason"
            label="Cancellation reason (optional)"
          >
            <input
              id="cancel-reason"
              type="text"
              value={actionReason}
              onChange={(event) => setActionReason(event.target.value)}
              placeholder="Reason for cancellation"
              className="w-full h-9 rounded-md border border-line bg-surface px-3 text-[13px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              maxLength={500}
            />
          </Field>
        </Modal>
      )}

      {showNoShowDialog && (
        <Modal
          open={showNoShowDialog}
          onClose={() => {
            setShowNoShowDialog(false);
            setPendingAction(null);
            setActionReason("");
          }}
          title="Mark as no-show"
          description="This records that the patient did not attend the scheduled appointment."
          footer={
            <>
              <Button
                variant="secondary"
                onClick={() => {
                  setShowNoShowDialog(false);
                  setPendingAction(null);
                  setActionReason("");
                }}
                disabled={pendingAction === "noShow"}
                className="h-9"
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={() => confirmAction("NO_SHOW")}
                disabled={pendingAction === "noShow"}
                className="h-9"
              >
                {pendingAction === "noShow" ? (
                  <>
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    Working…
                  </>
                ) : (
                  <>
                    <AppIcon name="alert" className="h-4 w-4" />
                    Mark no-show
                  </>
                )}
              </Button>
            </>
          }
        >
          <Field
            id="noshow-reason"
            label="Note (optional)"
          >
            <input
              id="noshow-reason"
              type="text"
              value={actionReason}
              onChange={(event) => setActionReason(event.target.value)}
              placeholder="Additional note"
              className="w-full h-9 rounded-md border border-line bg-surface px-3 text-[13px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              maxLength={500}
            />
          </Field>
        </Modal>
      )}

      {showCompleteDialog && (
        <Modal
          open={showCompleteDialog}
          onClose={() => {
            setShowCompleteDialog(false);
            setPendingAction(null);
            setActionReason("");
          }}
          title="Mark as completed"
          description="This records that the appointment was completed."
          footer={
            <>
              <Button
                variant="secondary"
                onClick={() => {
                  setShowCompleteDialog(false);
                  setPendingAction(null);
                  setActionReason("");
                }}
                disabled={pendingAction === "complete"}
                className="h-9"
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={() => confirmAction("COMPLETED")}
                disabled={pendingAction === "complete"}
                className="h-9"
              >
                {pendingAction === "complete" ? (
                  <>
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    Working…
                  </>
                ) : (
                  <>
                    <AppIcon name="check" className="h-4 w-4" />
                    Mark completed
                  </>
                )}
              </Button>
            </>
          }
        >
          <Field
            id="complete-reason"
            label="Clinical note (optional)"
          >
            <input
              id="complete-reason"
              type="text"
              value={actionReason}
              onChange={(event) => setActionReason(event.target.value)}
              placeholder="Brief outcome note"
              className="w-full h-9 rounded-md border border-line bg-surface px-3 text-[13px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              maxLength={500}
            />
          </Field>
        </Modal>
      )}
    </SectionPage>
  );
}

function RescheduleFields({
  doctors,
  currentDoctorId,
  currentDoctorName,
  currentDoctorAvatarUrl,
  doctorId,
  onDoctorChange,
  date,
  minDate,
  onDateChange,
  availability,
  loading,
  scheduleId,
  onScheduleChange,
  slotStart,
  onSlotChange,
  error,
}: {
  doctors: DoctorSummary[];
  currentDoctorId: string;
  currentDoctorName: string;
  currentDoctorAvatarUrl: string | null;
  doctorId: string;
  onDoctorChange: (value: string) => void;
  date: string;
  minDate: string;
  onDateChange: (value: string) => void;
  availability: AppointmentAvailability | null;
  loading: boolean;
  scheduleId: string;
  onScheduleChange: (value: string) => void;
  slotStart: string;
  onSlotChange: (value: string) => void;
  error: string | null;
}) {
  const hasCurrentDoctor = doctors.some(
    (doctor) => doctor.id === currentDoctorId,
  );
  const schedules = availability?.schedules ?? [];
  const slots =
    availability?.slots.filter((slot) => slot.scheduleId === scheduleId) ?? [];
  const selectedDoctor = doctors.find((doctor) => doctor.id === doctorId);
  const selectedDoctorName = selectedDoctor?.fullName ?? currentDoctorName;
  const selectedDoctorAvatarUrl = selectedDoctor
    ? selectedDoctor.avatarUrl
    : doctorId === currentDoctorId
      ? currentDoctorAvatarUrl
      : null;

  return (
    <div className="space-y-4">
      <Field id="reschedule-doctor" label="Doctor" required>
        <select
          id="reschedule-doctor"
          value={doctorId}
          onChange={(event) => onDoctorChange(event.target.value)}
          className={cn(inputClassName, "h-9")}
        >
          {!hasCurrentDoctor && (
            <option value={currentDoctorId}>{currentDoctorName} (current)</option>
          )}
          {doctors.map((doctor) => (
            <option key={doctor.id} value={doctor.id}>
              {doctor.fullName} — {doctor.specialization}
              {doctor.id === currentDoctorId ? " (current)" : ""}
            </option>
          ))}
        </select>
        <div className="mt-2 flex items-center gap-2 rounded-md border border-line bg-slate-50/60 px-2.5 py-2">
          <DoctorAvatar
            name={selectedDoctorName}
            src={selectedDoctorAvatarUrl}
            size="xs"
          />
          <span className="truncate text-[12px] text-muted">
            {selectedDoctorName}
          </span>
        </div>
      </Field>

      <Field id="reschedule-date" label="Date" required>
        <Input
          id="reschedule-date"
          type="date"
          min={minDate}
          value={date}
          onChange={(event) => onDateChange(event.target.value)}
          className={cn(inputClassName, "h-9")}
        />
      </Field>

      {loading ? (
        <div className="flex items-center gap-2 text-[12px] text-muted">
          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-line-strong border-t-brand-700" />
          Loading available slots…
        </div>
      ) : !availability ? (
        <p className="text-[12px] text-muted">
          Select a doctor and date to see available slots.
        </p>
      ) : schedules.length === 0 ? (
        <p className="rounded-lg border border-warning bg-warning-soft px-3.5 py-2.5 text-[12px] text-warning">
          This doctor has no clinic blocks on the selected date. Choose another
          date or doctor.
        </p>
      ) : (
        <>
          <Field id="reschedule-clinic" label="Clinic block" required>
            <select
              id="reschedule-clinic"
              value={scheduleId}
              onChange={(event) => onScheduleChange(event.target.value)}
              className={cn(inputClassName, "h-9")}
            >
              <option value="">Select a clinic</option>
              {schedules.map((schedule) => (
                <option key={schedule.id} value={schedule.id}>
                  {formatClinicTimeRange(schedule.startTime, schedule.endTime)}
                  {schedule.room && ` — ${schedule.room}`}
                  {" · "}
                  {schedule.slotMinutes} min slots
                </option>
              ))}
            </select>
          </Field>

          {scheduleId ? (
            <div>
              <p className="text-[11px] font-medium text-subtle">
                Available slots
              </p>
              {slots.length === 0 ? (
                <p className="mt-1 text-[12px] text-muted">
                  No slots available in this clinic block.
                </p>
              ) : (
                <div className="mt-2 grid max-h-56 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
                  {slots.map((slot) => (
                    <button
                      key={slot.start}
                      type="button"
                      onClick={() => onSlotChange(slot.start)}
                      disabled={!slot.available}
                      className={cn(
                        "rounded-lg border px-2.5 py-2 text-[12px] font-medium transition-colors",
                        slot.available
                          ? "border-line text-ink hover:border-brand-300 hover:bg-brand-50/60"
                          : "cursor-not-allowed border-dashed border-line-strong bg-slate-50/80 text-subtle",
                        slotStart === slot.start &&
                          "border-brand-700 bg-brand-50/70 text-brand-800",
                      )}
                    >
                      {slot.startTime}
                      {slot.state !== "available" && (
                        <span className="ml-1 text-[10px] font-normal text-muted">
                          {slot.state}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <p className="text-[12px] text-muted">
              Select a clinic to see available time slots.
            </p>
          )}
        </>
      )}

      {error ? (
        <p role="alert" className="text-[12px] text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function formatInputDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function AppointmentDetailSkeleton() {
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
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
          <Skeleton className="h-4 w-32" />
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-10 w-full" />
            ))}
          </div>
        </Card>
      </div>
      <div className="space-y-5">
        <Card className="p-5">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="mt-4 h-9 w-full" />
          <Skeleton className="mt-2 h-9 w-full" />
          <Skeleton className="mt-2 h-9 w-full" />
        </Card>
      </div>
    </div>
  );
}
