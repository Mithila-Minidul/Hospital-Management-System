export const APPOINTMENT_STATUSES = [
  'SCHEDULED',
  'COMPLETED',
  'CANCELLED',
  'NO_SHOW',
] as const;

export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const OPEN_APPOINTMENT_STATUS: AppointmentStatus = 'SCHEDULED';

export const CLOSABLE_APPOINTMENT_STATUSES = [
  'COMPLETED',
  'CANCELLED',
  'NO_SHOW',
] as const;

export type ClosableAppointmentStatus =
  (typeof CLOSABLE_APPOINTMENT_STATUSES)[number];

export const APPOINTMENT_STATUS_LABELS: Record<string, string> = {
  SCHEDULED: 'Scheduled',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  NO_SHOW: 'No-show',
};

export const APPOINTMENT_SORT_FIELDS = ['dateTime', 'createdAt'] as const;

export type AppointmentSortField = (typeof APPOINTMENT_SORT_FIELDS)[number];

export const APPOINTMENT_DAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

export const APPOINTMENT_REASON_MAX_LENGTH = 500;

export const APPOINTMENT_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
