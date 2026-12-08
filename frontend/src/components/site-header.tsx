"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Logo } from "@/components/brand/logo";
import { cn } from "@/lib/cn";

const links = [
  { href: "#overview", label: "Overview" },
  { href: "#journey", label: "Patient journey" },
  { href: "#departments", label: "Departments" },
  { href: "#access", label: "Staff access" },
  { href: "#contact", label: "Contact" },
];

export function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <header className="sticky top-0 z-50 sm:-top-9">
      <div className="hidden h-9 bg-navy text-white sm:block">
        <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between px-6 text-[11px] lg:px-8">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-2">
              <span
                className="live-dot h-1.5 w-1.5 rounded-full bg-red-400"
                aria-hidden="true"
              />
              <span className="text-white/65">Emergency</span>
              <a
                href="tel:+94119990000"
                className="font-semibold tracking-[0.01em] text-white transition-colors hover:text-brand-200"
              >
                +94 11 999 0000
              </a>
            </span>
            <span className="h-3 w-px bg-white/20" aria-hidden="true" />
            <span className="text-white/55">Open 24 hours, 7 days a week</span>
          </div>

          <div className="flex items-center gap-5 text-white/60">
            <span>Visiting hours · 10:00–20:00</span>
            <span className="h-3 w-px bg-white/20" aria-hidden="true" />
            <a
              href="mailto:support@medicore.test"
              className="transition-colors hover:text-white"
            >
              Staff support
            </a>
          </div>
        </div>
      </div>

      <div
        className={cn(
          "border-b bg-surface/95 backdrop-blur transition-shadow duration-200",
          scrolled ? "border-line shadow-header" : "border-line/80",
        )}
      >
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-8 px-6 lg:px-8">
          <Logo />

          <nav aria-label="Primary" className="hidden h-16 items-stretch gap-7 lg:flex">
            {links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="group relative flex items-center text-[13px] font-medium text-muted transition-colors hover:text-ink"
              >
                {link.label}
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-0.5 origin-left scale-x-0 bg-brand-700 transition-transform duration-200 group-hover:scale-x-100"
                />
              </a>
            ))}
          </nav>

          <div className="hidden items-center gap-2.5 lg:flex">
            <Link
              href="/login"
              className="inline-flex h-9 items-center rounded-md px-3 text-[13px] font-semibold text-ink transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
            >
              Staff sign in
            </Link>
            <Link
              href="/register"
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-brand-700 px-4 text-[13px] font-semibold text-white transition-colors hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
            >
              Request access
              <svg
                width="14"
                height="14"
                viewBox="0 0 20 20"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M4 10h12M11 5l5 5-5 5"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls="mobile-navigation"
            aria-label={open ? "Close menu" : "Open menu"}
            className="-mr-2 inline-flex h-10 w-10 items-center justify-center rounded-md text-ink transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 lg:hidden"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 20 20"
              fill="none"
              aria-hidden="true"
            >
              {open ? (
                <path
                  d="m5 5 10 10M15 5 5 15"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              ) : (
                <path
                  d="M3 6h14M3 10h14M3 14h14"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              )}
            </svg>
          </button>
        </div>
      </div>

      {open ? (
        <div
          id="mobile-navigation"
          className="absolute inset-x-0 top-full border-b border-line bg-surface shadow-overlay lg:hidden"
        >
          <nav
            aria-label="Mobile"
            className="mx-auto flex max-w-[1280px] flex-col px-6 pb-6 pt-1"
          >
            {links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="border-b border-line py-3.5 text-[15px] font-medium text-ink transition-colors hover:text-brand-700"
              >
                {link.label}
              </a>
            ))}

            <div className="mt-5 grid gap-2">
              <Link
                href="/login"
                className="inline-flex h-10 items-center justify-center rounded-md border border-line-strong bg-surface text-sm font-semibold text-ink transition-colors hover:bg-surface-muted"
              >
                Staff sign in
              </Link>
              <Link
                href="/register"
                className="inline-flex h-10 items-center justify-center rounded-md bg-brand-700 text-sm font-semibold text-white transition-colors hover:bg-brand-800"
              >
                Request access
              </Link>
            </div>

            <a
              href="tel:+94119990000"
              className="mt-5 flex items-center justify-between border-t border-line pt-4 text-[12px] text-muted"
            >
              <span className="inline-flex items-center gap-2">
                <span
                  className="live-dot h-1.5 w-1.5 rounded-full bg-danger"
                  aria-hidden="true"
                />
                Emergency department
              </span>
              <span className="font-semibold text-ink">+94 11 999 0000</span>
            </a>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
