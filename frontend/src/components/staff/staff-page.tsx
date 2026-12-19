"use client";

import type { ReactNode } from "react";
import { SectionPage, type SectionTab } from "@/components/section-page";
import { useAppSession } from "@/lib/app-session";
import { hasAnyPermission } from "@/lib/permissions";

const STAFF_TABS: (SectionTab & { permission?: string })[] = [
  { href: "/staff", label: "Overview", icon: "overview" },
  {
    href: "/staff/employees",
    label: "Employees",
    icon: "staff",
    permission: "staff:read",
  },
  {
    href: "/staff/attendance",
    label: "Attendance",
    icon: "clock",
    permission: "staff:read",
  },
  {
    href: "/staff/leaves",
    label: "Leave",
    icon: "calendar",
    permission: "staff:read",
  },
  { href: "/staff/doctors", label: "Doctors", icon: "doctor", permission: "doctors:read" },
  { href: "/staff/departments", label: "Departments", icon: "building", permission: "doctors:read" },
  { href: "/staff/schedules", label: "Schedules", icon: "calendar", permission: "doctors:read" },
];

export function StaffPage({
  title,
  description,
  actions,
  children,
  backHref,
  backLabel,
}: {
  title: string;
  description: string;
  actions?: ReactNode;
  children: ReactNode;
  backHref?: string;
  backLabel?: string;
}) {
  const user = useAppSession();
  const tabs = STAFF_TABS.filter(
    (tab) =>
      !tab.permission ||
      hasAnyPermission(user.permissions, [tab.permission]),
  ).map((tab) => ({
    href: tab.href,
    label: tab.label,
    icon: tab.icon,
  }));

  return (
    <SectionPage
      title={title}
      description={description}
      actions={actions}
      tabs={tabs}
      backHref={backHref}
      backLabel={backLabel}
    >
      {children}
    </SectionPage>
  );
}
