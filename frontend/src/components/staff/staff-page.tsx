import type { ReactNode } from "react";
import { SectionPage, type SectionTab } from "@/components/section-page";

const STAFF_TABS: SectionTab[] = [
  { href: "/staff", label: "Overview", icon: "overview" },
  { href: "/staff/doctors", label: "Doctors", icon: "doctor" },
  { href: "/staff/departments", label: "Departments", icon: "building" },
  { href: "/staff/schedules", label: "Schedules", icon: "calendar" },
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
  return (
    <SectionPage
      title={title}
      description={description}
      actions={actions}
      tabs={STAFF_TABS}
      backHref={backHref}
      backLabel={backLabel}
    >
      {children}
    </SectionPage>
  );
}