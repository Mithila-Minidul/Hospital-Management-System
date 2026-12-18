import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Change password · MediCore HMS",
  description: "Update the password for your MediCore staff account.",
};

export default function ChangePasswordLayout({
  children,
}: LayoutProps<"/account/password">) {
  return children;
}
