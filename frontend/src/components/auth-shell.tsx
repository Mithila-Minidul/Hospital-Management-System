import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { AuthQuoteCarousel } from "@/components/auth-quote-carousel";
import { AuthTourVideo } from "@/components/auth-tour-video";
import { Logo } from "@/components/brand/logo";
import { IT_SERVICE_DESK_URL } from "@/lib/site-links";

type AuthPanel = "signin" | "register" | "password";

const panels: Record<
  AuthPanel,
  { eyebrow: string; title: string; body: string }
> = {
  signin: {
    eyebrow: "Staff workspace",
    title: "The hospital's day, in one place.",
    body: "Sign in to the areas your role covers, from patient records and appointments to diagnostics, admissions and billing.",
  },
  register: {
    eyebrow: "Staff access",
    title: "Join the hospital workspace.",
    body: "Request access with your work email. Hospital administration reviews every request before the first sign-in.",
  },
  password: {
    eyebrow: "Account security",
    title: "Keep patient information protected.",
    body: "Choose a strong password. When it changes, every other session is signed out automatically.",
  },
};

export function AuthShell({
  children,
  panel = "signin",
  back,
}: {
  children: ReactNode;
  panel?: AuthPanel;
  back?: { href: string; label: string };
}) {
  const content = panels[panel];
  const backLink = back ?? { href: "/", label: "Back to home" };

  return (
    <div className="min-h-screen bg-surface lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
      <div className="flex min-h-screen flex-col">
        <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-line px-6 sm:h-20 sm:px-10">
          <Logo />
          <Link
            href={backLink.href}
            className="group inline-flex shrink-0 items-center gap-1.5 text-[12px] font-medium text-muted transition-colors hover:text-ink max-[359px]:hidden"
          >
            <svg
              viewBox="0 0 20 20"
              fill="none"
              aria-hidden="true"
              className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5"
            >
              <path
                d="M16 10H4M9 5l-5 5 5 5"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            {backLink.label}
          </Link>
        </header>

        <main className="flex flex-1 items-start justify-center px-6 py-10 sm:py-14 lg:items-center lg:px-10 lg:py-12">
          <div className="enter w-full max-w-[400px]">{children}</div>
        </main>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-6 py-5 text-[11px] text-subtle sm:px-10">
          <span>MediCore Hospital · Colombo</span>
          <a
            href={IT_SERVICE_DESK_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="transition-colors hover:text-ink"
          >
            IT service desk
          </a>
        </footer>
      </div>

      <aside className="relative hidden overflow-hidden bg-navy-deep lg:sticky lg:top-0 lg:block lg:h-screen">
        {panel === "register" ? (
          <AuthTourVideo
            eyebrow={content.eyebrow}
            title={content.title}
            body={content.body}
          />
        ) : (
          <>
            <Image
              src="/images/hospital.jpg"
              alt=""
              fill
              sizes="50vw"
              className="object-cover"
            />
            <div
              className="absolute inset-0 bg-navy-deep/85"
              aria-hidden="true"
            />

            <div className="scroll-slim relative flex h-full flex-col justify-between overflow-y-auto p-10 xl:p-12">
              <p className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/55">
                <span
                  className="live-dot h-1.5 w-1.5 rounded-full bg-brand-300"
                  aria-hidden="true"
                />
                MediCore Hospital
              </p>

              {panel === "signin" ? (
                <AuthQuoteCarousel />
              ) : (
                <div className="enter-fade max-w-[440px]">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-300">
                    {content.eyebrow}
                  </p>
                  <h2 className="mt-4 text-[34px] font-semibold leading-[1.14] tracking-[-0.03em] text-white xl:text-[38px]">
                    {content.title}
                  </h2>
                  <p className="mt-4 text-[14px] leading-7 text-white/70">
                    {content.body}
                  </p>
                </div>
              )}

              <p className="text-[10px] uppercase tracking-[0.12em] text-white/50">
                Open 24 hours · 7 days a week
              </p>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
