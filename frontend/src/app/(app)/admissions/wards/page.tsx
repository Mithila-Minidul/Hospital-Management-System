import type { Metadata } from "next";
import { WardManager } from "@/components/admissions/ward-manager";

export const instant = false;

export const metadata: Metadata = {
  title: "Wards & beds",
  description: "Configure wards, beds and nightly rates for inpatient care.",
  robots: { index: false, follow: false },
};

export default function WardManagementPage() {
  return <WardManager />;
}
