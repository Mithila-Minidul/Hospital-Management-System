import type { Metadata } from "next";
import { BillingDetailView } from "@/components/billing/billing-detail-client";

export const instant = false;

export const metadata: Metadata = {
  title: "Invoice detail",
  description:
    "View invoice charge lines, payments and balance due at MediCore Hospital.",
  robots: { index: false, follow: false },
};

export default async function BillingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <BillingDetailView id={id} />;
}
