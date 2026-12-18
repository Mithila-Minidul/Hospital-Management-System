"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { AuthUser } from "@/lib/api";
import { getUserFullName, getRoleLabel } from "@/lib/user";
import { cn } from "@/lib/cn";
import { Avatar } from "@/components/ui/avatar";
import { AppIcon } from "./app-icon";

export function UserMenu({
  user,
  signingOut,
  onSignOut,
}: {
  user: AuthUser;
  signingOut: boolean;
  onSignOut: () => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={open ? "account-menu" : undefined}
        onClick={() => setOpen((value) => !value)}
        className="flex items-center gap-2.5 rounded-full border border-transparent py-1 pl-1 pr-2 transition-colors hover:border-line hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
      >
        <Avatar
          name={getUserFullName(user)}
          src={user.avatarUrl}
          size="nav"
        />
        <span className="hidden min-w-0 text-left sm:block">
          <span className="block max-w-[168px] truncate text-[12px] font-medium text-ink">
            {getUserFullName(user)}
          </span>
          <span className="mt-0.5 block text-[9.5px] font-semibold uppercase tracking-[0.1em] text-subtle">
            {getRoleLabel(user.role)}
          </span>
        </span>
        <AppIcon
          name="chevronDown"
          className={cn(
            "hidden h-3.5 w-3.5 text-subtle transition-transform duration-150 sm:block",
            open && "rotate-180",
          )}
        />
        <span className="sr-only">Account menu</span>
      </button>

      {open ? (
        <div
          id="account-menu"
          className="menu-in absolute right-0 top-[calc(100%+8px)] z-50 w-[286px] overflow-hidden rounded-xl border border-line bg-surface shadow-overlay"
        >
          <div className="border-b border-line bg-canvas/60 px-4 py-4">
            <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-subtle">
              Signed in as
            </p>
            <p className="mt-1.5 break-all text-[12px] font-medium leading-5 text-ink">
              {user.email}
            </p>
            <span className="mt-2 inline-flex items-center rounded-full bg-brand-50 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-brand-800 ring-1 ring-inset ring-brand-200">
              {getRoleLabel(user.role)}
            </span>
          </div>

          <div className="p-1.5">
            <Link
              href="/profile"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[12.5px] font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-ink"
            >
              <AppIcon name="staff" className="h-4 w-4 text-subtle" />
              My profile
            </Link>
            <Link
              href="/account/password"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[12.5px] font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-ink"
            >
              <AppIcon name="lock" className="h-4 w-4 text-subtle" />
              Change password
            </Link>
            <button
              type="button"
              onClick={onSignOut}
              disabled={signingOut}
              className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[12.5px] font-medium text-slate-600 transition-colors hover:bg-danger-soft hover:text-danger disabled:opacity-55"
            >
              <AppIcon name="logout" className="h-4 w-4 text-subtle" />
              {signingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
