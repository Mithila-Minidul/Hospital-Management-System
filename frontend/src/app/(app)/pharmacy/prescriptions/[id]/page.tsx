import type { Metadata } from "next";
import { PharmacyPrescriptionDetailView } from "@/components/pharmacy/pharmacy-prescription-detail";

export const instant = false;

export const metadata: Metadata = {
  title: "Prescription detail",
  description:
    "View prescription details and dispense medicines at MediCore Hospital.",
  robots: { index: false, follow: false },
};

export default function PharmacyPrescriptionDetailPage() {
  return <PharmacyPrescriptionDetailView />;
}