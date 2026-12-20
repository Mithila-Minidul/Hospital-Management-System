export const INVOICE_CATEGORIES = [
  'CONSULTATION',
  'LABORATORY',
  'PHARMACY',
  'ADMISSION',
  'OTHER',
] as const;

export type InvoiceCategory = (typeof INVOICE_CATEGORIES)[number];

export const INVOICE_CATEGORY_LABELS: Record<string, string> = {
  CONSULTATION: 'Consultation',
  LABORATORY: 'Laboratory',
  PHARMACY: 'Pharmacy',
  ADMISSION: 'Admission',
  OTHER: 'Other',
};

// Legacy invoice lines were imported before categories existed and default to
// OTHER. Recover their service category from the description so reports and
// dashboards do not lump every charge under "Other".
export function resolveInvoiceCategory(
  category: string | null | undefined,
  description?: string | null,
): string {
  if (category && category !== 'OTHER') return category;

  const text = (description ?? '').toLowerCase();

  if (text.includes('consult')) return 'CONSULTATION';
  if (text.includes('lab') || text.includes('investigat')) return 'LABORATORY';
  if (text.includes('pharm') || text.includes('medic') || text.includes('dispens')) {
    return 'PHARMACY';
  }
  if (
    text.includes('admission') ||
    text.includes('inpatient') ||
    text.includes('accommodation')
  ) {
    return 'ADMISSION';
  }

  return category || 'OTHER';
}

export const INVOICE_STATUSES = ['UNPAID', 'PAID', 'CANCELLED'] as const;

export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export const INVOICE_STATUS_LABELS: Record<string, string> = {
  UNPAID: 'Unpaid',
  PAID: 'Paid',
  CANCELLED: 'Cancelled',
};

export const PAYMENT_METHODS = [
  'CASH',
  'CARD',
  'BANK_TRANSFER',
  'INSURANCE',
] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CASH: 'Cash',
  CARD: 'Card',
  BANK_TRANSFER: 'Bank transfer',
  INSURANCE: 'Insurance',
};

export const INVOICE_ITEM_MAX = 50;
export const INVOICE_DESCRIPTION_MAX_LENGTH = 200;
export const PAYMENT_REFERENCE_MAX_LENGTH = 100;
export const MONEY_MAX = 10000000;
