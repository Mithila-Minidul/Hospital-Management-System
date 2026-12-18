import type { Metadata } from "next";
import { AdmissionBoardView } from "@/components/admissions/admission-board";

export const instant = false;

export const metadata: Metadata = {
  title: "Admissions",
  description:
    "Live ward occupancy, bed allocation, transfers and discharge at MediCore Hospital.",
  robots: { index: false, follow: false },
};

export default function AdmissionsPage() {
  return <AdmissionBoardView />;
}
