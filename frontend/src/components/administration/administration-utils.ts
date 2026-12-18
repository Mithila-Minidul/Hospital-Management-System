import type { SectionTab } from "@/components/section-page";
import type { BadgeTone } from "@/components/ui/badge";
import type { AdminUserStatus } from "@/lib/api";
import { hasAnyPermission } from "@/lib/permissions";

const ADMIN_TAB_DEFS: {
  label: string;
  href: string;
  icon: SectionTab["icon"];
  permissions: string[];
}[] = [
  {
    label: "Users",
    href: "/administration",
    icon: "user",
    permissions: ["users:manage"],
  },
  {
    label: "Audit trail",
    href: "/administration/audit-logs",
    icon: "shield",
    permissions: ["audit:read"],
  },
];

export function adminTabs(permissions: string[]): SectionTab[] {
  return ADMIN_TAB_DEFS.filter((tab) =>
    hasAnyPermission(permissions, tab.permissions),
  ).map(({ href, label, icon }) => ({ href, label, icon }));
}

export const USER_STATUS_OPTIONS: {
  value: AdminUserStatus;
  label: string;
}[] = [
  { value: "PENDING", label: "Pending approval" },
  { value: "ACTIVE", label: "Active" },
  { value: "SUSPENDED", label: "Suspended" },
];

export const GENDER_OPTIONS = [
  { value: "", label: "Not specified" },
  { value: "MALE", label: "Male" },
  { value: "FEMALE", label: "Female" },
  { value: "OTHER", label: "Other" },
] as const;

export function userStatusTone(status: string): BadgeTone {
  switch (status) {
    case "ACTIVE":
      return "success";
    case "PENDING":
      return "warning";
    case "SUSPENDED":
      return "danger";
    default:
      return "neutral";
  }
}

export function formatAuditAction(action: string): string {
  if (!action) return "Unknown action";
  if (/^[A-Z0-9_]+$/.test(action)) {
    const words = action.toLowerCase().split("_").filter(Boolean);
    return words
      .map((word, index) =>
        (index === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word),
      )
      .join(" ");
  }
  return action.charAt(0).toUpperCase() + action.slice(1);
}

export function formatAuditEntity(entity: string): string {
  if (!entity) return "Unknown";
  if (/^[A-Z0-9_]+$/.test(entity)) {
    return entity
      .toLowerCase()
      .split("_")
      .filter(Boolean)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  }
  return entity;
}

export function auditActionTone(action: string): BadgeTone {
  if (/(DELETE|REMOVED|SUSPEND|CANCEL|REVOKE|LOCK|FAIL)/.test(action)) {
    return "danger";
  }
  if (/(PASSWORD|RESET|STATUS_CHANGED|UPDATE|REFUND)/.test(action)) {
    return "warning";
  }
  if (/(LOGIN|CREATED|APPROVED|PAID|DISPENSED|ADMITTED|DISCHARGED)/.test(action)) {
    return "success";
  }
  return "brand";
}
