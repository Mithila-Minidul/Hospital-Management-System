import type { Metadata } from "next";
import { PatientRegistry } from "@/components/patients/patient-registry";

export const instant = false;

export const metadata: Metadata = {
  title: "Patients",
  description:
    "Patient registration, demographics and history across MediCore Hospital.",
  robots: { index: false, follow: false },
};

export default function PatientsPage() {
  return <PatientRegistry />;
}
