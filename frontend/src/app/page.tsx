import Image from "next/image";
import Link from "next/link";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

const journey = [
  {
    step: "01",
    title: "Registration",
    team: "Reception",
    detail:
      "Reception verifies the patient's details, opens the visit and schedules the appointment.",
  },
  {
    step: "02",
    title: "Consultation",
    team: "Doctor",
    detail:
      "The doctor reviews history, records symptoms, orders tests and prescribes treatment.",
  },
  {
    step: "03",
    title: "Diagnostics",
    team: "Laboratory",
    detail:
      "Samples, imaging and reports are attached to the same visit as they are completed.",
  },
  {
    step: "04",
    title: "Treatment",
    team: "Pharmacy · Nursing",
    detail:
      "Prescriptions are dispensed and ward teams record medication, observations and progress.",
  },
  {
    step: "05",
    title: "Discharge & billing",
    team: "Admissions · Accounts",
    detail:
      "The stay is closed and the final invoice is prepared from the same patient encounter.",
  },
];

const departments = [
  {
    category: "Clinics",
    title: "Clinics & appointments",
    detail:
      "Registration, scheduling and the daily clinic list, kept current for every desk.",
    modules: "Patients · Appointments",
    image: "/images/nurse.jpg",
    alt: "A doctor standing in a hospital corridor",
  },
  {
    category: "Clinical care",
    title: "Diagnostics & treatment",
    detail:
      "Notes, test orders and results move together, from consultation through to treatment.",
    modules: "Records · Laboratory · Pharmacy",
    image: "/images/lab.jpg",
    alt: "A laboratory scientist working with diagnostic equipment",
  },
  {
    category: "Inpatient",
    title: "Wards & admissions",
    detail:
      "Beds, observations, medication and discharge handled by the teams on the floor.",
    modules: "Admissions · Nursing · Billing",
    image: "/images/hallway.jpg",
    alt: "Hospital beds prepared in an inpatient ward",
  },
];

const modules = [
  { name: "Patients", detail: "Demographics, contacts and history" },
  { name: "Appointments", detail: "Scheduling, check-in and clinic lists" },
  { name: "Medical records", detail: "Notes, diagnoses and prescriptions" },
  { name: "Laboratory", detail: "Orders, samples and results" },
  { name: "Pharmacy", detail: "Stock, dispensing and alerts" },
  { name: "Billing", detail: "Invoices, payments and balances" },
  { name: "Admissions", detail: "Beds, transfers and discharge" },
  { name: "Staff", detail: "Profiles, roles and schedules" },
  { name: "Reports", detail: "Operational and clinical summaries" },
  { name: "Administration", detail: "Users, roles and hospital settings" },
];

const roles = [
  { name: "Administrator", scope: "Access, users and hospital settings" },
  { name: "Doctor", scope: "Patient records, notes and orders" },
  { name: "Nurse", scope: "Ward care, medication and observations" },
  { name: "Receptionist", scope: "Registration, appointments and check-in" },
  { name: "Laboratory", scope: "Test orders, samples and results" },
  { name: "Pharmacist", scope: "Prescriptions, dispensing and stock" },
  { name: "Accountant", scope: "Invoices, payments and balances" },
];

const accessPoints = [
  "Only authorised hospital staff can sign in.",
  "Each role sees only the areas it needs.",
];

function ArrowIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M4 10h12M11 5l5 5-5 5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="m4.5 10.5 3.5 3.5 7.5-8"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function HomePage() {
  return (
    <>
      <SiteHeader />

      <main>
      <section
        id="overview"
        className="scroll-mt-24 overflow-hidden border-b border-line bg-surface"
      >
        <div className="mx-auto max-w-[1280px] px-6 lg:px-8">
          <div className="grid gap-10 py-12 sm:py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.02fr)] lg:items-center lg:gap-16 lg:py-20">
            <div className="max-w-[560px]">
              <p className="enter flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-700">
                <span className="h-px w-8 bg-brand-600" aria-hidden="true" />
                Hospital management system
              </p>

              <h1 className="enter enter-1 mt-5 text-[38px] font-semibold leading-[1.06] tracking-[-0.035em] text-ink sm:text-[46px] lg:text-[50px]">
                One hospital. One record.
                <span className="mt-1 block text-brand-700">
                  Every department in step.
                </span>
              </h1>

              <p className="enter enter-2 mt-5 max-w-[480px] text-[15px] leading-7 text-muted sm:text-base">
                MediCore connects registration, clinical care, diagnostics,
                pharmacy, admissions and billing, so every team works from the
                same patient information.
              </p>

              <div className="enter enter-3 mt-7 flex flex-wrap items-center gap-3">
                <Link
                  href="/login"
                  className="group inline-flex h-11 items-center justify-center gap-2 rounded-md bg-brand-700 px-5 text-[14px] font-semibold text-white transition-colors hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
                >
                  Staff sign in
                  <ArrowIcon className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </Link>
                <Link
                  href="/register"
                  className="inline-flex h-11 items-center justify-center rounded-md border border-line-strong bg-surface px-5 text-[14px] font-semibold text-ink transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
                >
                  Request access
                </Link>
              </div>

              <p className="enter enter-4 mt-5 inline-flex items-center gap-2 text-[12px] text-subtle">
                <svg
                  viewBox="0 0 20 20"
                  fill="none"
                  aria-hidden="true"
                  className="h-4 w-4"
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
                For hospital staff. Accounts are approved by administration.
              </p>
            </div>

            <div className="enter enter-2 relative">
              <div className="rounded-xl border border-line bg-surface p-2 shadow-card">
                <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-surface-muted sm:aspect-[16/9] lg:aspect-[4/3]">
                  <Image
                    src="/images/nurse-patient.jpg"
                    alt="A doctor discussing a care plan with a patient during a consultation"
                    fill
                    preload
                    sizes="(min-width: 1024px) 620px, 100vw"
                    className="object-cover"
                  />
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between gap-4 px-1 text-[10px] uppercase tracking-[0.1em] text-subtle">
                <span>Outpatient consultation</span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="live-dot h-1.5 w-1.5 rounded-full bg-brand-600"
                    aria-hidden="true"
                  />
                  MediCore Hospital
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section
        id="journey"
        className="scroll-mt-24 border-b border-line bg-canvas"
      >
        <div className="mx-auto max-w-[1280px] px-6 py-16 lg:px-8 lg:py-24">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
            <div className="max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-700">
                The patient journey
              </p>
              <h2 className="mt-3 text-[30px] font-semibold leading-[1.12] tracking-[-0.03em] text-ink sm:text-[38px]">
                From arrival to discharge, everyone sees the same story.
              </h2>
            </div>
            <p className="max-w-sm text-[14px] leading-7 text-muted">
              Each department adds to the patient&apos;s visit as it happens. No
              re-entering details, no chasing paper files, no gaps between
              shifts.
            </p>
          </div>

          <div className="mt-10 grid gap-10 lg:mt-14 lg:grid-cols-[0.82fr_1.18fr] lg:gap-16">
            <figure className="reveal">
              <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-line bg-surface md:aspect-[16/10] lg:aspect-[4/5]">
                <Image
                  src="/images/hospital-hall.jpg"
                  alt="A stethoscope resting on a patient chart and medical notes"
                  fill
                  sizes="(min-width: 1024px) 460px, 100vw"
                  className="object-cover"
                />
              </div>
              <figcaption className="mt-3 text-[11px] text-subtle">
                Clinical notes · Diagnostics · Prescriptions
              </figcaption>
            </figure>

            <ol className="reveal border-l border-line">
              {journey.map((item) => (
                <li
                  key={item.step}
                  className="relative pb-8 pl-10 last:pb-0 sm:pl-12"
                >
                  <span className="absolute -left-4 top-0 flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface font-mono text-[10px] font-medium text-brand-800">
                    {item.step}
                  </span>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                    <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
                      {item.title}
                    </h3>
                    <span className="text-[9px] font-semibold uppercase tracking-[0.1em] text-subtle">
                      {item.team}
                    </span>
                  </div>
                  <p className="mt-1.5 max-w-xl text-[13px] leading-6 text-muted">
                    {item.detail}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section
        id="departments"
        className="scroll-mt-24 border-b border-line bg-surface"
      >
        <div className="mx-auto max-w-[1280px] px-6 py-16 lg:px-8 lg:py-24">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-700">
              Departments
            </p>
            <h2 className="mt-3 text-[30px] font-semibold leading-[1.12] tracking-[-0.03em] text-ink sm:text-[38px]">
              The work of the whole hospital, in one place.
            </h2>
            <p className="mt-4 text-[14px] leading-7 text-muted">
              From the front desk to the ward, each team gets the tools for its
              part of the visit.
            </p>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {departments.map((department) => (
              <article
                key={department.title}
                className="group overflow-hidden rounded-xl border border-line bg-surface transition-shadow duration-300 hover:shadow-card"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-surface-muted">
                  <Image
                    src={department.image}
                    alt={department.alt}
                    fill
                    sizes="(min-width: 768px) 33vw, 100vw"
                    className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="p-5">
                  <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-brand-700">
                    {department.category}
                  </p>
                  <h3 className="mt-2 text-[17px] font-semibold tracking-[-0.01em] text-ink">
                    {department.title}
                  </h3>
                  <p className="mt-2 text-[13px] leading-6 text-muted">
                    {department.detail}
                  </p>
                  <p className="mt-4 border-t border-line pt-3 text-[10px] font-medium uppercase tracking-[0.08em] text-subtle">
                    {department.modules}
                  </p>
                </div>
              </article>
            ))}
          </div>

          <div className="mt-12 rounded-xl border border-line bg-canvas/70 p-6 lg:p-8">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-brand-700">
                The full system
              </p>
              <h3 className="mt-1 text-[19px] font-semibold tracking-[-0.015em] text-ink">
                Every module, included.
              </h3>
            </div>

            <ul className="mt-6 grid gap-x-10 sm:grid-cols-2">
              {modules.map((module) => (
                <li
                  key={module.name}
                  className="grid gap-0.5 border-t border-line py-3 sm:grid-cols-[130px_1fr] sm:items-baseline sm:gap-4"
                >
                  <span className="text-[13px] font-medium text-ink">
                    {module.name}
                  </span>
                  <span className="text-[11px] text-muted">
                    {module.detail}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section
        id="access"
        className="scroll-mt-24 border-b border-white/10 bg-navy-deep text-white"
      >
        <div className="mx-auto max-w-[1280px] px-6 py-16 lg:px-8 lg:py-24">
          <div className="grid gap-12 lg:grid-cols-[0.95fr_1.05fr] lg:gap-20">
            <div className="max-w-lg">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-300">
                Staff access
              </p>
              <h2 className="mt-3 text-[30px] font-semibold leading-[1.12] tracking-[-0.03em] text-white sm:text-[38px]">
                Access follows responsibility.
              </h2>
              <p className="mt-5 text-[14px] leading-7 text-white/70">
                Reception sees the front desk. Clinicians see their patients.
                Pharmacy sees prescriptions. Finance sees invoices.
                Administration controls who belongs where.
              </p>

              <ul className="mt-7 space-y-3">
                {accessPoints.map((point) => (
                  <li
                    key={point}
                    className="flex items-start gap-2.5 text-[13px] leading-6 text-white/65"
                  >
                    <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-brand-500/15 text-brand-200">
                      <CheckIcon className="h-3 w-3" />
                    </span>
                    {point}
                  </li>
                ))}
              </ul>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href="/login"
                  className="group inline-flex h-11 items-center justify-center gap-2 rounded-md bg-white px-5 text-[14px] font-semibold text-navy-deep transition-colors hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 focus-visible:ring-offset-2 focus-visible:ring-offset-navy-deep"
                >
                  Staff sign in
                  <ArrowIcon className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </Link>
                <Link
                  href="/register"
                  className="inline-flex h-11 items-center justify-center rounded-md border border-white/25 px-5 text-[14px] font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 focus-visible:ring-offset-2 focus-visible:ring-offset-navy-deep"
                >
                  Request access
                </Link>
              </div>
            </div>

            <div className="reveal">
              <div className="overflow-hidden rounded-xl border border-white/10 bg-white/[0.04]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-5 py-4">
                  <h3 className="text-[13px] font-semibold text-white">
                    Seven staff roles
                  </h3>
                  <span className="text-[9px] font-semibold uppercase tracking-[0.12em] text-white/55">
                    Assigned by administration
                  </span>
                </div>

                <ul className="divide-y divide-white/10">
                  {roles.map((role) => (
                    <li
                      key={role.name}
                      className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-0.5 px-5 py-3.5"
                    >
                      <span className="text-[13px] font-medium text-white">
                        {role.name}
                      </span>
                      <span className="text-right text-[11px] text-white/50">
                        {role.scope}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="border-t border-white/10 bg-white/[0.02] px-5 py-4">
                  <p className="text-[11px] leading-5 text-white/55">
                    New accounts remain pending until an administrator assigns
                    a role and activates access.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="relative isolate overflow-hidden">
        <Image
          src="/images/hospital.jpg"
          alt="The MediCore Hospital building"
          fill
          sizes="100vw"
          className="object-cover object-center"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-navy-deep/95 via-navy-deep/85 to-navy-deep/55"
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-[1280px] px-6 py-20 lg:px-8 lg:py-24">
          <div className="max-w-xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-300">
              MediCore Hospital
            </p>
            <h2 className="mt-3 text-[30px] font-semibold leading-[1.12] tracking-[-0.03em] text-white sm:text-[38px]">
              Your workspace is ready when you are.
            </h2>
            <p className="mt-4 text-[14px] leading-7 text-white/70">
              Sign in to start the day, or request staff access.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/login"
                className="group inline-flex h-11 items-center justify-center gap-2 rounded-md bg-white px-5 text-[14px] font-semibold text-navy-deep transition-colors hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 focus-visible:ring-offset-2 focus-visible:ring-offset-navy-deep"
              >
                Staff sign in
                <ArrowIcon className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
              <Link
                href="/register"
                className="inline-flex h-11 items-center justify-center rounded-md border border-white/25 px-5 text-[14px] font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 focus-visible:ring-offset-2 focus-visible:ring-offset-navy-deep"
              >
                Request access
              </Link>
            </div>
            <p className="mt-5 text-[11px] text-white/50">
              Need help?{" "}
              <a
                href="mailto:support@medicore.test"
                className="font-medium text-white/75 underline decoration-white/25 underline-offset-4 transition-colors hover:text-white"
              >
                Contact the IT service desk
              </a>
            </p>
          </div>
        </div>
      </section>
      </main>

      <SiteFooter />
    </>
  );
}
