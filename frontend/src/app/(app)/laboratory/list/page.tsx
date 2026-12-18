import type { Metadata } from "next";
import { LabDirectory } from "@/components/laboratory/lab-directory";

export const instant = false;

export const metadata: Metadata = {
  title: "Laboratory test orders",
  description: "Every laboratory test order, current and past, at MediCore Hospital.",
  robots: { index: false, follow: false },
};

export default function LaboratoryDirectoryPage() {
  return <LabDirectory />;
}
