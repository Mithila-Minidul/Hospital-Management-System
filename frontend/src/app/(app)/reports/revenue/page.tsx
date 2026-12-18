import type { Metadata } from "next";
import { ReportKindView } from "@/components/reports/reports-view";

export const instant = false;

export const metadata: Metadata = {
  title: "Revenue report · Reports",
  description: "Invoiced and collected revenue by category and method.",
  robots: { index: false, follow: false },
};

export default function RevenueReportPage() {
  return <ReportKindView kind="revenue" />;
}
