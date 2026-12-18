import type { Metadata } from "next";
import { PharmacyPrescriptionsView } from "@/components/pharmacy/pharmacy-prescriptions";

export const instant = false;

export const metadata: Metadata = {
  title: "Prescriptions",
  description:
    "Browse all prescriptions from medical records. Filter by status, search by patient or medicine at MediCore Hospital.",
  robots: { index: false, follow: false },
};

export default function PharmacyPrescriptionsPage() {
  return <PharmacyPrescriptionsView />;
}