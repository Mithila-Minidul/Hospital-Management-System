import { resolveInvoiceCategory } from './billing.constants';

describe('resolveInvoiceCategory', () => {
  it('keeps an explicit category unchanged', () => {
    expect(resolveInvoiceCategory('PHARMACY', 'Consultation charge')).toBe(
      'PHARMACY',
    );
  });

  it.each([
    ['Consultation charge', 'CONSULTATION'],
    ['Laboratory investigation', 'LABORATORY'],
    ['Pharmacy dispensing', 'PHARMACY'],
    ['Inpatient accommodation', 'ADMISSION'],
  ])('recovers %s as %s for legacy OTHER lines', (description, expected) => {
    expect(resolveInvoiceCategory('OTHER', description)).toBe(expected);
  });

  it('falls back to OTHER when the description is not recognised', () => {
    expect(resolveInvoiceCategory('OTHER', 'Miscellaneous charge')).toBe(
      'OTHER',
    );
    expect(resolveInvoiceCategory(null, null)).toBe('OTHER');
  });
});
