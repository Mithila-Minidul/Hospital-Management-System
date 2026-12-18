import type { Metadata } from "next";
import { AuditLogView } from "@/components/administration/audit-log-view";

export const instant = false;

export const metadata: Metadata = {
  title: "Audit trail",
  description:
    "Review sign-ins, record changes and administrative actions at MediCore Hospital.",
  robots: { index: false, follow: false },
};

export default function AuditLogsPage() {
  return <AuditLogView />;
}
