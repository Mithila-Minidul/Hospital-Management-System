"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { AppIcon } from "@/components/app-icon";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClassName } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, inputClassName } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { ApiError, registerRequest } from "@/lib/api";
import { cn } from "@/lib/cn";

const GENDERS = [
  { value: "MALE", label: "Male" },
  { value: "FEMALE", label: "Female" },
  { value: "OTHER", label: "Other" },
];

export default function RegisterPage() {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [gender, setGender] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [created, setCreated] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!firstName.trim() || !lastName.trim()) {
      setError("Enter your first and last name.");
      return;
    }

    if (!gender) {
      setError("Select a gender so your title displays correctly.");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      await registerRequest({
        email: email.trim(),
        password,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        gender,
      });
      setCreated(true);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to create your account. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  if (created) {
    return (
      <AuthShell panel="register">
        <div className="enter">
          <span className="flex h-12 w-12 items-center justify-center rounded-full border border-brand-200 bg-brand-50 text-brand-700">
            <svg
              viewBox="0 0 20 20"
              fill="none"
              aria-hidden="true"
              className="h-5 w-5"
            >
              <path
                d="m4.5 10.5 3.5 3.5 7.5-8"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>

          <p className="mt-6 text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-700">
            Request received
          </p>
          <h1 className="mt-3 text-[30px] font-semibold leading-tight tracking-[-0.03em] text-ink">
            Your account is pending approval.
          </h1>
          <p className="mt-3 text-[13px] leading-6 text-muted">
            Hospital administration will assign your role and activate access.
            You can sign in once your account is active.
          </p>

          <div className="mt-6 rounded-md border border-line bg-canvas p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                Access request
              </p>
              <Badge tone="warning">Pending approval</Badge>
            </div>
            <p className="mt-2.5 break-all text-[13px] font-medium text-ink">
              {email}
            </p>
          </div>

          <Link
            href="/login"
            className={buttonClassName({
              className: "mt-6 h-11 w-full text-[14px] font-semibold",
            })}
          >
            Go to sign in
          </Link>
          <Link
            href="/"
            className="mt-3 inline-flex w-full items-center justify-center text-[12px] font-medium text-muted transition-colors hover:text-ink"
          >
            Back to hospital home
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell panel="register">
      <p className="flex items-center gap-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-700">
        <span className="h-px w-6 bg-brand-600" aria-hidden="true" />
        Staff access
      </p>

      <h1 className="mt-4 text-[30px] font-semibold leading-tight tracking-[-0.03em] text-ink">
        Request staff access
      </h1>
      <p className="mt-2 text-[13px] leading-6 text-muted">
        Create an account with your work email. An administrator will review
        your request before the first sign-in.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="firstName" label="First name" required>
            <Input
              id="firstName"
              autoComplete="given-name"
              required
              maxLength={80}
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
              placeholder="Anushka"
              className="h-11"
            />
          </Field>

          <Field id="lastName" label="Last name" required>
            <Input
              id="lastName"
              autoComplete="family-name"
              required
              maxLength={80}
              value={lastName}
              onChange={(event) => setLastName(event.target.value)}
              placeholder="Perera"
              className="h-11"
            />
          </Field>
        </div>

        <Field
          id="gender"
          label="Gender"
          hint="Used for your Mr. / Ms. title in the workspace."
          required
        >
          <div className="relative">
            <select
              id="gender"
              required
              value={gender}
              onChange={(event) => setGender(event.target.value)}
              className={cn(
                inputClassName,
                "h-11 appearance-none pr-9",
                !gender && "text-subtle",
              )}
            >
              <option value="" disabled>
                Select gender
              </option>
              {GENDERS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <AppIcon
              name="chevronDown"
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle"
            />
          </div>
        </Field>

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

        <Field
          id="password"
          label="Password"
          hint="Use at least 8 characters."
          required
        >
          <PasswordInput
            id="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Create a password"
          />
        </Field>

        <Field id="confirm" label="Confirm password" required>
          <PasswordInput
            id="confirm"
            fieldLabel="confirm password"
            autoComplete="new-password"
            required
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            placeholder="Repeat your password"
          />
        </Field>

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
          {loading ? "Sending request…" : "Request access"}
        </Button>
      </form>

      <p className="mt-4 text-[11px] leading-5 text-subtle">
        Your role is assigned by hospital administration after approval.
      </p>

      <div className="mt-7 border-t border-line pt-5 text-[12px] text-muted">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-semibold text-brand-700 transition-colors hover:text-brand-800"
        >
          Sign in
        </Link>
      </div>
    </AuthShell>
  );
}
