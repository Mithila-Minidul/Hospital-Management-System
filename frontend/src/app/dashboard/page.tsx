"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useIdleTimeout } from "@/hooks/use-idle-timeout";
import { ApiError, logoutRequest, meRequest, type AuthUser } from "@/lib/api";
import { clearToken } from "@/lib/auth";

const modules = [
  { name: "Patients", description: "Registration, demographics and patient records." },
  { name: "Doctors", description: "Specialists, departments and schedules." },
  { name: "Appointments", description: "Booking, rescheduling and visit tracking." },
  { name: "Medical records", description: "Diagnoses, treatments and prescriptions." },
  { name: "Laboratory", description: "Test orders, status and results." },
  { name: "Pharmacy", description: "Dispensing, stock and expiry monitoring." },
  { name: "Billing", description: "Invoices, payments and outstanding balances." },
  { name: "Admissions", description: "Wards, beds and patient discharge." },
  { name: "Staff", description: "Employees, attendance and leave." },
  { name: "Reports", description: "Operational and financial summaries." },
];
function formatCountdown(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const { secondsLeft, stayLoggedIn } = useIdleTimeout({
    enabled: user !== null,
    onTimeout: () => {
      void handleIdleTimeout();
    },
  });

  useEffect(() => {
  let cancelled = false;

  meRequest()
    .then((profile) => {
      if (!cancelled) setUser(profile);
    })
    .catch((err) => {
      if (cancelled) return;

      if (err instanceof ApiError && err.status === 401) {
        clearToken();
        router.replace("/login");
        return;
      }

      setError("We could not load your profile. Please try again.");
    });

  return () => {
    cancelled = true;
  };
}, [router]);

    async function endSession(redirectTo: string) {
    try {
      await logoutRequest();
    } catch {
      // Always clear the local session, even if the server is unreachable.
    }

    clearToken();
    router.replace(redirectTo);
  }

  async function handleSignOut() {
    setSigningOut(true);
    await endSession("/login");
  }

  async function handleIdleTimeout() {
    await endSession("/login?timeout=1");
  }

  if (error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50 px-4">
        <p className="text-sm text-red-700">{error}</p>
        <Link
          href="/login"
          className="rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-700"
        >
          Back to sign in
        </Link>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <p className="text-sm text-slate-500">Loading your dashboard...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-600 text-base font-bold text-white">
              M
            </span>
            <span className="text-lg font-semibold tracking-tight text-slate-900">
              MediCore <span className="text-teal-600">HMS</span>
            </span>
          </Link>

          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-slate-600 sm:block">
              {user.email}
            </span>
            <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-teal-700">
              {user.role}
            </span>
                        <Link
              href="/account/password"
              className="hidden rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 sm:block"
            >
              Change password
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {signingOut ? "Signing out..." : "Sign out"}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Welcome back
            </h1>
            <p className="mt-1 text-slate-600">
              Signed in as {user.email} · {user.role}
            </p>
          </div>
          <span
            className={`inline-flex w-fit items-center rounded-full px-3 py-1 text-xs font-semibold ${
              user.status === "ACTIVE"
                ? "bg-green-50 text-green-700"
                : "bg-amber-50 text-amber-700"
            }`}
          >
            {user.status}
          </span>
        </div>

        <section className="mt-8">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Hospital modules
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {modules.map((module) => (
              <div
                key={module.name}
                className="rounded-xl border border-slate-200 bg-white p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="font-semibold text-slate-900">{module.name}</p>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    Soon
                  </span>
                </div>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  {module.description}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>
            {secondsLeft !== null ? (
        <div
          role="alertdialog"
          aria-modal="false"
          aria-labelledby="idle-warning-title"
          className="fixed inset-x-4 bottom-4 z-50 rounded-xl border border-amber-200 bg-white p-5 shadow-xl sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-96"
        >
          <p id="idle-warning-title" className="font-semibold text-slate-900">
            Are you still there?
          </p>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            For your security, you will be signed out in{" "}
            <span className="font-semibold text-slate-900">
              {formatCountdown(secondsLeft)}
            </span>
            .
          </p>
          <div className="mt-4 flex justify-end">
            <button
              type="button"
              onClick={stayLoggedIn}
              className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-700"
            >
              Stay signed in
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}