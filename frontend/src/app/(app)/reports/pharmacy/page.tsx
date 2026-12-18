import type { Metadata } from "next";
import { ReportKindView } from "@/components/reports/reports-view";

export const instant = false;

export const metadata: Metadata = {
  title: "Pharmacy report · Reports",
  description: "Dispensing activity, stock value and alerts.",
  robots: { index: false, follow: false },
};

export default function PharmacyReportPage() {
  return <ReportKindView kind="pharmacy" />;
}
