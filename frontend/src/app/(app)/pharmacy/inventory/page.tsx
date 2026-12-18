import type { Metadata } from "next";
import { PharmacyInventoryView } from "@/components/pharmacy/pharmacy-inventory";

export const instant = false;

export const metadata: Metadata = {
  title: "Pharmacy inventory",
  description:
    "Browse and manage the medicine inventory. View stock levels, expiry dates and record stock movements at MediCore Hospital.",
  robots: { index: false, follow: false },
};

export default function PharmacyInventoryPage() {
  return <PharmacyInventoryView />;
}