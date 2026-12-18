import Link from "next/link";
import { cacheLife } from "next/cache";
import { Logo } from "@/components/brand/logo";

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
      className="scroll-mt-20 border-t-[3px] border-brand-600 bg-navy-deep text-white"
    >
      <div className="mx-auto max-w-[1280px] px-6 py-14 lg:px-8 lg:py-16">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1.25fr] lg:gap-12">
          <div>
            <Logo inverse />
            <p className="mt-6 max-w-xs text-[13px] leading-6 text-white/55">
              MediCore Hospital&apos;s staff workspace for patient care and
              hospital operations.
            </p>
            <p className="mt-5 inline-flex items-center gap-2 text-[11px] text-white/55">
              <svg
                width="13"
                height="13"
                viewBox="0 0 20 20"
                fill="none"
                aria-hidden="true"
              >
                <rect
                  x="4.5"
                  y="8.5"
                  width="11"
                  height="8"
                  rx="1.5"
                  stroke="currentColor"
                  strokeWidth="1.4"
                />
                <path
                  d="M7.5 8.5V6.7a2.5 2.5 0 0 1 5 0v1.8"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </svg>
              For authorised hospital staff
            </p>
          </div>

          <div>
            <h2 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/55">
              System
            </h2>
            <ul className="mt-4 space-y-2.5 text-[13px] text-white/65">
              <li>
                <a
                  href="#overview"
                  className="transition-colors hover:text-white"
                >
                  Overview
                </a>
              </li>
              <li>
                <a
                  href="#journey"
                  className="transition-colors hover:text-white"
                >
                  Patient journey
                </a>
              </li>
              <li>
                <a
                  href="#departments"
                  className="transition-colors hover:text-white"
                >
                  Departments
                </a>
              </li>
              <li>
                <a
                  href="#access"
                  className="transition-colors hover:text-white"
                >
                  Staff access
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/55">
              Staff
            </h2>
            <ul className="mt-4 space-y-2.5 text-[13px] text-white/65">
              <li>
                <Link
                  href="/login"
                  className="transition-colors hover:text-white"
                >
                  Staff sign in
                </Link>
              </li>
              <li>
                <Link
                  href="/register"
                  className="transition-colors hover:text-white"
                >
                  Request access
                </Link>
              </li>
              <li>
                <a
                  href="mailto:support@medicore.test"
                  className="transition-colors hover:text-white"
                >
                  IT service desk
                </a>
              </li>
              <li>
                <a
                  href="tel:+94112345678"
                  className="transition-colors hover:text-white"
                >
                  Switchboard
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/55">
              Contact
            </h2>
            <address className="mt-4 not-italic text-[13px] leading-6 text-white/65">
              123 Health Avenue
              <br />
              Colombo 00700
              <br />
              Sri Lanka
            </address>
            <div className="mt-4 space-y-1.5 text-[13px]">
              <a
                href="tel:+94112345678"
                className="block text-white/75 transition-colors hover:text-white"
              >
                Main line · +94 11 234 5678
              </a>
              <a
                href="mailto:support@medicore.test"
                className="block text-white/75 transition-colors hover:text-white"
              >
                support@medicore.test
              </a>
            </div>

            <div className="mt-5 rounded-md border border-white/10 bg-white/[0.04] p-3.5">
              <p className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/55">
                <span
                  className="live-dot h-1.5 w-1.5 rounded-full bg-red-400"
                  aria-hidden="true"
                />
                Emergency · 24/7
              </p>
              <a
                href="tel:+94119990000"
                className="mt-1.5 block text-[19px] font-semibold tracking-[-0.01em] text-white transition-colors hover:text-brand-200"
              >
                +94 11 999 0000
              </a>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-white/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[11px] text-white/55">
            © {year} MediCore Hospital. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-white/55">
            <span>Staff portal</span>
            <span
              className="hidden h-3 w-px bg-white/15 sm:block"
              aria-hidden="true"
            />
            <span>Colombo, Sri Lanka</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
