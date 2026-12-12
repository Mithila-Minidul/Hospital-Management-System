import type { PatientSummary } from "@/lib/api";
import type { BadgeTone } from "@/components/ui/badge";

export function patientName(
  patient: Pick<PatientSummary, "firstName" | "lastName">,
): string {
  return `${patient.firstName} ${patient.lastName}`.trim();
}

export function genderLabel(gender: string): string {
  return gender === "Other" ? "Other" : gender;
}

export function statusTone(status: string): BadgeTone {
  switch (status) {
    case "COMPLETED":
    case "DISCHARGED":
      return "success";
    case "SCHEDULED":
    case "ADMITTED":
    case "IN_PROGRESS":
      return "brand";
    case "CANCELLED":
    case "TRANSFERRED":
      return "warning";
    case "NO_SHOW":
      return "danger";
    default:
      return "neutral";
  }
}

export { labPriorityTone, labStatusTone } from "@/components/laboratory/laboratory-utils";

export function humanizeValue(value: string): string {
  return value
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}
