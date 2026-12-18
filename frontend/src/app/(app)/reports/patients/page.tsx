import type { Metadata } from "next";
import { ReportKindView } from "@/components/reports/reports-view";

export const instant = false;

export const metadata: Metadata = {
  title: "Patient report · Reports",
  description: "Patient registrations, demographics and age profile.",
  robots: { index: false, follow: false },
};

export default function PatientReportPage() {
  return <ReportKindView kind="patients" />;
}
