import type { Metadata } from "next";
import { ModuleWorkspace } from "@/components/module-workspace";

export const instant = false;

export const metadata: Metadata = {
  title: "Reports",
  description:
    "Operational, clinical and financial reporting at MediCore Hospital.",
  robots: { index: false, follow: false },
};

export default function ReportsPage() {
  return <ModuleWorkspace moduleKey="reports" />;
}
