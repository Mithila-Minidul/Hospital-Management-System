import type { Metadata } from "next";
import { DoctorFormPage } from "@/components/staff/doctor-form";

export const instant = false;

export const metadata: Metadata = {
  title: "Add doctor",
  description:
    "Create a doctor account and staff profile at MediCore Hospital.",
  robots: { index: false, follow: false },
};

export default function NewDoctorPage() {
  return <DoctorFormPage mode="create" />;
}
