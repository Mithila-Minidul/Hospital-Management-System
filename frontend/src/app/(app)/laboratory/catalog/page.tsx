import type { Metadata } from "next";
import { LabCatalogManager } from "@/components/laboratory/lab-catalog-manager";

export const instant = false;

export const metadata: Metadata = {
  title: "Laboratory test catalogue",
  description:
    "Configure the tests, sample types and reference ranges used by the laboratory.",
  robots: { index: false, follow: false },
};

export default function LaboratoryCatalogPage() {
  return <LabCatalogManager />;
}
