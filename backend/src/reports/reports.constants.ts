export const REPORT_KINDS = [
  'patients',
  'appointments',
  'revenue',
  'laboratory',
  'pharmacy',
  'staff',
] as const;

export type ReportKind = (typeof REPORT_KINDS)[number];

export const REPORT_META: Record<
  ReportKind,
  { title: string; description: string; permission: string; href: string }
> = {
  patients: {
    title: 'Patient report',
    description: 'Registrations, demographics and age profile.',
    permission: 'reports:clinical',
    href: '/reports/patients',
  },
  appointments: {
    title: 'Appointment report',
    description: 'Volumes, outcomes and department workload.',
    permission: 'reports:clinical',
    href: '/reports/appointments',
  },
  revenue: {
    title: 'Revenue report',
    description: 'Invoiced and collected revenue by category and method.',
    permission: 'reports:revenue',
    href: '/reports/revenue',
  },
  laboratory: {
    title: 'Laboratory report',
    description: 'Test volumes, turnaround and completion.',
    permission: 'reports:lab',
    href: '/reports/laboratory',
  },
  pharmacy: {
    title: 'Pharmacy report',
    description: 'Dispensing activity, stock value and alerts.',
    permission: 'reports:pharmacy',
    href: '/reports/pharmacy',
  },
  staff: {
    title: 'Staff report',
    description: 'Headcount by department, role and specialisation.',
    permission: 'reports:all',
    href: '/reports/staff',
  },
};

export const MAX_REPORT_DAYS = 366;

export const APPOINTMENT_STATUS_LABELS: Record<string, string> = {
  SCHEDULED: 'Scheduled',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  NO_SHOW: 'No-show',
};

export const LAB_STATUS_LABELS: Record<string, string> = {
  REQUESTED: 'Requested',
  COLLECTED: 'Sample collected',
  IN_PROGRESS: 'In progress',
  COMPLETED: 'Awaiting verification',
  VERIFIED: 'Verified & released',
  CANCELLED: 'Cancelled',
};

export const INVOICE_STATUS_LABELS: Record<string, string> = {
  UNPAID: 'Unpaid',
  PAID: 'Paid',
  CANCELLED: 'Cancelled',
};

export const INVOICE_CATEGORY_LABELS: Record<string, string> = {
  CONSULTATION: 'Consultation',
  LABORATORY: 'Laboratory',
  PHARMACY: 'Pharmacy',
  ADMISSION: 'Admission',
  OTHER: 'Other',
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CASH: 'Cash',
  CARD: 'Card',
  BANK_TRANSFER: 'Bank transfer',
  INSURANCE: 'Insurance',
};

export const MOVEMENT_TYPE_LABELS: Record<string, string> = {
  RECEIVED: 'Received',
  DISPENSED: 'Dispensed',
  ADJUSTED: 'Adjusted',
  RETURNED: 'Returned',
};

export const PRESCRIPTION_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pending',
  DISPENSED: 'Dispensed',
  CANCELLED: 'Cancelled',
};
