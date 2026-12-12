import type { Metadata } from "next";
import { AdmissionDirectory } from "@/components/admissions/admission-directory";

export const instant = false;

export const metadata: Metadata = {
  title: "Admissions directory",
  description: "Every inpatient stay, current and past, at MediCore Hospital.",
  robots: { index: false, follow: false },
};

export default function AdmissionDirectoryPage() {
  return <AdmissionDirectory />;
}
