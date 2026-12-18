import type { Metadata } from "next";
import { AppointmentDetailClient } from "@/components/appointments/appointment-detail-client";

export const instant = false;

export const metadata: Metadata = {
  title: "Appointment",
  description:
    "Appointment details, patient and doctor information, and visit actions.",
  robots: { index: false, follow: false },
};

export default async function AppointmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <AppointmentDetailClient appointmentId={id} />;
}
