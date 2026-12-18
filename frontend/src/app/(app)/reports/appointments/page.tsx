import type { Metadata } from "next";
import { ReportKindView } from "@/components/reports/reports-view";

export const instant = false;

export const metadata: Metadata = {
  title: "Appointment report · Reports",
  description: "Appointment volumes, outcomes and department workload.",
  robots: { index: false, follow: false },
};

export default function AppointmentReportPage() {
  return <ReportKindView kind="appointments" />;
}
