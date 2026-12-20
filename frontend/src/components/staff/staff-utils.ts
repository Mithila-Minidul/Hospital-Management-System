import type { BadgeTone } from "@/components/ui/badge";
import type { DoctorSchedule } from "@/lib/api";
import { formatDateOnly } from "@/lib/format";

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

export function localDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function localTimeValue(date: Date = new Date()): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export function combineDateAndTime(dateKey: string, time: string): string {
  return new Date(`${dateKey}T${time}:00`).toISOString();
}

export function timeInputFromIso(iso: string): string {
  return localTimeValue(new Date(iso));
}

export function addDaysToKey(dateKey: string, amount: number): string {
  const date = new Date(`${dateKey}T00:00:00`);
  date.setDate(date.getDate() + amount);
  return localDateKey(date);
}

export function startOfWeekKey(dateKey: string): string {
  const date = new Date(`${dateKey}T00:00:00`);
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diff);
  return localDateKey(date);
}

export function formatDateKeyLabel(dateKey: string): string {
  return formatDateOnly(`${dateKey}T00:00:00.000Z`);
}

export function attendanceTone(
  status: string,
): "success" | "warning" | "danger" | "neutral" {
  switch (status) {
    case "PRESENT":
      return "success";
    case "LATE":
      return "warning";
    case "ABSENT":
      return "danger";
    case "ON_LEAVE":
      return "neutral";
    default:
      return "neutral";
  }
}

export function leaveTone(
  status: string,
): "success" | "warning" | "danger" | "neutral" {
  switch (status) {
    case "APPROVED":
      return "success";
    case "PENDING":
      return "warning";
    case "REJECTED":
      return "danger";
    default:
      return "neutral";
  }
}
