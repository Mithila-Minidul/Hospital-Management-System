export const LAB_STATUSES = [
  'REQUESTED',
  'COLLECTED',
  'IN_PROGRESS',
  'COMPLETED',
  'VERIFIED',
  'CANCELLED',
] as const;

export type LabStatus = (typeof LAB_STATUSES)[number];

export const ACTIVE_LAB_STATUSES = [
  'REQUESTED',
  'COLLECTED',
  'IN_PROGRESS',
  'COMPLETED',
] as const;

export type ActiveLabStatus = (typeof ACTIVE_LAB_STATUSES)[number];

export const LAB_STATUS_LABELS: Record<string, string> = {
  REQUESTED: 'Requested',
  COLLECTED: 'Sample collected',
  IN_PROGRESS: 'In progress',
  COMPLETED: 'Awaiting verification',
  VERIFIED: 'Verified & released',
  CANCELLED: 'Cancelled',
};

export const LAB_STATUS_DESCRIPTIONS: Record<string, string> = {
  REQUESTED: 'Order received by the laboratory. The sample has not been collected yet.',
  COLLECTED: 'Sample collected and waiting to be processed at the bench.',
  IN_PROGRESS: 'Analysis is underway. Enter the result once the run is complete.',
  COMPLETED: 'Result entered and waiting for a senior review before release.',
  VERIFIED: 'Result verified and released to the ordering clinician.',
  CANCELLED: 'This order was cancelled before a result was released.',
};

export const LAB_CATEGORIES = [
  'HAEMATOLOGY',
  'BIOCHEMISTRY',
  'MICROBIOLOGY',
  'SEROLOGY',
  'URINALYSIS',
  'IMAGING',
  'CARDIOLOGY',
  'HISTOPATHOLOGY',
  'MOLECULAR',
] as const;

export type LabCategory = (typeof LAB_CATEGORIES)[number];

export const LAB_CATEGORY_LABELS: Record<string, string> = {
  HAEMATOLOGY: 'Haematology',
  BIOCHEMISTRY: 'Biochemistry',
  MICROBIOLOGY: 'Microbiology',
  SEROLOGY: 'Serology',
  URINALYSIS: 'Urinalysis',
  IMAGING: 'Imaging',
  CARDIOLOGY: 'Cardiology',
  HISTOPATHOLOGY: 'Histopathology',
  MOLECULAR: 'Molecular',
};

export const LAB_SAMPLE_TYPES = [
  'BLOOD',
  'SERUM',
  'PLASMA',
  'URINE',
  'STOOL',
  'SPUTUM',
  'SWAB',
  'TISSUE',
  'IMAGING',
  'OTHER',
] as const;

export type LabSampleType = (typeof LAB_SAMPLE_TYPES)[number];

export const LAB_SAMPLE_TYPE_LABELS: Record<string, string> = {
  BLOOD: 'Whole blood',
  SERUM: 'Serum',
  PLASMA: 'Plasma',
  URINE: 'Urine',
  STOOL: 'Stool',
  SPUTUM: 'Sputum',
  SWAB: 'Swab',
  TISSUE: 'Tissue',
  IMAGING: 'Imaging study',
  OTHER: 'Other',
};

export const LAB_PRIORITIES = ['ROUTINE', 'URGENT', 'STAT'] as const;

export type LabPriority = (typeof LAB_PRIORITIES)[number];

export const LAB_PRIORITY_LABELS: Record<string, string> = {
  ROUTINE: 'Routine',
  URGENT: 'Urgent',
  STAT: 'STAT',
};

export const LAB_SORT_FIELDS = ['createdAt', 'testName'] as const;

export type LabSortField = (typeof LAB_SORT_FIELDS)[number];

export const LAB_OVERDUE_HOURS = 24;

export const LAB_NOTES_MAX_LENGTH = 2000;
export const LAB_TEST_NAME_MAX_LENGTH = 160;
export const LAB_RESULT_SUMMARY_MAX_LENGTH = 500;
export const LAB_RESULT_DATA_MAX_LENGTH = 8000;
export const LAB_REFERENCE_RANGE_MAX_LENGTH = 300;
export const LAB_CANCEL_REASON_MAX_LENGTH = 500;
export const LAB_PRICE_MAX = 10_000_000;

export const LAB_CATALOG_NAME_MAX_LENGTH = 160;
export const LAB_CATALOG_DESCRIPTION_MAX_LENGTH = 500;
export const LAB_CATALOG_TURNAROUND_MAX_HOURS = 720;
