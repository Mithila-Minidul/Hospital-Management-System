import type { Metadata } from "next";
import { ModuleWorkspace } from "@/components/module-workspace";

export const instant = false;

export const metadata: Metadata = {
  title: "Staff",
  description:
    "Doctors, staff profiles, schedules, attendance and leave at MediCore Hospital.",
  robots: { index: false, follow: false },
};

export default function StaffPage() {
  return <ModuleWorkspace moduleKey="staff" />;
}
