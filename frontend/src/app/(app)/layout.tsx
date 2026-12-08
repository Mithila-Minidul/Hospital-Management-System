import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/app-shell";

export const metadata: Metadata = {
  title: {
    default: "Overview · MediCore HMS",
    template: "%s · MediCore HMS",
  },
  description:
    "Your MediCore hospital workspace for patient care, diagnostics, pharmacy, admissions and billing.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function AppLayout({ children }: { children: ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
