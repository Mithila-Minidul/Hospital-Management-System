import type { Metadata } from "next";
import { ModuleWorkspace } from "@/components/module-workspace";

export const instant = false;

export const metadata: Metadata = {
  title: "Pharmacy",
  description:
    "Medicine stock, dispensing and expiry monitoring at MediCore Hospital.",
  robots: { index: false, follow: false },
};

export default function PharmacyPage() {
  return <ModuleWorkspace moduleKey="pharmacy" />;
}
