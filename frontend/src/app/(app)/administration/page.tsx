import type { Metadata } from "next";
import { ModuleWorkspace } from "@/components/module-workspace";

export const instant = false;

export const metadata: Metadata = {
  title: "Administration",
  description:
    "Users, roles, access requests and hospital settings at MediCore Hospital.",
  robots: { index: false, follow: false },
};

export default function AdministrationPage() {
  return <ModuleWorkspace moduleKey="administration" />;
}
