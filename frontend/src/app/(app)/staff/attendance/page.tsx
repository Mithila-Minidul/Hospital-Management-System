import type { Metadata } from "next";
import { AttendanceDirectory } from "@/components/staff/attendance-directory";

export const instant = false;

export const metadata: Metadata = {
  title: "Attendance",
  description:
    "Daily staff attendance, clock-in and clock-out records at MediCore Hospital.",
  robots: { index: false, follow: false },
};

export default function StaffAttendancePage() {
  return <AttendanceDirectory />;
}
