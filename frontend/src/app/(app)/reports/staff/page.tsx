import type { Metadata } from "next";
import { ReportKindView } from "@/components/reports/reports-view";

export const instant = false;

export const metadata: Metadata = {
  title: "Staff report · Reports",
  description: "Headcount by department, role and specialisation.",
  robots: { index: false, follow: false },
};

export default function StaffReportPage() {
  return <ReportKindView kind="staff" />;
}
