import type { Metadata } from "next";
import { MedicalRecordDirectory } from "@/components/records/medical-record-directory";

export const instant = false;

export const metadata: Metadata = {
  title: "Medical records",
  description:
    "Consultation notes, diagnoses and prescriptions across MediCore Hospital.",
  robots: { index: false, follow: false },
};

export default function MedicalRecordsPage() {
  return <MedicalRecordDirectory />;
}