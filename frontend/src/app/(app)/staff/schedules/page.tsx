import type { Metadata } from "next";
import { ScheduleBoard } from "@/components/staff/schedule-board";

export const instant = false;

export const metadata: Metadata = {
  title: "Clinic schedules",
  description:
    "Weekly doctor clinic blocks, rooms and appointment availability at MediCore Hospital.",
  robots: { index: false, follow: false },
};

export default function SchedulesPage() {
  return <ScheduleBoard />;
}
