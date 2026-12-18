import type { Metadata } from "next";
import { ProfileClient } from "@/components/account/profile-client";

export const instant = false;

export const metadata: Metadata = {
  title: "My profile",
  description: "Manage your staff profile, display name and profile photo.",
  robots: { index: false, follow: false },
};

export default function ProfilePage() {
  return <ProfileClient />;
}