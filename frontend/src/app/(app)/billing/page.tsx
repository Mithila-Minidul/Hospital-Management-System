import type { Metadata } from "next";
import { BillingDirectoryView } from "@/components/billing/billing-directory";

export const instant = false;

export const metadata: Metadata = {
  title: "Billing",
  description:
    "Invoices, payments and outstanding balances at MediCore Hospital.",
  robots: { index: false, follow: false },
};

export default function BillingPage() {
  return <BillingDirectoryView />;
}
