import type { SectionTab } from "@/components/section-page";
import type { BadgeTone } from "@/components/ui/badge";
import type {
  LabCategory,
  LabPriority,
  LabSampleType,
  LabStatus,
} from "@/lib/api";

export function labStatusTone(status: string): BadgeTone {
  switch (status) {
    case "VERIFIED":
      return "success";
    case "COMPLETED":
      return "warning";
    case "IN_PROGRESS":
    case "COLLECTED":
      return "brand";
    case "CANCELLED":
      return "danger";
    default:
      return "neutral";
  }
}

export function labPriorityTone(priority: string): BadgeTone {
  switch (priority) {
    case "STAT":
      return "danger";
    case "URGENT":
      return "warning";
    default:
      return "neutral";
  }
}

export const LAB_PRIORITY_OPTIONS: {
  value: LabPriority;
  label: string;
  description: string;
}[] = [
  {
    value: "ROUTINE",
    label: "Routine",
    description: "Standard turnaround, no clinical urgency.",
  },
  {
    value: "URGENT",
    label: "Urgent",
    description: "Needed today — prioritise the next run.",
  },
  {
    value: "STAT",
    label: "STAT",
    description: "Immediate processing for critical care decisions.",
  },
];

export const LAB_CATEGORY_OPTIONS: { value: LabCategory; label: string }[] = [
  { value: "HAEMATOLOGY", label: "Haematology" },
  { value: "BIOCHEMISTRY", label: "Biochemistry" },
  { value: "MICROBIOLOGY", label: "Microbiology" },
  { value: "SEROLOGY", label: "Serology" },
  { value: "URINALYSIS", label: "Urinalysis" },
  { value: "IMAGING", label: "Imaging" },
  { value: "CARDIOLOGY", label: "Cardiology" },
  { value: "HISTOPATHOLOGY", label: "Histopathology" },
  { value: "MOLECULAR", label: "Molecular" },
];

export const LAB_SAMPLE_OPTIONS: { value: LabSampleType; label: string }[] = [
  { value: "BLOOD", label: "Whole blood" },
  { value: "SERUM", label: "Serum" },
  { value: "PLASMA", label: "Plasma" },
  { value: "URINE", label: "Urine" },
  { value: "STOOL", label: "Stool" },
  { value: "SPUTUM", label: "Sputum" },
  { value: "SWAB", label: "Swab" },
  { value: "TISSUE", label: "Tissue" },
  { value: "IMAGING", label: "Imaging study" },
  { value: "OTHER", label: "Other" },
];

export const LAB_STATUS_OPTIONS: { value: LabStatus; label: string }[] = [
  { value: "REQUESTED", label: "Requested" },
  { value: "COLLECTED", label: "Sample collected" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "COMPLETED", label: "Awaiting verification" },
  { value: "VERIFIED", label: "Verified & released" },
  { value: "CANCELLED", label: "Cancelled" },
];

export const LAB_STAGES: {
  status: LabStatus;
  label: string;
  description: string;
}[] = [
  {
    status: "REQUESTED",
    label: "Awaiting sample",
    description: "Orders received. Collect the sample to begin the workflow.",
  },
  {
    status: "COLLECTED",
    label: "Sample collected",
    description: "Samples at the bench, waiting to be processed.",
  },
  {
    status: "IN_PROGRESS",
    label: "In analysis",
    description: "Runs underway. Enter the result when the analyser completes.",
  },
  {
    status: "COMPLETED",
    label: "Awaiting verification",
    description: "Results entered. A senior reviewer must verify and release.",
  },
];

export function labTabs(canConfigure: boolean): SectionTab[] {
  const tabs: SectionTab[] = [
    { href: "/laboratory", label: "Worklist", icon: "lab" },
    { href: "/laboratory/list", label: "Test orders", icon: "records" },
  ];

  if (canConfigure) {
    tabs.push({
      href: "/laboratory/catalog",
      label: "Test catalogue",
      icon: "building",
    });
  }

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

export const LAB_OVERDUE_HOURS = 24;

export function isLabOverdue(createdAt: string): boolean {
  return Date.now() - new Date(createdAt).getTime() > LAB_OVERDUE_HOURS * 3_600_000;
}

export function patientInitials(patient: {
  firstName: string;
  lastName: string;
}): string {
  return `${patient.firstName.charAt(0)}${patient.lastName
    .charAt(0)}`.toUpperCase();
}
