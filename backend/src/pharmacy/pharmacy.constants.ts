export const MEDICINE_CATEGORIES = [
  'ANALGESIC',
  'ANTIBIOTIC',
  'ANTIDIABETIC',
  'CARDIOVASCULAR',
  'RESPIRATORY',
  'GASTROINTESTINAL',
  'ANTIHISTAMINE',
  'HORMONE',
  'DIURETIC',
  'NSAID',
  'VITAMIN',
  'DERMATOLOGY',
  'OTHER',
] as const;

export type MedicineCategory = (typeof MEDICINE_CATEGORIES)[number];

export const MEDICINE_CATEGORY_LABELS: Record<string, string> = {
  ANALGESIC: 'Analgesic',
  ANTIBIOTIC: 'Antibiotic',
  ANTIDIABETIC: 'Antidiabetic',
  CARDIOVASCULAR: 'Cardiovascular',
  RESPIRATORY: 'Respiratory',
  GASTROINTESTINAL: 'Gastrointestinal',
  ANTIHISTAMINE: 'Antihistamine',
  HORMONE: 'Hormone',
  DIURETIC: 'Diuretic',
  NSAID: 'NSAID',
  VITAMIN: 'Vitamin',
  DERMATOLOGY: 'Dermatology',
  OTHER: 'Other',
};

export const MEDICINE_FORMS = [
  'TABLET',
  'CAPSULE',
  'SYRUP',
  'SUSPENSION',
  'INJECTION',
  'INHALER',
  'CREAM',
  'OINTMENT',
  'DROPS',
  'SUPPOSITORY',
  'OTHER',
] as const;

export type MedicineForm = (typeof MEDICINE_FORMS)[number];

export const MEDICINE_FORM_LABELS: Record<string, string> = {
  TABLET: 'Tablet',
  CAPSULE: 'Capsule',
  SYRUP: 'Syrup',
  SUSPENSION: 'Suspension',
  INJECTION: 'Injection',
  INHALER: 'Inhaler',
  CREAM: 'Cream',
  OINTMENT: 'Ointment',
  DROPS: 'Drops',
  SUPPOSITORY: 'Suppository',
  OTHER: 'Other',
};

export const MEDICINE_UNITS = [
  'tablet',
  'capsule',
  'bottle',
  'vial',
  'ampoule',
  'inhaler',
  'tube',
  'sachet',
] as const;

export type MedicineUnit = (typeof MEDICINE_UNITS)[number];

export const PRESCRIPTION_STATUSES = [
  'PENDING',
  'DISPENSED',
  'CANCELLED',
] as const;

export type PrescriptionStatus = (typeof PRESCRIPTION_STATUSES)[number];

export const PRESCRIPTION_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Awaiting dispensing',
  DISPENSED: 'Dispensed',
  CANCELLED: 'Cancelled',
};

export const STOCK_MOVEMENT_TYPES = [
  'RECEIVED',
  'DISPENSED',
  'ADJUSTED',
  'RETURNED',
] as const;

export type StockMovementType = (typeof STOCK_MOVEMENT_TYPES)[number];

export const STOCK_MOVEMENT_LABELS: Record<string, string> = {
  RECEIVED: 'Stock received',
  DISPENSED: 'Dispensed',
  ADJUSTED: 'Adjusted',
  RETURNED: 'Returned',
};

export const STOCK_STATUSES = [
  'IN_STOCK',
  'LOW',
  'CRITICAL',
  'OUT_OF_STOCK',
  'EXPIRING',
  'EXPIRED',
  'INACTIVE',
] as const;

export type StockStatus = (typeof STOCK_STATUSES)[number];

export const STOCK_STATUS_LABELS: Record<string, string> = {
  IN_STOCK: 'In stock',
  LOW: 'Low stock',
  CRITICAL: 'Critical stock',
  OUT_OF_STOCK: 'Out of stock',
  EXPIRING: 'Expiring soon',
  EXPIRED: 'Expired',
  INACTIVE: 'Inactive',
};

export const STOCK_FILTERS = [
  'IN_STOCK',
  'LOW',
  'CRITICAL',
  'OUT_OF_STOCK',
  'EXPIRING',
  'EXPIRED',
] as const;

export type StockFilter = (typeof STOCK_FILTERS)[number];

export const LOW_STOCK_THRESHOLD = 20;
export const CRITICAL_STOCK_THRESHOLD = 10;
export const EXPIRY_WINDOW_DAYS = 90;

export const MEDICINE_SORT_FIELDS = [
  'name',
  'stockQuantity',
  'expiryDate',
  'price',
  'updatedAt',
] as const;

export type MedicineSortField = (typeof MEDICINE_SORT_FIELDS)[number];

export const PRESCRIPTION_SORT_FIELDS = ['createdAt', 'dispensedAt'] as const;

export type PrescriptionSortField =
  (typeof PRESCRIPTION_SORT_FIELDS)[number];

export const MEDICINE_NAME_MAX_LENGTH = 160;
export const MEDICINE_STRENGTH_MAX_LENGTH = 60;
export const MEDICINE_BATCH_MAX_LENGTH = 60;
export const MEDICINE_SUPPLIER_MAX_LENGTH = 160;
export const MEDICINE_LOCATION_MAX_LENGTH = 120;
export const MEDICINE_DESCRIPTION_MAX_LENGTH = 500;
export const MEDICINE_PRICE_MAX = 10_000_000;
export const MEDICINE_STOCK_MAX = 1_000_000;

export const PRESCRIPTION_NOTES_MAX_LENGTH = 2000;
export const PRESCRIPTION_CANCEL_REASON_MAX_LENGTH = 500;
export const STOCK_REASON_MAX_LENGTH = 300;

export function stockStatusFor(
  medicine: {
    stockQuantity: number;
    expiryDate: Date;
    isActive?: boolean;
  },
  now: Date = new Date(),
): StockStatus {
  if (medicine.isActive === false) return 'INACTIVE';

  if (medicine.expiryDate.getTime() < now.getTime()) return 'EXPIRED';

  if (medicine.stockQuantity <= 0) return 'OUT_OF_STOCK';

  if (medicine.stockQuantity <= CRITICAL_STOCK_THRESHOLD) return 'CRITICAL';

  if (medicine.stockQuantity <= LOW_STOCK_THRESHOLD) return 'LOW';

  const expiryLimit = new Date(now);
  expiryLimit.setDate(expiryLimit.getDate() + EXPIRY_WINDOW_DAYS);

  if (medicine.expiryDate.getTime() <= expiryLimit.getTime()) return 'EXPIRING';

  return 'IN_STOCK';
}
