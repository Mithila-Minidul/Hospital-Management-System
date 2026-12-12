import type { Metadata } from "next";
import { AdmissionDetailClient } from "@/components/admissions/admission-detail-client";

export const instant = false;

export const metadata: Metadata = {
  title: "Admission",
  description:
    "Inpatient stay overview, ward observations, transfers and discharge at MediCore Hospital.",
  robots: { index: false, follow: false },
};

export default async function AdmissionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <AdmissionDetailClient admissionId={id} />;
}
