import type { Metadata } from "next";
import { AppointmentDirectory } from "@/components/appointments/appointment-directory";

export const instant = false;

export const metadata: Metadata = {
  title: "Appointments",
  description:
    "Appointment scheduling, check-in and daily clinic lists at MediCore Hospital.",
  robots: { index: false, follow: false },
};

export default function AppointmentsPage() {
  return <AppointmentDirectory />;
}
