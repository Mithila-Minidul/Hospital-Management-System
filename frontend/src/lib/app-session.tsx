"use client";

import { createContext, useContext } from "react";
import type { ReactNode } from "react";
import type { AuthUser } from "@/lib/api";

const AppSessionContext = createContext<AuthUser | null>(null);

export function AppSessionProvider({
  user,
  children,
}: {
  user: AuthUser;
  children: ReactNode;
}) {
  return (
    <AppSessionContext.Provider value={user}>
      {children}
    </AppSessionContext.Provider>
  );
}

export function useAppSession(): AuthUser {
  const user = useContext(AppSessionContext);

  if (!user) {
    throw new Error("useAppSession must be used inside the workspace shell.");
  }

  return user;
}
