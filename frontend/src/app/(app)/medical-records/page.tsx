import type { Metadata } from "next";
import { ModuleWorkspace } from "@/components/module-workspace";

export const instant = false;

export const metadata: Metadata = {
  title: "Medical records",
  description:
    "Clinical notes, diagnoses and prescriptions across MediCore Hospital.",
  robots: { index: false, follow: false },
};

export default function MedicalRecordsPage() {
  return <ModuleWorkspace moduleKey="records" />;
}
