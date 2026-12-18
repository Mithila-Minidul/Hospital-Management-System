import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign in · MediCore HMS",
  description: "Sign in to the MediCore hospital management system.",
};

export default function LoginLayout({ children }: LayoutProps<"/login">) {
  return children;
}
