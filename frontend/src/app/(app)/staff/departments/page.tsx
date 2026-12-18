import type { Metadata } from "next";
import { DepartmentDirectory } from "@/components/staff/department-directory";

export const instant = false;

export const metadata: Metadata = {
  title: "Departments",
  description:
    "Hospital clinical departments, locations and contact details at MediCore Hospital.",
  robots: { index: false, follow: false },
};

export default function DepartmentsPage() {
  return <DepartmentDirectory />;
}
