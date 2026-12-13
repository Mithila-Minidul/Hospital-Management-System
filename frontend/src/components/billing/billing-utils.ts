import type { BadgeTone } from "@/components/ui/badge";
import type {
  InvoiceCategory,
  InvoiceStatus,
  PaymentMethod,
} from "@/lib/api";

export function invoiceStatusTone(status: string): BadgeTone {
  switch (status) {
    case "PAID":
      return "success";
    case "UNPAID":
      return "warning";
    case "CANCELLED":
      return "danger";
    default:
      return "brand";
  }
}

export const INVOICE_STATUS_OPTIONS: {
  value: InvoiceStatus;
  label: string;
}[] = [
  { value: "UNPAID", label: "Unpaid" },
  { value: "PAID", label: "Paid" },
  { value: "CANCELLED", label: "Cancelled" },
];

export const INVOICE_CATEGORY_OPTIONS: {
  value: InvoiceCategory;
  label: string;
}[] = [
  { value: "CONSULTATION", label: "Consultation" },
  { value: "LABORATORY", label: "Laboratory" },
  { value: "PHARMACY", label: "Pharmacy" },
  { value: "ADMISSION", label: "Admission" },
  { value: "OTHER", label: "Other" },
];

export const PAYMENT_METHOD_OPTIONS: {
  value: PaymentMethod;
  label: string;
}[] = [
  { value: "CASH", label: "Cash" },
  { value: "CARD", label: "Card" },
  { value: "BANK_TRANSFER", label: "Bank transfer" },
  { value: "INSURANCE", label: "Insurance" },
];
