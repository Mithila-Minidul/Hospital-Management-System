import type { Metadata } from "next";
import { PharmacyWorklistView } from "@/components/pharmacy/pharmacy-worklist";

export const instant = false;

export const metadata: Metadata = {
  title: "Pharmacy",
  description:
    "Live pharmacy worklist for medicine inventory, dispensing prescriptions and expiry alerts at MediCore Hospital.",
  robots: { index: false, follow: false },
};

export default function PharmacyPage() {
  return <PharmacyWorklistView />;
}