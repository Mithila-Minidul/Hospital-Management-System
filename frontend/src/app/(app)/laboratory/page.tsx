import type { Metadata } from "next";
import { LabWorklistView } from "@/components/laboratory/lab-worklist";

export const instant = false;

export const metadata: Metadata = {
  title: "Laboratory",
  description:
    "Live laboratory worklist for test orders, samples and results at MediCore Hospital.",
  robots: { index: false, follow: false },
};

export default function LaboratoryPage() {
  return <LabWorklistView />;
}
