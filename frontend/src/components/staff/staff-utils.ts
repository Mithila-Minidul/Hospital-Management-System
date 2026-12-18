import type { BadgeTone } from "@/components/ui/badge";
import type { DoctorSchedule } from "@/lib/api";

export const WEEK_DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

export function dayLabel(dayOfWeek: number): string {
  return WEEK_DAYS[dayOfWeek - 1] ?? "Day";
}

export function todayDayOfWeek(): number {
  const day = new Date().getDay();
  return day === 0 ? 7 : day;
}

export function formatClinicTime(value: string): string {
  const [hours, minutes] = value.split(":").map(Number);

  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return value;

  const period = hours >= 12 ? "PM" : "AM";
  const hour = hours % 12 || 12;
  return `${hour}:${String(minutes).padStart(2, "0")} ${period}`;
}

export function formatClinicTimeRange(
  startTime: string,
  endTime: string,
): string {
  return `${formatClinicTime(startTime)} – ${formatClinicTime(endTime)}`;
}

export function scheduleMinutes(schedule: {
  startTime: string;
  endTime: string;
}): number {
  return timeToMinutes(schedule.endTime) - timeToMinutes(schedule.startTime);
}

export function formatClinicDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;

  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;

  return remainder === 0 ? `${hours}h` : `${hours}h ${remainder}m`;
}

export function formatWeeklyHours(minutes: number): string {
  const hours = minutes / 60;

  if (!Number.isFinite(hours) || hours <= 0) return "0h";

  const rounded = Math.round(hours * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}h` : `${rounded.toFixed(1)}h`;
}

export function doctorStatusLabel(status: string): string {
  switch (status) {
    case "ACTIVE":
      return "Active";
    case "SUSPENDED":
      return "Suspended";
    default:
      return status.charAt(0) + status.slice(1).toLowerCase();
  }
}

export function doctorStatusTone(status: string): BadgeTone {
  switch (status) {
    case "ACTIVE":
      return "success";
    case "SUSPENDED":
      return "warning";
    default:
      return "neutral";
  }
}

export function sortedSchedules(schedules: DoctorSchedule[]): DoctorSchedule[] {
  return [...schedules].sort(
    (left, right) =>
      left.dayOfWeek - right.dayOfWeek ||
      left.startTime.localeCompare(right.startTime),
  );
}

export function activeSchedules(schedules: DoctorSchedule[]): DoctorSchedule[] {
  return schedules.filter((schedule) => schedule.isActive);
}

function timeToMinutes(value: string): number {
  const [hours, minutes] = value.split(":").map(Number);

  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return 0;

  return hours * 60 + minutes;
}
