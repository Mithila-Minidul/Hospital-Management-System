import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Request staff access · MediCore HMS",
  description:
    "Request access to the MediCore hospital management system. Hospital administration reviews every request.",
};

export default function RegisterLayout({
  children,
}: LayoutProps<"/register">) {
  return children;
}
