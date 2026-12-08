import type { Metadata } from "next";
import { ModuleWorkspace } from "@/components/module-workspace";

export const instant = false;

export const metadata: Metadata = {
  title: "Laboratory",
  description:
    "Laboratory test orders, samples and results at MediCore Hospital.",
  robots: { index: false, follow: false },
};

export default function LaboratoryPage() {
  return <ModuleWorkspace moduleKey="lab" />;
}
