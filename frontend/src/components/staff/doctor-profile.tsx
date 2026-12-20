"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppIcon } from "@/components/app-icon";
import { DoctorAvatar } from "@/components/staff/doctor-avatar";
import { ScheduleEditor } from "@/components/staff/schedule-editor";
import { ConfirmDialog } from "@/components/staff/staff-dialog";
import { StaffPage } from "@/components/staff/staff-page";
import {
  dayLabel,
  doctorStatusLabel,
  doctorStatusTone,
  formatClinicDuration,
  formatClinicTimeRange,
  formatWeeklyHours,
  scheduleMinutes,
  sortedSchedules,
  todayDayOfWeek,
  WEEK_DAYS,
} from "@/components/staff/staff-utils";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClassName } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppSession } from "@/lib/app-session";
import {
  ApiError,
  deleteDoctorScheduleRequest,
  doctorRequest,
  removeDoctorAvatarRequest,
  updateDoctorRequest,
  uploadDoctorAvatarRequest,
  type DoctorDetail,
  type DoctorSchedule,
} from "@/lib/api";
import { clearToken } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { formatDate, formatNumber } from "@/lib/format";
import { hasAnyPermission } from "@/lib/permissions";

type LoadState = "loading" | "ready" | "error" | "missing";

type EditorState = {
  schedule: DoctorSchedule | null;
  dayOfWeek?: number;
};

function notifySessionUpdated() {
  window.dispatchEvent(new Event("hms:session-updated"));
}

export function DoctorProfile({ doctorId }: { doctorId: string }) {
  const router = useRouter();
  const user = useAppSession();
  const canWrite = hasAnyPermission(user.permissions, ["doctors:write"]);

  const [doctor, setDoctor] = useState<DoctorDetail | null>(null);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [reloadKey, setReloadKey] = useState(0);
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DoctorSchedule | null>(null);
  const [deletePending, setDeletePending] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [statusPending, setStatusPending] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [avatarPending, setAvatarPending] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  async function handleAvatarSelected(file: File | undefined) {
    if (!file) return;

    setAvatarPending(true);
    setAvatarError(null);

    try {
      const updated = await uploadDoctorAvatarRequest(doctorId, file);
      setDoctor(updated);
      if (updated.email.toLowerCase() === user.email.toLowerCase()) {
        notifySessionUpdated();
      }
      setNotice("Doctor photo updated.");
    } catch (error) {
      setAvatarError(
        error instanceof ApiError
          ? error.message
          : "Unable to upload the photo. Please try again.",
      );
    } finally {
      setAvatarPending(false);
    }
  }

  async function handleAvatarRemove() {
    setAvatarPending(true);
    setAvatarError(null);

    try {
      const updated = await removeDoctorAvatarRequest(doctorId);
      setDoctor(updated);
      if (updated.email.toLowerCase() === user.email.toLowerCase()) {
        notifySessionUpdated();
      }
      setNotice("Doctor photo removed.");
    } catch (error) {
      setAvatarError(
        error instanceof ApiError
          ? error.message
          : "Unable to remove the photo. Please try again.",
      );
    } finally {
      setAvatarPending(false);
    }
  }

  useEffect(() => {
    let active = true;

    doctorRequest(doctorId)
      .then((data) => {
        if (!active) return;

        setDoctor(data);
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
  }, [doctorId, reloadKey]);

  if (loadState === "loading") {
    return (
      <StaffPage
        title="Doctor profile"
        description="Professional details, account access and weekly clinic schedule."
        backHref="/staff/doctors"
        backLabel="Doctors"
      >
        <DoctorProfileSkeleton />
      </StaffPage>
    );
  }

  if (loadState === "missing") {
    return (
      <StaffPage
        title="Doctor not found"
        description="The doctor record you requested is not available."
        backHref="/staff/doctors"
        backLabel="Doctors"
      >
        <Card className="max-w-[680px] p-6 sm:p-8">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-warning-soft text-warning">
            <AppIcon name="alert" className="h-5 w-5" />
          </span>
          <h2 className="mt-4 text-[20px] font-semibold tracking-[-0.02em] text-ink">
            This doctor record does not exist
          </h2>
          <p className="mt-2 text-[13px] leading-6 text-muted">
            The record may have been removed, or the link is no longer valid.
            Search the directory for the correct doctor.
          </p>
          <Link
            href="/staff/doctors"
            className={buttonClassName({
              variant: "secondary",
              className: "mt-5 h-9",
            })}
          >
            <AppIcon name="arrowLeft" className="h-4 w-4" />
            Back to doctors
          </Link>
        </Card>
      </StaffPage>
    );
  }

  if (loadState === "error" || !doctor) {
    return (
      <StaffPage
        title="Doctor profile"
        description="Professional details, account access and weekly clinic schedule."
        backHref="/staff/doctors"
        backLabel="Doctors"
      >
        <Card className="max-w-[680px] p-6 sm:p-8">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-danger-soft text-danger">
            <AppIcon name="alert" className="h-5 w-5" />
          </span>
          <h2 className="mt-4 text-[20px] font-semibold tracking-[-0.02em] text-ink">
            We couldn’t open this doctor
          </h2>
          <p className="mt-2 text-[13px] leading-6 text-muted">
            The staff service did not respond. Check your connection and try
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
              href="/staff/doctors"
              className={buttonClassName({
                variant: "secondary",
                className: "h-10",
              })}
            >
              Back to doctors
            </Link>
          </div>
        </Card>
      </StaffPage>
    );
  }

  const today = todayDayOfWeek();
  const activeBlocks = doctor.schedules.filter((schedule) => schedule.isActive);
  const weeklyMinutes = activeBlocks.reduce(
    (total, schedule) => total + scheduleMinutes(schedule),
    0,
  );
  const todayBlocks = sortedSchedules(doctor.schedules).filter(
    (schedule) => schedule.dayOfWeek === today && schedule.isActive,
  );
  const statusActive = doctor.status === "ACTIVE";

  const nextClinic = [...activeBlocks]
    .map((schedule) => ({
      schedule,
      offset: (schedule.dayOfWeek - today + 7) % 7,
    }))
    .sort(
      (left, right) =>
        left.offset - right.offset ||
        left.schedule.startTime.localeCompare(right.schedule.startTime),
    )[0];

  function handleScheduleSaved(saved: DoctorSchedule) {
    setDoctor((current) => {
      if (!current) return current;

      const exists = current.schedules.some(
        (schedule) => schedule.id === saved.id,
      );
      const schedules = exists
        ? current.schedules.map((schedule) =>
            schedule.id === saved.id ? saved : schedule,
          )
        : [...current.schedules, saved];

      return {
        ...current,
        schedules: sortedSchedules(schedules),
        scheduleCount: schedules.length,
      };
    });
    setEditor(null);
    setNotice("Clinic block saved.");
  }

  async function confirmDeleteSchedule() {
    if (!doctor || !deleteTarget) return;

    setDeletePending(true);
    setDeleteError(null);

    try {
      await deleteDoctorScheduleRequest(doctor.id, deleteTarget.id);

      setDoctor((current) => {
        if (!current) return current;

        const schedules = current.schedules.filter(
          (schedule) => schedule.id !== deleteTarget.id,
        );

        return {
          ...current,
          schedules,
          scheduleCount: schedules.length,
        };
      });
      setDeleteTarget(null);
      setNotice("Clinic block removed.");
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        clearToken();
        router.replace("/login");
        return;
      }

      setDeleteError(
        caught instanceof ApiError
          ? caught.message
          : "Unable to remove this clinic block. Please try again.",
      );
    } finally {
      setDeletePending(false);
    }
  }

  async function changeStatus() {
    if (!doctor) return;

    const nextStatus = statusActive ? "SUSPENDED" : "ACTIVE";
    setStatusPending(true);
    setStatusError(null);

    try {
      const updated = await updateDoctorRequest(doctor.id, {
        status: nextStatus,
      });

      setDoctor(updated);
      setStatusDialogOpen(false);
      setNotice(
        nextStatus === "SUSPENDED"
          ? "Doctor account suspended."
          : "Doctor access restored.",
      );
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        clearToken();
        router.replace("/login");
        return;
      }

      setStatusError(
        caught instanceof ApiError
          ? caught.message
          : "Unable to update account access. Please try again.",
      );
    } finally {
      setStatusPending(false);
    }
  }

  const actions = (
    <>
      {canWrite ? (
        <Link
          href={`/staff/doctors/${doctor.id}/edit`}
          className={buttonClassName({ className: "h-9 px-3.5" })}
        >
          <AppIcon name="edit" className="h-4 w-4" />
          Edit doctor
        </Link>
      ) : (
        <Badge tone="neutral" className="h-8 px-3 text-[9px]">
          Read-only access
        </Badge>
      )}
      {canWrite ? (
        <Button
          variant="secondary"
          onClick={() => {
            setStatusError(null);
            setStatusDialogOpen(true);
          }}
          className="h-9 px-3.5"
        >
          <AppIcon name={statusActive ? "lock" : "check"} className="h-4 w-4" />
          {statusActive ? "Suspend account" : "Restore access"}
        </Button>
      ) : null}
      {canWrite && doctor.avatarUrl ? (
        <Button
          variant="ghost"
          onClick={() => void handleAvatarRemove()}
          disabled={avatarPending}
          className="h-9 px-3.5"
        >
          Remove photo
        </Button>
      ) : null}
    </>
  );

  return (
    <StaffPage
      title="Doctor profile"
      description="Professional details, account access and weekly clinic schedule."
      backHref="/staff/doctors"
      backLabel="Doctors"
      actions={actions}
    >
      {notice ? (
        <div
          role="status"
          className="mb-4 flex items-center gap-2.5 rounded-lg border border-green-200 bg-success-soft px-3.5 py-2.5 text-[12.5px] font-medium text-success"
        >
          <AppIcon name="check" className="h-4 w-4 shrink-0" />
          <span className="flex-1">{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss message"
            className="flex h-6 w-6 items-center justify-center rounded-md text-success/70 transition-colors hover:bg-green-100 hover:text-success"
          >
            <AppIcon name="close" className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {avatarError ? (
        <div
          role="alert"
          className="mb-4 flex items-center gap-2.5 rounded-lg border border-danger-soft bg-danger-soft/50 px-3.5 py-2.5 text-[12.5px] font-medium text-danger"
        >
          <AppIcon name="alert" className="h-4 w-4 shrink-0" />
          <span className="flex-1">{avatarError}</span>
          <button
            type="button"
            onClick={() => setAvatarError(null)}
            aria-label="Dismiss message"
            className="flex h-6 w-6 items-center justify-center rounded-md text-danger/70 transition-colors hover:bg-danger-soft"
          >
            <AppIcon name="close" className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      <Card className="relative overflow-hidden rounded-2xl">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-1/2 bg-[radial-gradient(70%_120%_at_100%_0%,rgba(43,127,186,0.09),transparent_70%)]"
        />

        <div className="relative flex flex-col gap-5 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center">
            <div className="relative w-fit shrink-0">
              <DoctorAvatar
                name={doctor.fullName}
                src={doctor.avatarUrl}
                size="xl"
                className="ring-2 ring-brand-100"
              />
              {canWrite ? (
                <>
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    disabled={avatarPending}
                    aria-label="Change doctor photo"
                    className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border border-line bg-surface text-muted shadow-card transition-colors hover:border-brand-200 hover:text-brand-700 disabled:opacity-60"
                  >
                    <AppIcon
                      name={avatarPending ? "refresh" : "upload"}
                      className={cn(
                        "h-3.5 w-3.5",
                        avatarPending && "animate-spin",
                      )}
                    />
                  </button>
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={(event) => {
                      void handleAvatarSelected(event.target.files?.[0]);
                      event.target.value = "";
                    }}
                  />
                </>
              ) : null}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={doctorStatusTone(doctor.status)}>
                  {doctorStatusLabel(doctor.status)}
                </Badge>
                <Badge tone="neutral">{doctor.department.name}</Badge>
                <Badge tone="brand">Doctor</Badge>
              </div>

              <h2 className="mt-2.5 text-[27px] font-semibold leading-tight tracking-[-0.035em] text-ink sm:text-[30px]">
                {doctor.fullName}
              </h2>

              <p className="mt-1 text-[13px] font-medium text-muted">
                {doctor.specialization}
              </p>

              <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[12px] text-muted">
                <a
                  href={`mailto:${doctor.email}`}
                  className="inline-flex items-center gap-1.5 font-medium text-brand-700 transition-colors hover:text-brand-800"
                >
                  <AppIcon name="file" className="h-3.5 w-3.5" />
                  {doctor.email}
                </a>
                {doctor.phone ? (
                  <>
                    <span className="text-line-strong" aria-hidden="true">
                      ·
                    </span>
                    <a
                      href={`tel:${doctor.phone.replace(/[^\d+]/g, "")}`}
                      className="inline-flex items-center gap-1.5 font-medium text-brand-700 transition-colors hover:text-brand-800"
                    >
                      <AppIcon name="phone" className="h-3.5 w-3.5" />
                      {doctor.phone}
                    </a>
                  </>
                ) : null}
                <span className="text-line-strong" aria-hidden="true">
                  ·
                </span>
                <span>Joined {formatDate(doctor.createdAt)}</span>
              </div>
            </div>
          </div>
        </div>
      </Card>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <MiniStat
          icon="calendar"
          label="Clinic blocks"
          value={formatNumber(doctor.schedules.length)}
          detail={`${activeBlocks.length} active this week`}
        />
        <MiniStat
          icon="appointments"
          label="Appointments"
          value={formatNumber(doctor.appointmentCount)}
          detail="All-time linked visits"
        />
        <MiniStat
          icon="records"
          label="Medical records"
          value={formatNumber(doctor.medicalRecordCount)}
          detail="Notes authored"
        />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <Card className="p-5">
            <div className="flex items-start gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                <AppIcon name="doctor" className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h2 className="text-[15px] font-semibold text-ink">
                  About the doctor
                </h2>
                <p className="mt-0.5 text-[11.5px] text-subtle">
                  Professional summary and clinical focus
                </p>
              </div>
            </div>

            <p className="mt-4 text-[12.5px] leading-6 text-muted">
              {doctor.bio ?? "No professional summary has been added yet."}
            </p>

            {canWrite && !doctor.bio ? (
              <Link
                href={`/staff/doctors/${doctor.id}/edit`}
                className="mt-3 inline-flex items-center gap-1 text-[11.5px] font-medium text-brand-700 transition-colors hover:text-brand-800"
              >
                Add a summary
                <AppIcon name="arrowRight" className="h-3.5 w-3.5" />
              </Link>
            ) : null}
          </Card>

          <Card className="overflow-hidden">
            <header className="flex flex-col gap-3 border-b border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-[15px] font-semibold text-ink">
                  Weekly clinic schedule
                </h2>
                <p className="mt-0.5 text-[11.5px] text-subtle">
                  Recurring blocks used for appointment availability
                </p>
              </div>

              {canWrite ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setEditor({ schedule: null })}
                  className="h-8 self-start"
                >
                  <AppIcon name="plus" className="h-3.5 w-3.5" />
                  Add block
                </Button>
              ) : null}
            </header>

            <div className="divide-y divide-line">
              {WEEK_DAYS.map((day, index) => {
                const dayOfWeek = index + 1;
                const blocks = sortedSchedules(doctor.schedules).filter(
                  (schedule) => schedule.dayOfWeek === dayOfWeek,
                );
                const isToday = dayOfWeek === today;

                return (
                  <div
                    key={day}
                    className={cn("px-5 py-4", isToday && "bg-brand-50/30")}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-subtle">
                          {day}
                        </p>
                        {isToday ? (
                          <Badge
                            tone="brand"
                            className="px-1.5 py-0 text-[8.5px]"
                          >
                            Today
                          </Badge>
                        ) : null}
                        <span className="text-[10.5px] text-subtle">
                          {blocks.length}{" "}
                          {blocks.length === 1 ? "block" : "blocks"}
                        </span>
                      </div>

                      {canWrite ? (
                        <button
                          type="button"
                          onClick={() =>
                            setEditor({ schedule: null, dayOfWeek })
                          }
                          aria-label={`Add a ${day} clinic block`}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-subtle transition-colors hover:bg-surface hover:text-brand-700"
                        >
                          <AppIcon name="plus" className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                    </div>

                    {blocks.length > 0 ? (
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {blocks.map((block) => (
                          <div
                            key={block.id}
                            className={cn(
                              "group min-w-[170px] rounded-lg border px-3 py-2.5 transition-colors",
                              block.isActive
                                ? "border-line bg-surface"
                                : "border-dashed border-line-strong bg-slate-50/70",
                            )}
                          >
                            <div className="flex items-center gap-2">
                              <p className="text-[11.5px] font-semibold text-ink">
                                {formatClinicTimeRange(
                                  block.startTime,
                                  block.endTime,
                                )}
                              </p>
                              {!block.isActive ? (
                                <Badge
                                  tone="warning"
                                  className="px-1.5 py-0 text-[8px]"
                                >
                                  Inactive
                                </Badge>
                              ) : null}
                            </div>
                            <p className="mt-0.5 text-[10.5px] text-muted">
                              {block.room ?? "Room to be confirmed"}
                            </p>
                            <p className="mt-0.5 text-[10px] text-subtle">
                              {formatClinicDuration(block.slotMinutes)} slots
                            </p>

                            {canWrite ? (
                              <div className="mt-2 flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setEditor({ schedule: block })}
                                  aria-label={`Edit ${day} clinic block`}
                                  className="flex h-8 w-8 items-center justify-center rounded text-subtle transition-colors hover:bg-slate-100 hover:text-ink"
                                >
                                  <AppIcon name="edit" className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDeleteError(null);
                                    setDeleteTarget(block);
                                  }}
                                  aria-label={`Remove ${day} clinic block`}
                                  className="flex h-8 w-8 items-center justify-center rounded text-subtle transition-colors hover:bg-danger-soft hover:text-danger"
                                >
                                  <AppIcon name="trash" className="h-3 w-3" />
                                </button>
                              </div>
                            ) : null}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-1.5 text-[11.5px] text-subtle">
                        No clinic scheduled.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="p-5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                <AppIcon name="staff" className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-[13px] font-semibold text-ink">
                  Professional details
                </h2>
                <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                  Staff record
                </p>
              </div>
            </div>

            <dl className="mt-4 space-y-4">
              <DetailRow label="Department">{doctor.department.name}</DetailRow>
              <DetailRow label="Specialisation">
                {doctor.specialization}
              </DetailRow>
              <DetailRow label="Medical licence">
                {doctor.licenseNumber}
              </DetailRow>
              <DetailRow label="Joined">
                {formatDate(doctor.createdAt)}
              </DetailRow>
              <DetailRow label="Last updated">
                {formatDate(doctor.updatedAt)}
              </DetailRow>
            </dl>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                <AppIcon name="phone" className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-[13px] font-semibold text-ink">Contact</h2>
                <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                  Reachable details
                </p>
              </div>
            </div>

            <dl className="mt-4 space-y-4">
              <DetailRow label="Email">
                <a
                  href={`mailto:${doctor.email}`}
                  className="break-all font-medium text-brand-700 transition-colors hover:text-brand-800"
                >
                  {doctor.email}
                </a>
              </DetailRow>
              <DetailRow label="Phone">
                {doctor.phone ? (
                  <a
                    href={`tel:${doctor.phone.replace(/[^\d+]/g, "")}`}
                    className="font-medium text-brand-700 transition-colors hover:text-brand-800"
                  >
                    {doctor.phone}
                  </a>
                ) : (
                  "Not provided"
                )}
              </DetailRow>
            </dl>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                <AppIcon name="clock" className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-[13px] font-semibold text-ink">
                  Clinic summary
                </h2>
                <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                  Current week
                </p>
              </div>
            </div>

            <dl className="mt-4 space-y-4">
              <DetailRow label="Weekly clinic time">
                {formatWeeklyHours(weeklyMinutes)}
              </DetailRow>
              <DetailRow label="Active blocks">
                {activeBlocks.length} of {doctor.schedules.length}
              </DetailRow>
              <DetailRow label="Today">
                {todayBlocks.length > 0
                  ? todayBlocks
                      .map((block) =>
                        formatClinicTimeRange(block.startTime, block.endTime),
                      )
                      .join(" · ")
                  : "No clinic today"}
              </DetailRow>
              <DetailRow label="Next clinic">
                {nextClinic
                  ? `${dayLabel(nextClinic.schedule.dayOfWeek)} · ${formatClinicTimeRange(
                      nextClinic.schedule.startTime,
                      nextClinic.schedule.endTime,
                    )}`
                  : "Not scheduled"}
              </DetailRow>
            </dl>
          </Card>

          <Card className="p-5">
            <div className="flex items-start gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                <AppIcon name="shield" className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[12px] font-semibold text-ink">
                  Schedule policy
                </p>
                <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                  Recurring availability
                </p>
              </div>
            </div>
            <p className="mt-3 text-[11.5px] leading-5 text-muted">
              Blocks repeat weekly and define bookable appointment slots.
              Deactivating a block keeps it on record without publishing it to
              the clinic board.
            </p>
          </Card>
        </div>
      </div>

      {editor ? (
        <ScheduleEditor
          key={`${editor.schedule?.id ?? "new"}-${editor.dayOfWeek ?? 0}`}
          doctorId={doctor.id}
          schedule={editor.schedule}
          initialDay={editor.dayOfWeek}
          onClose={() => setEditor(null)}
          onSaved={handleScheduleSaved}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove clinic block?"
        description={
          <>
            This removes the{" "}
            <strong className="font-semibold text-ink">
              {deleteTarget
                ? `${dayLabel(deleteTarget.dayOfWeek)} ${formatClinicTimeRange(
                    deleteTarget.startTime,
                    deleteTarget.endTime,
                  )}`
                : ""}
            </strong>{" "}
            block from {doctor.fullName}’s recurring schedule. Existing
            appointments are not affected.
          </>
        }
        confirmLabel="Remove block"
        onConfirm={() => void confirmDeleteSchedule()}
        onClose={() => {
          if (!deletePending) setDeleteTarget(null);
        }}
        pending={deletePending}
        error={deleteError}
      />

      <ConfirmDialog
        open={statusDialogOpen}
        title={
          statusActive ? "Suspend doctor account?" : "Restore doctor access?"
        }
        description={
          statusActive ? (
            <>
              <strong className="font-semibold text-ink">
                {doctor.fullName}
              </strong>{" "}
              will be signed out immediately and marked suspended. Their
              profile, schedule and clinical records stay intact, and access can
              be restored later.
            </>
          ) : (
            <>
              <strong className="font-semibold text-ink">
                {doctor.fullName}
              </strong>{" "}
              will be able to sign in again and use their assigned role.
              Existing schedules and records are unchanged.
            </>
          )
        }
        confirmLabel={statusActive ? "Suspend account" : "Restore access"}
        tone={statusActive ? "danger" : "primary"}
        onConfirm={() => void changeStatus()}
        onClose={() => {
          if (!statusPending) setStatusDialogOpen(false);
        }}
        pending={statusPending}
        error={statusError}
      />
    </StaffPage>
  );
}

function MiniStat({
  icon,
  label,
  value,
  detail,
}: {
  icon: "calendar" | "appointments" | "records";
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

function DetailRow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div>
      <dt className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
        {label}
      </dt>
      <dd className="mt-1 text-[12.5px] leading-5 text-ink">{children}</dd>
    </div>
  );
}

function DoctorProfileSkeleton() {
  return (
    <div aria-busy="true">
      <Card className="p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <Skeleton className="h-16 w-16 rounded-full" />
          <div className="space-y-2.5">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-7 w-64 max-w-full" />
            <Skeleton className="h-3.5 w-80 max-w-full" />
          </div>
        </div>
      </Card>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <Card key={index} className="flex items-center gap-3.5 p-4">
            <Skeleton className="h-10 w-10 rounded-lg" />
            <div className="space-y-2">
              <Skeleton className="h-2.5 w-20" />
              <Skeleton className="h-5 w-12" />
            </div>
          </Card>
        ))}
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <Card className="p-5">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="mt-4 h-3 w-full" />
            <Skeleton className="mt-2 h-3 w-4/5" />
          </Card>
          <Card className="overflow-hidden">
            <div className="border-b border-line px-5 py-4">
              <Skeleton className="h-4 w-44" />
              <Skeleton className="mt-2 h-3 w-56" />
            </div>
            <div className="divide-y divide-line">
              {Array.from({ length: 5 }).map((_, index) => (
                <div key={index} className="flex items-center gap-4 px-5 py-4">
                  <Skeleton className="h-3 w-16" />
                  <Skeleton className="h-14 flex-1" />
                </div>
              ))}
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          {Array.from({ length: 3 }).map((_, index) => (
            <Card key={index} className="p-5">
              <Skeleton className="h-4 w-36" />
              <div className="mt-5 space-y-3">
                {Array.from({ length: 4 }).map((__, row) => (
                  <Skeleton key={row} className="h-8 w-full" />
                ))}
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
