"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AppIcon } from "@/components/app-icon";
import { Modal } from "@/components/staff/staff-dialog";
import {
  dayLabel,
  formatClinicDuration,
  todayDayOfWeek,
  WEEK_DAYS,
} from "@/components/staff/staff-utils";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, inputClassName } from "@/components/ui/input";
import {
  ApiError,
  createDoctorScheduleRequest,
  updateDoctorScheduleRequest,
  type DoctorSchedule,
} from "@/lib/api";
import { clearToken } from "@/lib/auth";
import { cn } from "@/lib/cn";

const SLOT_OPTIONS = [10, 15, 20, 30, 45, 60];

export function ScheduleEditor({
  doctorId,
  schedule,
  initialDay,
  onClose,
  onSaved,
}: {
  doctorId: string;
  schedule?: DoctorSchedule | null;
  initialDay?: number;
  onClose: () => void;
  onSaved: (schedule: DoctorSchedule) => void;
}) {
  const router = useRouter();
  const [dayOfWeek, setDayOfWeek] = useState(
    schedule?.dayOfWeek ?? initialDay ?? todayDayOfWeek(),
  );
  const [startTime, setStartTime] = useState(schedule?.startTime ?? "09:00");
  const [endTime, setEndTime] = useState(schedule?.endTime ?? "12:00");
  const [slotMinutes, setSlotMinutes] = useState(schedule?.slotMinutes ?? 15);
  const [room, setRoom] = useState(schedule?.room ?? "");
  const [isActive, setIsActive] = useState(schedule?.isActive ?? true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const start = timeToMinutes(startTime);
  const end = timeToMinutes(endTime);
  const duration = end - start;
  const slotCount =
    duration > 0 && slotMinutes > 0 ? Math.floor(duration / slotMinutes) : 0;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!startTime || !endTime) {
      setError("Choose a start and end time for this clinic block.");
      return;
    }

    if (end <= start) {
      setError("The end time must be after the start time.");
      return;
    }

    if (duration < slotMinutes) {
      setError("The block must be at least one appointment slot long.");
      return;
    }

    const payload = {
      dayOfWeek,
      startTime,
      endTime,
      slotMinutes,
      room: room.trim() ? room.trim() : null,
      isActive,
    };

    setSaving(true);

    try {
      const saved = schedule
        ? await updateDoctorScheduleRequest(doctorId, schedule.id, payload)
        : await createDoctorScheduleRequest(doctorId, payload);

      onSaved(saved);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        clearToken();
        router.replace("/login");
        return;
      }

      setError(
        caught instanceof ApiError
          ? caught.message
          : "Unable to save this clinic block. Please try again.",
      );
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={schedule ? "Edit clinic block" : "Add clinic block"}
      description="Weekly clinic blocks repeat every week until changed."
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
          <Button
            type="submit"
            form="schedule-form"
            disabled={saving}
            className="h-9"
          >
            {saving ? (
              <>
                <span
                  className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white"
                  aria-hidden="true"
                />
                Saving…
              </>
            ) : (
              <>
                <AppIcon name="check" className="h-4 w-4" />
                {schedule ? "Save block" : "Add block"}
              </>
            )}
          </Button>
        </>
      }
    >
      <form id="schedule-form" onSubmit={handleSubmit} noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field id="schedule-day" label="Day of the week" required>
              <div className="relative">
                <select
                  id="schedule-day"
                  value={dayOfWeek}
                  onChange={(event) => setDayOfWeek(Number(event.target.value))}
                  className={cn(inputClassName, "appearance-none pr-9")}
                >
                  {WEEK_DAYS.map((day, index) => (
                    <option key={day} value={index + 1}>
                      {day}
                    </option>
                  ))}
                </select>
                <AppIcon
                  name="chevronDown"
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle"
                />
              </div>
            </Field>
          </div>

          <Field id="schedule-start" label="Start time" required>
            <Input
              id="schedule-start"
              type="time"
              step={300}
              value={startTime}
              onChange={(event) => setStartTime(event.target.value)}
              required
            />
          </Field>

          <Field id="schedule-end" label="End time" required>
            <Input
              id="schedule-end"
              type="time"
              step={300}
              value={endTime}
              onChange={(event) => setEndTime(event.target.value)}
              required
            />
          </Field>

          <Field
            id="schedule-slot"
            label="Appointment slot"
            required
            hint={
              slotCount > 0
                ? `${slotCount} ${slotCount === 1 ? "slot" : "slots"} of ${formatClinicDuration(slotMinutes)}`
                : "Choose how long each appointment lasts."
            }
          >
            <div className="relative">
              <select
                id="schedule-slot"
                value={slotMinutes}
                onChange={(event) => setSlotMinutes(Number(event.target.value))}
                className={cn(inputClassName, "appearance-none pr-9")}
              >
                {SLOT_OPTIONS.map((minutes) => (
                  <option key={minutes} value={minutes}>
                    {formatClinicDuration(minutes)}
                  </option>
                ))}
              </select>
              <AppIcon
                name="chevronDown"
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle"
              />
            </div>
          </Field>

          <Field
            id="schedule-room"
            label="Room or clinic"
            hint="Shown on the weekly board."
          >
            <Input
              id="schedule-room"
              value={room}
              onChange={(event) => setRoom(event.target.value)}
              placeholder="e.g. Ward 3 · Room 7"
              maxLength={60}
              autoComplete="off"
            />
          </Field>
        </div>

        <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-lg border border-line bg-slate-50/60 px-3.5 py-3">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(event) => setIsActive(event.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-line-strong text-brand-700 focus:ring-brand-500/30"
          />
          <span>
            <span className="block text-[12.5px] font-medium text-ink">
              Block is active
            </span>
            <span className="mt-0.5 block text-[11px] leading-5 text-muted">
              Inactive blocks stay on record but do not appear on the live
              clinic board.
            </span>
          </span>
        </label>

        {error ? (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-danger-soft px-3.5 py-3 text-[12px] leading-5 text-danger"
          >
            <AppIcon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </div>
        ) : null}

        <p className="mt-4 text-[11px] text-subtle">
          Planning {dayLabel(dayOfWeek)} ·{" "}
          {startTime && endTime
            ? `${startTime} – ${endTime}`
            : "choose a time range"}
          .
        </p>
      </form>
    </Modal>
  );
}

function timeToMinutes(value: string): number {
  const [hours, minutes] = value.split(":").map(Number);

  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return 0;

  return hours * 60 + minutes;
}
