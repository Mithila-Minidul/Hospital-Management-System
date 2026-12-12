import type { SectionTab } from "@/components/section-page";
import type { BadgeTone } from "@/components/ui/badge";
import type {
  Admission,
  AdmissionBedStatus,
  WardSummary,
  WardType,
} from "@/lib/api";

export function admissionStatusTone(status: string): BadgeTone {
  switch (status) {
    case "DISCHARGED":
      return "success";
    case "ADMITTED":
      return "brand";
    default:
      return "neutral";
  }
}

export function bedStatusTone(status: AdmissionBedStatus): BadgeTone {
  switch (status) {
    case "OCCUPIED":
      return "brand";
    case "AVAILABLE":
      return "success";
    default:
      return "neutral";
  }
}

export const WARD_TYPE_OPTIONS: {
  value: WardType;
  label: string;
  description: string;
}[] = [
  {
    value: "GENERAL",
    label: "General ward",
    description: "Adult inpatient care and observation.",
  },
  {
    value: "ICU",
    label: "Intensive care",
    description: "Critical care with continuous monitoring.",
  },
  {
    value: "SURGICAL",
    label: "Surgical ward",
    description: "Post-operative and surgical recovery.",
  },
  {
    value: "MATERNITY",
    label: "Maternity",
    description: "Antenatal, delivery and postnatal care.",
  },
  {
    value: "PAEDIATRIC",
    label: "Paediatric",
    description: "Inpatient care for children and adolescents.",
  },
  {
    value: "ISOLATION",
    label: "Isolation",
    description: "Infection control and single-room care.",
  },
];

export function wardTypeLabel(type: WardType): string {
  return WARD_TYPE_OPTIONS.find((option) => option.value === type)?.label ?? type;
}

export function admissionTabs(canConfigure: boolean): SectionTab[] {
  const tabs: SectionTab[] = [
    { href: "/admissions", label: "Occupancy board", icon: "admissions" },
    { href: "/admissions/list", label: "Admissions", icon: "patients" },
  ];

  if (canConfigure) {
    tabs.push({ href: "/admissions/wards", label: "Wards & beds", icon: "building" });
  }

  return tabs;
}

export function availableBeds(ward: WardSummary) {
  return ward.beds.filter((bed) => bed.status === "AVAILABLE");
}

export function occupancyPercent(ward: WardSummary): number {
  if (ward.bedCount <= 0) return 0;
  return Math.min(100, Math.round((ward.occupiedBeds / ward.bedCount) * 100));
}

export function expectedDischargeLabel(admission: Admission): string {
  if (admission.dischargeDate) return "Discharged";
  if (!admission.expectedDischargeDate) return "Not set";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(admission.expectedDischargeDate));
}

export function toDateTimeLocalValue(date: Date = new Date()): string {
  const value = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return value.toISOString().slice(0, 16);
}

export function toDateInputValue(iso: string | null): string {
  return iso ? iso.slice(0, 10) : "";
}

export function patientInitials(patient: {
  firstName: string;
  lastName: string;
}): string {
  return `${patient.firstName.charAt(0)}${patient.lastName.charAt(0)}`.toUpperCase();
}
