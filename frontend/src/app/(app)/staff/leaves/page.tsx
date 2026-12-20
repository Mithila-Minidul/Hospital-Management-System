import type { Metadata } from "next";
import { LeaveDirectory } from "@/components/staff/leave-directory";

export const instant = false;

export const metadata: Metadata = {
  title: "Leave records",
  description:
    "Staff leave requests, approvals and leave history at MediCore Hospital.",
  robots: { index: false, follow: false },
};

export default function StaffLeavesPage() {
  return <LeaveDirectory />;
}
