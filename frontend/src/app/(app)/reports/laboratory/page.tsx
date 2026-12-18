import type { Metadata } from "next";
import { ReportKindView } from "@/components/reports/reports-view";

export const instant = false;

export const metadata: Metadata = {
  title: "Laboratory report · Reports",
  description: "Test volumes, turnaround and completion.",
  robots: { index: false, follow: false },
};

export default function LaboratoryReportPage() {
  return <ReportKindView kind="laboratory" />;
}
