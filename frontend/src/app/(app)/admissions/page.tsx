import type { Metadata } from "next";
import { ModuleWorkspace } from "@/components/module-workspace";

export const instant = false;

export const metadata: Metadata = {
  title: "Admissions",
  description:
    "Wards, beds, transfers and patient discharge at MediCore Hospital.",
  robots: { index: false, follow: false },
};

export default function AdmissionsPage() {
  return <ModuleWorkspace moduleKey="admissions" />;
}
