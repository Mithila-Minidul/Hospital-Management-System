"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AppIcon } from "@/components/app-icon";
import { cn } from "@/lib/cn";

const STAFF_TABS = [
  { href: "/staff", label: "Overview", icon: "overview" },
  { href: "/staff/doctors", label: "Doctors", icon: "doctor" },
  { href: "/staff/departments", label: "Departments", icon: "building" },
  { href: "/staff/schedules", label: "Schedules", icon: "calendar" },
] as const;

export function StaffPage({
  title,
  description,
  actions,
  children,
  backHref = "/dashboard",
  backLabel = "Overview",
}: {
  title: string;
  description: string;
  actions?: ReactNode;
  children: ReactNode;
  backHref?: string;
  backLabel?: string;
}) {
  return (
    <div className="enter relative mx-auto w-full max-w-[1400px]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-10 h-72 bg-[radial-gradient(60%_100%_at_50%_0%,rgba(43,127,186,0.07),transparent_70%)]"
      />

      <div className="relative">
        <Link
          href={backHref}
          className="group inline-flex items-center gap-1.5 text-[11px] font-medium text-muted transition-colors hover:text-ink"
        >
          <AppIcon
            name="arrowLeft"
            className="h-3.5 w-3.5 transition-transform duration-150 group-hover:-translate-x-0.5"
          />
          {backLabel}
        </Link>

        <header className="mt-4 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-2.5 py-1 text-[11.5px] font-medium text-brand-800 ring-1 ring-inset ring-brand-100">
              <AppIcon name="staff" className="h-3.5 w-3.5" />
              Organisation
            </span>
            <h1 className="mt-3.5 text-[30px] font-semibold leading-tight tracking-[-0.04em] text-ink sm:text-[34px]">
              {title}
            </h1>
            <p className="mt-2 max-w-[640px] text-[13.5px] leading-6 text-muted">
              {description}
            </p>
          </div>

          {actions ? (
            <div className="flex flex-wrap items-center gap-2.5">{actions}</div>
          ) : null}
        </header>

        <StaffTabs />

        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}

function StaffTabs() {
  const pathname = usePathname();

  return (
    <div className="mt-7 border-b border-line">
      <div
        role="navigation"
        aria-label="Staff sections"
        className="scroll-slim -mb-px flex gap-0.5 overflow-x-auto sm:gap-1"
      >
        {STAFF_TABS.map((tab) => {
          const active =
            tab.href === "/staff"
              ? pathname === "/staff"
              : pathname === tab.href || pathname.startsWith(`${tab.href}/`);

          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex shrink-0 items-center gap-1.5 border-b-2 px-2.5 py-2.5 text-[12.5px] font-medium transition-colors sm:gap-2 sm:px-3.5",
                active
                  ? "border-brand-700 text-ink"
                  : "border-transparent text-muted hover:border-line-strong hover:text-ink",
              )}
            >
              <AppIcon
                name={tab.icon}
                className={cn(
                  "h-4 w-4",
                  active ? "text-brand-700" : "text-subtle",
                )}
              />
              {tab.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
