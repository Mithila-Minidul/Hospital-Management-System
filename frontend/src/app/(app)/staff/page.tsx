import type { Metadata } from "next";
import { StaffOverview } from "@/components/staff/staff-overview";

export const instant = false;

export const metadata: Metadata = {
  title: "Staff",
  description:
    "Doctors, departments and weekly clinic schedules at MediCore Hospital.",
  robots: { index: false, follow: false },
};

export default function StaffPage() {
  return <StaffOverview />;
}
