import type { Metadata } from "next";
import { DoctorFormPage } from "@/components/staff/doctor-form";

export const instant = false;

export const metadata: Metadata = {
  title: "Edit doctor",
  description: "Update doctor professional details and account access.",
  robots: { index: false, follow: false },
};

export default async function EditDoctorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <DoctorFormPage mode="edit" doctorId={id} />;
}
