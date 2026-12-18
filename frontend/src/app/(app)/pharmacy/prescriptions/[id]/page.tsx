import type { Metadata } from "next";
import { PharmacyPrescriptionDetailView } from "@/components/pharmacy/pharmacy-prescription-detail";

export const instant = false;

export const metadata: Metadata = {
  title: "Prescription detail",
  description:
    "View prescription details and dispense medicines at MediCore Hospital.",
  robots: { index: false, follow: false },
};

export default async function PharmacyPrescriptionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <PharmacyPrescriptionDetailView id={id} />;
}
