import type { Metadata } from "next";
import { EmployeeDirectory } from "@/components/staff/employee-directory";

export const instant = false;

export const metadata: Metadata = {
  title: "Employees",
  description:
    "Staff registration, department assignments and designations at MediCore Hospital.",
  robots: { index: false, follow: false },
};

export default function EmployeesPage() {
  return <EmployeeDirectory />;
}
