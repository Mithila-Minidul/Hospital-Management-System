import type { Metadata } from "next";
import { PatientProfile } from "@/components/patients/patient-profile";

export const instant = false;

export const metadata: Metadata = {
  title: "Patient profile",
  description: "Patient demographics, history and documents.",
  robots: { index: false, follow: false },
};

export default async function PatientProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <PatientProfile patientId={id} />;
}
