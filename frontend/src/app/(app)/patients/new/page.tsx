import type { Metadata } from "next";
import { PatientFormPage } from "@/components/patients/patient-form";

export const instant = false;

export const metadata: Metadata = {
  title: "Register patient",
  description: "Create a new patient record for MediCore Hospital.",
  robots: { index: false, follow: false },
};

export default function NewPatientPage() {
  return <PatientFormPage mode="create" />;
}
