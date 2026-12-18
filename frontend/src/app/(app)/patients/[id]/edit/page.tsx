import type { Metadata } from "next";
import { PatientFormPage } from "@/components/patients/patient-form";

export const instant = false;

export const metadata: Metadata = {
  title: "Edit patient",
  description: "Update patient demographics and contact details.",
  robots: { index: false, follow: false },
};

export default async function EditPatientPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <PatientFormPage mode="edit" patientId={id} />;
}
