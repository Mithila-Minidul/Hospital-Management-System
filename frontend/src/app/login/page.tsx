"use client";

import { Suspense, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { ApiError, loginRequest } from "@/lib/api";
import { saveToken } from "@/lib/auth";

export default function LoginPage() {
  return (
    <Suspense fallback={<LoginFallback />}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const notice =
    searchParams.get("timeout") === "1"
      ? "You were signed out after 30 minutes of inactivity."
      : null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const result = await loginRequest(email.trim(), password, rememberMe);
      saveToken(result.accessToken, rememberMe);
      router.replace("/dashboard");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to sign in. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell panel="signin">
      <p className="flex items-center gap-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-700">
        <span className="h-px w-6 bg-brand-600" aria-hidden="true" />
        Staff workspace
      </p>

      <h1 className="mt-4 text-[30px] font-semibold leading-tight tracking-[-0.03em] text-ink">
        Sign in
      </h1>
      <p className="mt-2 text-[13px] leading-6 text-muted">
        Use the work email and password linked to your staff account.
      </p>

      {notice ? (
        <div
          role="status"
          className="mt-5 flex items-start gap-2.5 rounded-md border border-warning/25 bg-warning-soft px-3.5 py-3 text-[12px] leading-5 text-warning"
        >
          <svg
            viewBox="0 0 20 20"
            fill="none"
            aria-hidden="true"
            className="mt-0.5 h-4 w-4 shrink-0"
          >
            <circle
              cx="10"
              cy="10"
              r="7"
              stroke="currentColor"
              strokeWidth="1.4"
            />
            <path
              d="M10 6v4.5M10 13.5v.5"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
          <p>{notice}</p>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <Field id="email" label="Work email" required>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@hospital.org"
            className="h-11"
          />
        </Field>

        <Field id="password" label="Password" required>
          <PasswordInput
            id="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Your password"
          />
        </Field>

        <label className="flex cursor-pointer items-center gap-2.5 text-[12.5px] font-medium text-ink">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(event) => setRememberMe(event.target.checked)}
            className="h-4 w-4 rounded border-line-strong accent-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
          />
          Remember me on this device
        </label>

        {error ? (
          <p
            role="alert"
            className="rounded-md border border-danger/20 bg-danger-soft px-3.5 py-3 text-[12px] leading-5 text-danger"
          >
            {error}
          </p>
        ) : null}

        <Button
          type="submit"
          disabled={loading}
          className="h-11 w-full text-[14px] font-semibold"
        >
          {loading ? "Signing in…" : "Sign in"}
        </Button>
      </form>

      <p className="mt-4 flex items-start gap-2 text-[11px] leading-5 text-subtle">
        <svg
          viewBox="0 0 20 20"
          fill="none"
          aria-hidden="true"
          className="mt-0.5 h-3.5 w-3.5 shrink-0"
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
        Access is restricted to authorised hospital staff.
      </p>

      <div className="mt-7 border-t border-line pt-5 text-[12px] text-muted">
        New to MediCore?{" "}
        <Link
          href="/register"
          className="font-semibold text-brand-700 transition-colors hover:text-brand-800"
        >
          Request staff access
        </Link>
      </div>
    </AuthShell>
  );
}

function LoginFallback() {
  return (
    <AuthShell panel="signin">
      <div aria-hidden="true" className="animate-pulse">
        <div className="h-2.5 w-32 rounded bg-slate-200" />
        <div className="mt-4 h-8 w-40 rounded bg-slate-200" />
        <div className="mt-3 h-3 w-64 max-w-full rounded bg-slate-100" />
        <div className="mt-8 space-y-4">
          <div className="h-[70px] rounded-md bg-slate-100" />
          <div className="h-[70px] rounded-md bg-slate-100" />
          <div className="h-11 rounded-md bg-slate-200" />
        </div>
      </div>
    </AuthShell>
  );
}
