import type { Metadata } from "next";
import { LabDetailClient } from "@/components/laboratory/lab-detail-client";

export const instant = false;

export const metadata: Metadata = {
  title: "Laboratory order",
  description:
    "Laboratory order details, sample history, results and verification at MediCore Hospital.",
  robots: { index: false, follow: false },
};

export default async function LaboratoryDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <LabDetailClient testId={id} />;
}
