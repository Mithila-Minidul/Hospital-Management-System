export const PATIENT_GENDERS = ['Male', 'Female', 'Other'] as const;

export type PatientGender = (typeof PATIENT_GENDERS)[number];

export const PATIENT_SORT_FIELDS = [
  'createdAt',
  'firstName',
  'lastName',
] as const;

export type PatientSortField = (typeof PATIENT_SORT_FIELDS)[number];

export const PATIENT_HISTORY_LIMIT = 20;
export const PATIENT_DOCUMENT_LIMIT = 50;

export const PATIENT_DOCUMENT_MAX_BYTES = 5 * 1024 * 1024;

export const PATIENT_DOCUMENT_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
] as const;

export const PATIENT_DOCUMENT_MIME_LABELS: Record<string, string> = {
  'application/pdf': 'PDF',
  'image/jpeg': 'JPEG',
  'image/png': 'PNG',
};

export const APPOINTMENT_STATUS_LABELS: Record<string, string> = {
  SCHEDULED: 'Scheduled',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  NO_SHOW: 'No-show',
};

export const ADMISSION_STATUS_LABELS: Record<string, string> = {
  ADMITTED: 'Admitted',
  DISCHARGED: 'Discharged',
  TRANSFERRED: 'Transferred',
};

export const LAB_STATUS_LABELS: Record<string, string> = {
  REQUESTED: 'Requested',
  COLLECTED: 'Sample collected',
  IN_PROGRESS: 'In progress',
  COMPLETED: 'Awaiting verification',
  VERIFIED: 'Verified & released',
  CANCELLED: 'Cancelled',
};
