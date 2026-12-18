import type { Metadata } from "next";
import { UsersView } from "@/components/administration/users-view";

export const instant = false;

export const metadata: Metadata = {
  title: "Administration",
  description:
    "Manage staff accounts, roles and access at MediCore Hospital.",
  robots: { index: false, follow: false },
};

export default function AdministrationPage() {
  return <UsersView />;
}
