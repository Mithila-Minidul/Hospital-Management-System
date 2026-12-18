import type { Metadata } from "next";
import { MedicalRecordDetailClient } from "@/components/records/medical-record-detail-client";

export const instant = false;

export const metadata: Metadata = {
  title: "Medical record",
  description: "Consultation notes, diagnosis and prescriptions for a visit.",
  robots: { index: false, follow: false },
};

export default async function MedicalRecordPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <MedicalRecordDetailClient recordId={id} />;
}