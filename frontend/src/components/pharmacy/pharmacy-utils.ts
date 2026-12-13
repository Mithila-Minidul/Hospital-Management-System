import type { SectionTab } from "@/components/section-page";
import type { BadgeTone } from "@/components/ui/badge";
import type {
  MedicineCategory,
  MedicineForm,
  MedicineStockStatus,
  MedicineUnit,
  PrescriptionStatus,
  StockMovementType,
} from "@/lib/api";

export function stockStatusTone(status: string): BadgeTone {
  switch (status) {
    case "EXPIRED":
    case "OUT_OF_STOCK":
      return "danger";
    case "CRITICAL":
      return "warning";
    case "EXPIRING":
    case "LOW":
      return "warning";
    case "INACTIVE":
      return "neutral";
    default:
      return "success";
  }
}

export function stockMovementTone(type: string): BadgeTone {
  switch (type) {
    case "DISPENSED":
      return "warning";
    case "RECEIVED":
      return "success";
    case "ADJUSTED":
      return "brand";
    case "RETURNED":
      return "neutral";
    default:
      return "neutral";
  }
}

export function prescriptionStatusTone(status: string): BadgeTone {
  switch (status) {
    case "DISPENSED":
      return "success";
    case "PENDING":
      return "brand";
    case "CANCELLED":
      return "danger";
    default:
      return "neutral";
  }
}

export const MEDICINE_CATEGORY_OPTIONS: {
  value: MedicineCategory;
  label: string;
}[] = [
  { value: "ANALGESIC", label: "Analgesic" },
  { value: "ANTIBIOTIC", label: "Antibiotic" },
  { value: "ANTIDIABETIC", label: "Antidiabetic" },
  { value: "CARDIOVASCULAR", label: "Cardiovascular" },
  { value: "RESPIRATORY", label: "Respiratory" },
  { value: "GASTROINTESTINAL", label: "Gastrointestinal" },
  { value: "ANTIHISTAMINE", label: "Antihistamine" },
  { value: "HORMONE", label: "Hormone" },
  { value: "DIURETIC", label: "Diuretic" },
  { value: "NSAID", label: "NSAID" },
  { value: "VITAMIN", label: "Vitamin" },
  { value: "DERMATOLOGY", label: "Dermatology" },
  { value: "OTHER", label: "Other" },
];

export const MEDICINE_FORM_OPTIONS: { value: MedicineForm; label: string }[] = [
  { value: "TABLET", label: "Tablet" },
  { value: "CAPSULE", label: "Capsule" },
  { value: "SYRUP", label: "Syrup" },
  { value: "SUSPENSION", label: "Suspension" },
  { value: "INJECTION", label: "Injection" },
  { value: "INHALER", label: "Inhaler" },
  { value: "CREAM", label: "Cream" },
  { value: "OINTMENT", label: "Ointment" },
  { value: "DROPS", label: "Drops" },
  { value: "SUPPOSITORY", label: "Suppository" },
  { value: "OTHER", label: "Other" },
];

export const MEDICINE_UNIT_OPTIONS: { value: MedicineUnit; label: string }[] = [
  { value: "tablet", label: "Tablet" },
  { value: "capsule", label: "Capsule" },
  { value: "bottle", label: "Bottle" },
  { value: "vial", label: "Vial" },
  { value: "ampoule", label: "Ampoule" },
  { value: "inhaler", label: "Inhaler" },
  { value: "tube", label: "Tube" },
  { value: "sachet", label: "Sachet" },
];

export const PRESCRIPTION_STATUS_OPTIONS: {
  value: PrescriptionStatus;
  label: string;
}[] = [
  { value: "PENDING", label: "Awaiting dispensing" },
  { value: "DISPENSED", label: "Dispensed" },
  { value: "CANCELLED", label: "Cancelled" },
];

export const STOCK_MOVEMENT_OPTIONS: {
  value: StockMovementType;
  label: string;
}[] = [
  { value: "RECEIVED", label: "Stock received" },
  { value: "DISPENSED", label: "Dispensed" },
  { value: "ADJUSTED", label: "Adjusted" },
  { value: "RETURNED", label: "Returned" },
];

export const MEDICINE_STOCK_STATUS_OPTIONS: {
  value: MedicineStockStatus;
  label: string;
}[] = [
  { value: "IN_STOCK", label: "In stock" },
  { value: "LOW", label: "Low stock" },
  { value: "CRITICAL", label: "Critical stock" },
  { value: "OUT_OF_STOCK", label: "Out of stock" },
  { value: "EXPIRING", label: "Expiring soon" },
  { value: "EXPIRED", label: "Expired" },
  { value: "INACTIVE", label: "Inactive" },
];

export const DISPENSE_STAGES: {
  status: PrescriptionStatus;
  label: string;
  description: string;
}[] = [
  {
    status: "PENDING",
    label: "Awaiting dispensing",
    description: "Prescriptions waiting to be reviewed and dispensed.",
  },
  {
    status: "DISPENSED",
    label: "Dispensed today",
    description: "Prescriptions dispensed to patients today.",
  },
];

export function pharmacyTabs(
  canManage: boolean,
  canDispense: boolean,
): SectionTab[] {
  const tabs: SectionTab[] = [
    { href: "/pharmacy", label: "Worklist", icon: "pharmacy" },
    { href: "/pharmacy/inventory", label: "Inventory", icon: "inventory" },
    { href: "/pharmacy/prescriptions", label: "Prescriptions", icon: "records" },
  ];

  return tabs;
}

export function formatElapsed(iso: string): string {
  const created = new Date(iso).getTime();

  if (Number.isNaN(created)) return "—";

  const minutes = Math.max(0, Math.floor((Date.now() - created) / 60_000));

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    const rest = minutes % 60;
    return rest > 0 ? `${hours} h ${rest} m ago` : `${hours} h ago`;
  }

  const days = Math.floor(hours / 24);
  const restHours = hours % 24;
  return restHours > 0 ? `${days} d ${restHours} h ago` : `${days} d ago`;
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function expiryStatus(expiryDate: string): {
  status: "expired" | "expiring" | "valid";
  days: number;
} {
  const now = new Date();
  const expiry = new Date(expiryDate);
  const diffMs = expiry.getTime() - now.getTime();
  const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (diffMs < 0) return { status: "expired", days: Math.abs(days) };
  if (days <= 90) return { status: "expiring", days };
  return { status: "valid", days };
}