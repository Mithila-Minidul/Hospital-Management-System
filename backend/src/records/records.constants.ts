export const RECORD_STATUSES = ['DRAFT', 'FINAL'] as const;

export type RecordStatus = (typeof RECORD_STATUSES)[number];

export const RECORD_STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Draft',
  FINAL: 'Final',
};

export const RECORD_SORT_FIELDS = ['createdAt', 'followUpDate'] as const;

export type RecordSortField = (typeof RECORD_SORT_FIELDS)[number];

export const RECORD_DIAGNOSIS_MAX_LENGTH = 500;
export const RECORD_SYMPTOMS_MAX_LENGTH = 1000;
export const RECORD_TREATMENT_MAX_LENGTH = 2000;
export const RECORD_NOTES_MAX_LENGTH = 4000;

export const PRESCRIPTION_NOTES_MAX_LENGTH = 500;
export const PRESCRIPTION_DOSAGE_MAX_LENGTH = 200;
export const PRESCRIPTION_MAX_ITEMS = 20;
export const PRESCRIPTION_ITEM_QUANTITY_MAX = 1000;

export const RECORD_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
