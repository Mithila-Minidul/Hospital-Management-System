import type { Metadata } from "next";
import { ModuleWorkspace } from "@/components/module-workspace";

export const instant = false;

export const metadata: Metadata = {
  title: "Billing",
  description:
    "Invoices, payments and outstanding balances at MediCore Hospital.",
  robots: { index: false, follow: false },
};

export default function BillingPage() {
  return <ModuleWorkspace moduleKey="billing" />;
}
