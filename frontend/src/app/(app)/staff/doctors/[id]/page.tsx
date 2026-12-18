import type { Metadata } from "next";
import { DoctorProfile } from "@/components/staff/doctor-profile";

export const instant = false;

export const metadata: Metadata = {
  title: "Doctor profile",
  description:
    "Doctor professional details, account access and weekly clinic schedule.",
  robots: { index: false, follow: false },
};

export default async function DoctorProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <DoctorProfile doctorId={id} />;
}
