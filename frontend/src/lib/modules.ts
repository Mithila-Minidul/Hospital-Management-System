import type { IconName } from "@/components/app-icon";

export type ModuleGroupId =
  "patient-care" | "clinical" | "finance" | "organisation";

export const MODULE_GROUPS: { id: ModuleGroupId; label: string }[] = [
  { id: "patient-care", label: "Patient care" },
  { id: "clinical", label: "Clinical support" },
  { id: "finance", label: "Finance" },
  { id: "organisation", label: "Organisation" },
];

export type ModuleKey =
  | "patients"
  | "appointments"
  | "records"
  | "admissions"
  | "lab"
  | "pharmacy"
  | "billing"
  | "staff"
  | "reports"
  | "administration";

export type HospitalModule = {
  key: ModuleKey;
  name: string;
  href: string;
  description: string;
  group: ModuleGroupId;
  permissions: string[];
  icon: IconName;
  capabilities: string[];
};

export const HOSPITAL_MODULES: HospitalModule[] = [
  {
    key: "patients",
    name: "Patients",
    href: "/patients",
    description: "Registration, demographics and patient history.",
    group: "patient-care",
    permissions: ["patients:read"],
    icon: "patients",
    capabilities: [
      "Register and search patient records",
      "Maintain demographics and contacts",
      "Review visits and patient history",
    ],
  },
  {
    key: "appointments",
    name: "Appointments",
    href: "/appointments",
    description: "Scheduling, check-in and daily clinic lists.",
    group: "patient-care",
    permissions: ["appointments:read"],
    icon: "appointments",
    capabilities: [
      "Book, reschedule and cancel appointments",
      "Prepare daily clinic lists",
      "Track check-in and attendance",
    ],
  },
  {
    key: "records",
    name: "Medical records",
    href: "/medical-records",
    description: "Clinical notes, diagnoses and prescriptions.",
    group: "patient-care",
    permissions: ["records:read"],
    icon: "records",
    capabilities: [
      "Write consultation and treatment notes",
      "Record diagnoses and prescriptions",
      "Link laboratory and pharmacy activity",
    ],
  },
  {
    key: "admissions",
    name: "Admissions",
    href: "/admissions",
    description: "Beds, transfers and patient discharge.",
    group: "patient-care",
    permissions: ["admissions:read"],
    icon: "admissions",
    capabilities: [
      "Allocate wards and beds",
      "Record transfers and observations",
      "Prepare discharge and billing handoff",
    ],
  },
  {
    key: "lab",
    name: "Laboratory",
    href: "/laboratory",
    description: "Test orders, samples and results.",
    group: "clinical",
    permissions: ["lab:read"],
    icon: "lab",
    capabilities: [
      "Receive and track test orders",
      "Record samples through each stage",
      "Enter, verify and release results",
    ],
  },
  {
    key: "pharmacy",
    name: "Pharmacy",
    href: "/pharmacy",
    description: "Medicine stock, dispensing and expiry alerts.",
    group: "clinical",
    permissions: ["pharmacy:read"],
    icon: "pharmacy",
    capabilities: [
      "Maintain medicine and batch stock",
      "Dispense prescriptions",
      "Monitor low stock and expiry dates",
    ],
  },
  {
    key: "billing",
    name: "Billing",
    href: "/billing",
    description: "Invoices, payments and outstanding balances.",
    group: "finance",
    permissions: ["billing:read"],
    icon: "billing",
    capabilities: [
      "Prepare invoices from patient activity",
      "Record payments and adjustments",
      "Track outstanding balances",
    ],
  },
  {
    key: "staff",
    name: "Staff",
    href: "/staff",
    description: "Doctors, staff profiles, schedules and leave.",
    group: "organisation",
    permissions: ["staff:read", "staff:self", "doctors:read"],
    icon: "staff",
    capabilities: [
      "Maintain staff and doctor profiles",
      "Plan schedules and duty rosters",
      "Manage attendance and leave",
    ],
  },
  {
    key: "reports",
    name: "Reports",
    href: "/reports",
    description: "Operational, clinical and financial summaries.",
    group: "organisation",
    permissions: [
      "reports:all",
      "reports:clinical",
      "reports:lab",
      "reports:pharmacy",
      "reports:revenue",
    ],
    icon: "reports",
    capabilities: [
      "Review clinical and operational activity",
      "Summarise laboratory and pharmacy work",
      "Report revenue and billing performance",
    ],
  },
  {
    key: "administration",
    name: "Administration",
    href: "/administration",
    description: "Users, roles, access and hospital settings.",
    group: "organisation",
    permissions: ["users:manage", "audit:read"],
    icon: "administration",
    capabilities: [
      "Review staff access requests",
      "Assign roles and permissions",
      "Read the audit trail and settings",
    ],
  },
];

export function getModule(key: string): HospitalModule | undefined {
  return HOSPITAL_MODULES.find((module) => module.key === key);
}

export function getModuleByPath(pathname: string): HospitalModule | undefined {
  return HOSPITAL_MODULES.find(
    (module) =>
      pathname === module.href || pathname.startsWith(`${module.href}/`),
  );
}

export function getModuleGroupLabel(group: ModuleGroupId): string {
  return (
    MODULE_GROUPS.find((entry) => entry.id === group)?.label ?? "Workspace"
  );
}

export function moduleMetadata(key: ModuleKey): {
  title: string;
  description: string;
} {
  const hospitalModule = getModule(key);

  return hospitalModule
    ? {
        title: hospitalModule.name,
        description: hospitalModule.description,
      }
    : {
        title: "Workspace",
        description: "MediCore hospital management workspace.",
      };
}
