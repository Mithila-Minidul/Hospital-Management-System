import Link from "next/link";
import { cacheLife } from "next/cache";
import { Logo } from "@/components/brand/logo";
import { IT_SERVICE_DESK_URL } from "@/lib/site-links";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 focus-visible:ring-offset-2 focus-visible:ring-offset-navy-deep";

const systemLinks = [
  { href: "#overview", label: "Overview" },
  { href: "#journey", label: "Patient journey" },
  { href: "#departments", label: "Departments" },
  { href: "#access", label: "Staff access" },
];

const staffLinks = [
  { href: "/login", label: "Staff sign in", external: false, newTab: false },
  { href: "/register", label: "Request access", external: false, newTab: false },
  { href: "tel:+94112345678", label: "Switchboard", external: true, newTab: false },
  {
    href: IT_SERVICE_DESK_URL,
    label: "IT service desk",
    external: true,
    newTab: true,
  },
];

async function getCurrentYear() {
  "use cache";
  cacheLife("max");
  return new Date().getFullYear();
}

export async function SiteFooter() {
  const year = await getCurrentYear();

  return (
    <footer
      id="contact"
      className="relative isolate scroll-mt-20 overflow-hidden bg-navy-deep text-white"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(70%_75%_at_88%_0%,rgba(43,127,186,0.18),transparent_65%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(55%_65%_at_0%_100%,rgba(12,66,107,0.3),transparent_70%)]" />
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              "linear-gradient(to right, white 1px, transparent 1px), linear-gradient(to bottom, white 1px, transparent 1px)",
            backgroundSize: "72px 72px",
            maskImage:
              "radial-gradient(70% 70% at 50% 0%, black, transparent)",
            WebkitMaskImage:
              "radial-gradient(70% 70% at 50% 0%, black, transparent)",
          }}
        />
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand-400/60 to-transparent" />
      </div>

      <div className="relative mx-auto max-w-[1280px] px-6 lg:px-8">
        <div className="grid divide-y divide-white/10 border-b border-white/10 md:grid-cols-3 md:divide-x md:divide-y-0">
          <div className="flex items-start gap-3.5 py-6 md:pr-6 lg:py-7">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-red-400/20 bg-red-400/10 text-red-300">
              <AlertIcon className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="inline-flex items-center gap-2 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-white/50">
                <span
                  className="live-dot h-1.5 w-1.5 rounded-full bg-red-400"
                  aria-hidden="true"
                />
                Emergency · 24/7
              </p>
              <a
                href="tel:+94119990000"
                className={`mt-1 block w-fit rounded-sm text-[16px] font-semibold tracking-[-0.01em] text-white transition-colors hover:text-brand-200 ${focusRing}`}
              >
                +94 11 999 0000
              </a>
              <p className="mt-1 text-[11px] leading-5 text-white/50">
                Immediate care, every day of the year
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3.5 py-6 md:px-6 lg:py-7">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.05] text-brand-200">
              <ClockIcon className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-white/50">
                Visiting hours
              </p>
              <p className="mt-1 text-[16px] font-semibold tracking-[-0.01em] text-white">
                10:00 – 20:00
              </p>
              <p className="mt-1 text-[11px] leading-5 text-white/50">
                Open to visitors every day
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3.5 py-6 md:pl-6 lg:py-7">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.05] text-brand-200">
              <MailIcon className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-white/50">
                IT service desk
              </p>
              <a
                href={IT_SERVICE_DESK_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={`group mt-1 inline-flex w-fit items-center gap-1.5 rounded-sm text-[16px] font-semibold tracking-[-0.01em] text-white transition-colors hover:text-brand-200 ${focusRing}`}
              >
                Open service desk
                <ExternalIcon className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </a>
              <p className="mt-1 text-[11px] leading-5 text-white/50">
                Staff account and access support
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-x-8 gap-y-10 py-12 sm:grid-cols-2 lg:grid-cols-12 lg:gap-x-10 lg:py-14">
          <div className="sm:col-span-2 lg:col-span-4">
            <Logo inverse />
            <p className="mt-5 max-w-sm text-[13.5px] leading-6 text-white/60">
              MediCore Hospital&apos;s staff workspace for patient care and
              hospital operations.
            </p>
            <p className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[10.5px] font-medium text-white/65">
              <LockIcon className="h-3.5 w-3.5 text-brand-300" />
              For authorised hospital staff
            </p>
            <p className="mt-3 text-[11px] leading-5 text-white/45">
              Role-based access · Activity recorded in the audit trail
            </p>
          </div>

          <nav aria-label="System" className="lg:col-span-2">
            <h2 className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/50">
              System
            </h2>
            <ul className="mt-4 space-y-1 text-[13px]">
              {systemLinks.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    className={`group inline-flex items-center gap-1.5 rounded-sm py-2 text-white/70 transition-colors hover:text-white ${focusRing}`}
                  >
                    {link.label}
                    <ArrowRightIcon className="h-3 w-3 -translate-x-0.5 text-brand-300 opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100" />
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Staff" className="lg:col-span-2">
            <h2 className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/50">
              Staff
            </h2>
            <ul className="mt-4 space-y-1 text-[13px]">
              {staffLinks.map((link) => (
                <li key={link.href}>
                  {link.external ? (
                    <a
                      href={link.href}
                      target={link.newTab ? "_blank" : undefined}
                      rel={link.newTab ? "noopener noreferrer" : undefined}
                      className={`group inline-flex items-center gap-1.5 rounded-sm py-2 text-white/70 transition-colors hover:text-white ${focusRing}`}
                    >
                      {link.label}
                      <ArrowRightIcon className="h-3 w-3 -translate-x-0.5 text-brand-300 opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100" />
                    </a>
                  ) : (
                    <Link
                      href={link.href}
                      className={`group inline-flex items-center gap-1.5 rounded-sm py-2 text-white/70 transition-colors hover:text-white ${focusRing}`}
                    >
                      {link.label}
                      <ArrowRightIcon className="h-3 w-3 -translate-x-0.5 text-brand-300 opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100" />
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>

          <div className="sm:col-span-2 lg:col-span-4">
            <h2 className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/50">
              Contact
            </h2>
            <ul className="mt-4 space-y-3.5 text-[13px]">
              <li className="flex items-start gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-brand-200">
                  <PinIcon className="h-4 w-4" />
                </span>
                <address className="not-italic leading-5">
                  <span className="block text-white/80">123 Health Avenue</span>
                  <span className="block text-white/50">
                    Colombo 00700, Sri Lanka
                  </span>
                </address>
              </li>
              <li>
                <a
                  href="tel:+94112345678"
                  className={`group flex items-start gap-3 rounded-lg ${focusRing}`}
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-brand-200 transition-colors group-hover:border-brand-300/30 group-hover:text-white">
                    <PhoneIcon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[9.5px] font-semibold uppercase tracking-[0.12em] text-white/45">
                      Main line
                    </span>
                    <span className="mt-0.5 block text-[13px] text-white/80 transition-colors group-hover:text-white">
                      +94 11 234 5678
                    </span>
                  </span>
                </a>
              </li>
              <li>
                <a
                  href="mailto:support@medicore.test"
                  className={`group flex items-start gap-3 rounded-lg ${focusRing}`}
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-brand-200 transition-colors group-hover:border-brand-300/30 group-hover:text-white">
                    <MailIcon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[9.5px] font-semibold uppercase tracking-[0.12em] text-white/45">
                      Email
                    </span>
                    <span className="mt-0.5 block break-words text-[13px] text-white/80 transition-colors group-hover:text-white">
                      support@medicore.test
                    </span>
                  </span>
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="flex flex-col gap-4 border-t border-white/10 py-6 text-[11px] text-white/50 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p>© {year} MediCore Hospital. All rights reserved.</p>
            <span
              className="hidden h-3 w-px bg-white/15 sm:block"
              aria-hidden="true"
            />
            <p>Colombo, Sri Lanka</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="inline-flex items-center gap-1.5">
              <ShieldIcon className="h-3.5 w-3.5 text-brand-300" />
              Staff portal
            </span>
            <span
              className="hidden h-3 w-px bg-white/15 sm:block"
              aria-hidden="true"
            />
            <a
              href="#overview"
              className={`group inline-flex items-center gap-1.5 rounded-sm font-medium text-white/70 transition-colors hover:text-white ${focusRing}`}
            >
              Back to top
              <ArrowUpIcon className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-y-0.5" />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}

function iconProps(className: string) {
  return {
    viewBox: "0 0 24 24",
    fill: "none",
    "aria-hidden": true,
    className,
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
}

function AlertIcon({ className }: { className?: string }) {
  return (
    <svg {...iconProps(className ?? "h-4 w-4")}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5v5.5M12 16.2v.3" />
    </svg>
  );
}

function ClockIcon({ className }: { className?: string }) {
  return (
    <svg {...iconProps(className ?? "h-4 w-4")}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 1.8" />
    </svg>
  );
}

function MailIcon({ className }: { className?: string }) {
  return (
    <svg {...iconProps(className ?? "h-4 w-4")}>
      <rect x="3.5" y="5.5" width="17" height="13" rx="2" />
      <path d="m4.5 7.5 7.5 5.5 7.5-5.5" />
    </svg>
  );
}

function PinIcon({ className }: { className?: string }) {
  return (
    <svg {...iconProps(className ?? "h-4 w-4")}>
      <path d="M12 21s6.5-5.4 6.5-10.5a6.5 6.5 0 1 0-13 0C5.5 15.6 12 21 12 21z" />
      <circle cx="12" cy="10.5" r="2.3" />
    </svg>
  );
}

function PhoneIcon({ className }: { className?: string }) {
  return (
    <svg {...iconProps(className ?? "h-4 w-4")}>
      <path d="M8 4.5H5.5A1.5 1.5 0 0 0 4 6.2c.4 7.4 6.4 13.4 13.8 13.8a1.5 1.5 0 0 0 1.7-1.5V16l-4-1.5-2 2a14 14 0 0 1-6.5-6.5l2-2z" />
    </svg>
  );
}

function LockIcon({ className }: { className?: string }) {
  return (
    <svg {...iconProps(className ?? "h-3.5 w-3.5")}>
      <rect x="4.5" y="9" width="15" height="11" rx="2" />
      <path d="M8 9V6.8a4 4 0 0 1 8 0V9" />
    </svg>
  );
}

function ShieldIcon({ className }: { className?: string }) {
  return (
    <svg {...iconProps(className ?? "h-3.5 w-3.5")}>
      <path d="M12 3.5 18.5 6v5c0 4.3-2.8 7.4-6.5 8.5C8.3 18.4 5.5 15.3 5.5 11V6z" />
      <path d="m9.5 11.5 1.8 1.8 3.4-3.6" />
    </svg>
  );
}

function ArrowRightIcon({ className }: { className?: string }) {
  return (
    <svg {...iconProps(className ?? "h-3 w-3")}>
      <path d="M4.5 12h15M14 6.5l5.5 5.5-5.5 5.5" />
    </svg>
  );
}

function ExternalIcon({ className }: { className?: string }) {
  return (
    <svg {...iconProps(className ?? "h-3.5 w-3.5")}>
      <path d="M10 5H5.5A1.5 1.5 0 0 0 4 6.5v12A1.5 1.5 0 0 0 5.5 20h12a1.5 1.5 0 0 0 1.5-1.5V14" />
      <path d="M14 4h6v6M20 4l-9 9" />
    </svg>
  );
}

function ArrowUpIcon({ className }: { className?: string }) {
  return (
    <svg {...iconProps(className ?? "h-3.5 w-3.5")}>
      <path d="M12 19.5v-15M6.5 10 12 4.5 17.5 10" />
    </svg>
  );
}
