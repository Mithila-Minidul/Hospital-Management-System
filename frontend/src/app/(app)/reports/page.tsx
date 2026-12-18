import type { Metadata } from "next";
import { ReportsOverviewView } from "@/components/reports/reports-view";

export const instant = false;

export const metadata: Metadata = {
  title: "Reports",
  description:
    "Operational, clinical and financial reporting at MediCore Hospital.",
  robots: { index: false, follow: false },
};

export default function ReportsPage() {
  return <ReportsOverviewView />;
}
