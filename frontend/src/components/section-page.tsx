"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AppIcon, type IconName } from "@/components/app-icon";
import { cn } from "@/lib/cn";

export type SectionTab = {
  href: string;
  label: string;
  icon: IconName;
};

export function SectionPage({
  title,
  description,
  actions,
  tabs,
  children,
  backHref,
  backLabel = "Back",
  printHeader,
}: {
  title: string;
  description: string;
  actions?: ReactNode;
  tabs?: SectionTab[];
  children: ReactNode;
  backHref?: string;
  backLabel?: string;
  /** Print-only letterhead/title block that replaces the on-screen header in print. */
  printHeader?: ReactNode;
}) {
  const hasTabs = Boolean(tabs && tabs.length > 0);

  return (
    <div
      className={cn(
        "enter relative mx-auto w-full max-w-[1400px]",
        Boolean(printHeader) && "print-document",
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-10 h-72 bg-[radial-gradient(60%_100%_at_50%_0%,rgba(43,127,186,0.07),transparent_70%)] print:hidden"
      />

      <div className="relative">
        {backHref ? (
          <Link
            href={backHref}
            className="group inline-flex items-center gap-1.5 text-[11px] font-medium text-muted transition-colors hover:text-ink print:hidden"
          >
            <AppIcon
              name="arrowLeft"
              className="h-3.5 w-3.5 transition-transform duration-150 group-hover:-translate-x-0.5"
            />
            {backLabel}
          </Link>
        ) : null}

        <header
          className={cn(
            "flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between",
            backHref && "mt-4",
            Boolean(printHeader) && "print:hidden",
          )}
        >
          <div className="min-w-0">
            <h1 className="text-[30px] font-semibold leading-tight tracking-[-0.04em] text-ink sm:text-[34px]">
              {title}
            </h1>
            <p className="mt-2 max-w-[640px] text-[13.5px] leading-6 text-muted">
              {description}
            </p>
          </div>

          {actions ? (
            <div className="flex flex-wrap items-center gap-2.5 print:hidden">
              {actions}
            </div>
          ) : null}
        </header>

        {hasTabs ? <SectionTabs tabs={tabs as SectionTab[]} /> : null}

        {printHeader ? (
          <div className="hidden print:block">{printHeader}</div>
        ) : null}

        <div
          className={cn(
            hasTabs ? "mt-6" : "mt-7",
            Boolean(printHeader) && "print:mt-0",
          )}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

function SectionTabs({ tabs }: { tabs: SectionTab[] }) {
  const pathname = usePathname();
  const baseHref = tabs[0]?.href;

  return (
    <div className="mt-7 border-b border-line print:hidden">
      <div
        role="navigation"
        aria-label="Sections"
        className="scroll-slim -mb-px flex gap-0.5 overflow-x-auto sm:gap-1"
      >
        {tabs.map((tab) => {
          const active =
            pathname === tab.href ||
            (tab.href !== baseHref && pathname.startsWith(`${tab.href}/`));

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
