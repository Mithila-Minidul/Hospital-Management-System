export const ADMISSION_STATUSES = ['ADMITTED', 'DISCHARGED'] as const;

export type AdmissionStatus = (typeof ADMISSION_STATUSES)[number];

export const OPEN_ADMISSION_STATUS: AdmissionStatus = 'ADMITTED';

export const ADMISSION_STATUS_LABELS: Record<string, string> = {
  ADMITTED: 'Admitted',
  DISCHARGED: 'Discharged',
};

export const WARD_TYPES = [
  'GENERAL',
  'ICU',
  'SURGICAL',
  'MATERNITY',
  'PAEDIATRIC',
  'ISOLATION',
] as const;

export type WardType = (typeof WARD_TYPES)[number];

export const WARD_TYPE_LABELS: Record<string, string> = {
  GENERAL: 'General ward',
  ICU: 'Intensive care',
  SURGICAL: 'Surgical ward',
  MATERNITY: 'Maternity',
  PAEDIATRIC: 'Paediatric',
  ISOLATION: 'Isolation',
};

export const ADMISSION_SORT_FIELDS = ['admissionDate', 'createdAt'] as const;

export type AdmissionSortField = (typeof ADMISSION_SORT_FIELDS)[number];

export const ADMISSION_REASON_MAX_LENGTH = 500;
export const ADMISSION_NOTES_MAX_LENGTH = 4000;
export const ADMISSION_SUMMARY_MAX_LENGTH = 4000;
export const ADMISSION_OBSERVATION_MAX_LENGTH = 2000;

export const WARD_NAME_MAX_LENGTH = 120;
export const WARD_FLOOR_MAX_LENGTH = 120;
export const WARD_DESCRIPTION_MAX_LENGTH = 500;
export const WARD_DAILY_RATE_MAX = 10_000_000;

export const BED_LABEL_MAX_LENGTH = 32;
export const BED_NOTES_MAX_LENGTH = 500;

export const ADMISSION_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
