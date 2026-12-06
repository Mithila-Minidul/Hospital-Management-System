import Link from "next/link";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

const stats = [
  { value: "24/7", label: "Emergency care" },
  { value: "50+", label: "Specialist doctors" },
  { value: "12", label: "Departments" },
  { value: "98%", label: "Patient satisfaction" },
];

const services = [
  {
    title: "Appointments",
    body: "Schedule, reschedule and track patient visits across every department.",
    path: "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z",
  },
  {
    title: "Medical records",
    body: "Diagnoses, treatments and prescriptions kept in one patient timeline.",
    path: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8ZM14 2v6h6M8 13h8M8 17h5",
  },
  {
    title: "Laboratory",
    body: "Order tests, track status and publish results straight to the record.",
    path: "M10 2v6L5 19a2 2 0 0 0 1.8 3h10.4A2 2 0 0 0 19 19L14 8V2M8.5 2h7M7 15h10",
  },
  {
    title: "Pharmacy",
    body: "Dispense prescriptions and monitor medicine stock and expiry dates.",
    path: "M10.5 20.5 3.5 13.5a5 5 0 0 1 7-7l7 7a5 5 0 0 1-7 7ZM8.5 8.5l7 7",
  },
  {
    title: "Admissions",
    body: "Manage wards, bed allocation and patient discharge in real time.",
    path: "M3 18v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6M3 18h18M6 10V7a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v3M12 10v4",
  },
  {
    title: "Billing & payments",
    body: "Generate invoices, record payments and follow outstanding balances.",
    path: "M4 2h16v20l-4-2-4 2-4-2-4 2V2ZM8 7h8M8 11h8M8 15h5",
  },
];

const departments = [
  { name: "Cardiology", detail: "Heart and vascular care" },
  { name: "Neurology", detail: "Brain, spine and nerves" },
  { name: "Orthopaedics", detail: "Bones, joints and trauma" },
  { name: "Paediatrics", detail: "Child health and development" },
  { name: "General Medicine", detail: "Primary and internal care" },
  { name: "Radiology", detail: "Imaging and diagnostics" },
];

export default function HomePage() {
  return (
    <div className="min-h-screen w-full bg-white">
      <SiteHeader />

      {/* Hero */}
      <section className="relative overflow-hidden bg-slate-50">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:px-8 lg:py-28">
          <div>
            <span className="inline-flex items-center rounded-full bg-teal-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-teal-700">
              Trusted hospital care
            </span>
            <h1 className="mt-6 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
              One system for your
              <span className="text-teal-600"> entire hospital</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">
              Manage patients, appointments, medical records, laboratory results,
              pharmacy stock and billing from a single secure platform.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/register"
                className="rounded-lg bg-teal-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-teal-700"
              >
                Create an account
              </Link>
              <Link
                href="/login"
                className="rounded-lg border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                Staff login
              </Link>
            </div>
          </div>

          <div className="relative">
            <div className="rounded-2xl bg-gradient-to-br from-teal-600 to-teal-800 p-8 shadow-xl">
              <p className="text-sm font-medium text-teal-100">Quick access</p>
              <div className="mt-4 space-y-3">
                {["Book an appointment", "View medical records", "Check lab results"].map(
                  (item) => (
                    <Link
                      key={item}
                      href="/login"
                      className="flex items-center justify-between rounded-xl bg-white/10 px-4 py-3 text-sm font-medium text-white transition hover:bg-white/20"
                    >
                      {item}
                      <span aria-hidden>→</span>
                    </Link>
                  ),
                )}
              </div>
              <div className="mt-8 rounded-xl bg-white p-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Emergency hotline
                </p>
                <p className="mt-1 text-2xl font-bold text-slate-900">+94 11 999 0000</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="border-y border-slate-200 bg-white">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-4 py-10 sm:px-6 lg:grid-cols-4 lg:px-8">
          {stats.map((stat) => (
            <div key={stat.label} className="text-center">
              <p className="text-3xl font-bold text-teal-600">{stat.value}</p>
              <p className="mt-1 text-sm text-slate-600">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Services */}
      <section id="services" className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="text-3xl font-bold tracking-tight text-slate-900">
            Everything the hospital runs on
          </h2>
          <p className="mt-4 text-slate-600">
            Role-based modules for administrators, doctors, nurses, receptionists,
            laboratory staff, pharmacists and accountants.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((service) => (
            <div
              key={service.title}
              className="rounded-xl border border-slate-200 bg-white p-6 transition hover:border-teal-300 hover:shadow-md"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-teal-50">
                <svg
                  className="h-5 w-5 text-teal-600"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  viewBox="0 0 24 24"
                >
                  <path d={service.path} />
                </svg>
              </span>
              <h3 className="mt-4 text-lg font-semibold text-slate-900">{service.title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">{service.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Departments */}
      <section id="departments" className="bg-slate-50 py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold tracking-tight text-slate-900">
            Clinical departments
          </h2>
          <p className="mt-4 max-w-2xl text-slate-600">
            Specialists across every major discipline, working from one shared patient
            record.
          </p>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {departments.map((department) => (
              <div
                key={department.name}
                className="rounded-xl border border-slate-200 bg-white p-5"
              >
                <p className="font-semibold text-slate-900">{department.name}</p>
                <p className="mt-1 text-sm text-slate-600">{department.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* About / CTA */}
      <section id="about" className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="rounded-2xl bg-slate-900 px-8 py-12 text-center sm:px-12">
          <h2 className="text-3xl font-bold tracking-tight text-white">
            Ready to run your hospital digitally?
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-slate-300">
            Create an account and get access to the modules your role needs — nothing
            more, nothing less.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              href="/register"
              className="rounded-lg bg-teal-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-teal-700"
            >
              Get started
            </Link>
            <Link
              href="/login"
              className="rounded-lg border border-slate-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              I already have an account
            </Link>
          </div>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}