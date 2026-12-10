export const DOCTOR_STATUSES = ['ACTIVE', 'SUSPENDED'] as const;

export type DoctorStatus = (typeof DOCTOR_STATUSES)[number];

export const DOCTOR_SORT_FIELDS = ['name', 'createdAt'] as const;

export type DoctorSortField = (typeof DOCTOR_SORT_FIELDS)[number];

export const DOCTOR_DAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

export const DOCTOR_SCHEDULE_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
export const DOCTOR_PHONE_PATTERN = /^\+?[0-9][0-9\s()-]*$/;
export const DOCTOR_LICENSE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 /.-]*$/;
export const DOCTOR_NAME_PATTERN = /^[\p{L}\p{M} .'-]+$/u;
