import { Suspense } from "react";
import type { Metadata } from "next";
import {
  DoctorDirectory,
  DoctorDirectoryFallback,
} from "@/components/staff/doctor-directory";

export const instant = false;

export const metadata: Metadata = {
  title: "Doctors",
  description:
    "Medical team directory, professional details and clinic blocks at MediCore Hospital.",
  robots: { index: false, follow: false },
};

export default function DoctorsPage({
  searchParams,
}: {
  searchParams: Promise<{ departmentId?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<DoctorDirectoryFallback />}>
      <DoctorDirectoryContent searchParams={searchParams} />
    </Suspense>
  );
}

async function DoctorDirectoryContent({
  searchParams,
}: {
  searchParams: Promise<{ departmentId?: string | string[] }>;
}) {
  const { departmentId } = await searchParams;
  const value = Array.isArray(departmentId) ? departmentId[0] : departmentId;

  return (
    <DoctorDirectory key={value ?? ""} initialDepartmentId={value ?? ""} />
  );
}
