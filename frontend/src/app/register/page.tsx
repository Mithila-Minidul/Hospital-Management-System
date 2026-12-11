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

const NAME_PATTERN = /^[\p{L}\p{M} .'-]+$/u;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ALLOWED_DOMAINS = (
  process.env.NEXT_PUBLIC_ALLOWED_EMAIL_DOMAINS ?? "medicore.test,hms.test"
)
  .split(",")
  .map((domain) => domain.trim().toLowerCase().replace(/^@/, ""))
  .filter(Boolean);

function emailDomain(email: string) {
  const at = email.lastIndexOf("@");
  return at >= 0 ? email.slice(at + 1).toLowerCase() : "";
}

const EMAIL_HINT = ALLOWED_DOMAINS.includes("*")
  ? "Use your hospital email address."
  : `Use your hospital email — ${ALLOWED_DOMAINS.map((d) => `@${d}`).join("  ·  ")}`;

type Errors = Partial<
  Record<
    "firstName" | "lastName" | "gender" | "email" | "password" | "confirm",
    string
  >
>;

export default function RegisterPage() {
  const [step, setStep] = useState<1 | 2>(1);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [gender, setGender] = useState("");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [created, setCreated] = useState(false);

  function clearError(field: keyof Errors) {
    setErrors((current) => ({ ...current, [field]: undefined }));
    setError(null);
  }

  function validateDetails(): Errors {
    const next: Errors = {};

    const first = firstName.trim();
    if (!first) next.firstName = "Enter your first name.";
    else if (!NAME_PATTERN.test(first))
      next.firstName = "First name contains invalid characters.";

    const last = lastName.trim();
    if (!last) next.lastName = "Enter your last name.";
    else if (!NAME_PATTERN.test(last))
      next.lastName = "Last name contains invalid characters.";

    if (!gender) next.gender = "Select a gender so your title displays.";

    return next;
  }

  function validateSecurity(): Errors {
    const next: Errors = {};
    const value = email.trim().toLowerCase();

    if (!value) next.email = "Enter your work email.";
    else if (!EMAIL_PATTERN.test(value))
      next.email = "Enter a valid email address.";
    else if (
      !ALLOWED_DOMAINS.includes("*") &&
      !ALLOWED_DOMAINS.includes(emailDomain(value))
    )
      next.email = "Use an approved hospital email address.";

    if (!password) next.password = "Create a password.";
    else if (password.length < 8)
      next.password = "Password must be at least 8 characters.";
    else if (password.length > 72)
      next.password = "Password must be 72 characters or fewer.";

    if (!confirm) next.confirm = "Re-enter your password.";
    else if (confirm !== password)
      next.confirm = "Passwords do not match.";

    return next;
  }

  function applyErrors(next: Errors) {
    setErrors(next);
    const firstKey = Object.keys(next).find(
      (key) => next[key as keyof Errors],
    );
    if (firstKey) document.getElementById(firstKey)?.focus();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (step === 1) {
      const next = validateDetails();
      if (Object.keys(next).length > 0) {
        applyErrors(next);
        return;
      }
      setErrors({});
      setStep(2);
      return;
    }

    const next = validateSecurity();
    if (Object.keys(next).length > 0) {
      applyErrors(next);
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
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-700">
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
            <p className="mt-2.5 text-[13px] font-medium text-ink">
              {firstName} {lastName}
            </p>
            <p className="mt-1 break-all text-[12px] text-muted">{email}</p>
          </div>

          <Link
            href="/login"
            className={buttonClassName({
              className: "mt-6 h-11 w-full text-[14px] font-semibold",
            })}
          >
            Go to sign in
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
        An administrator reviews every request before your first sign-in. It
        takes two short steps.
      </p>

      <div className="mt-6">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-semibold text-brand-700">Step {step} of 2</span>
          <span className="text-subtle">
            {step === 1 ? "Your details" : "Account security"}
          </span>
        </div>
        <div className="mt-2 flex gap-1.5" aria-hidden="true">
          <span
            className={cn(
              "h-1 flex-1 rounded-full transition-colors duration-300",
              step >= 1 ? "bg-brand-600" : "bg-line",
            )}
          />
          <span
            className={cn(
              "h-1 flex-1 rounded-full transition-colors duration-300",
              step >= 2 ? "bg-brand-600" : "bg-line",
            )}
          />
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        {step === 1 ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                id="firstName"
                label="First name"
                required
                error={errors.firstName}
              >
                <Input
                  id="firstName"
                  autoComplete="given-name"
                  required
                  maxLength={80}
                  value={firstName}
                  onChange={(event) => {
                    setFirstName(event.target.value);
                    clearError("firstName");
                  }}
                  placeholder="Anushka"
                  className="h-11"
                  aria-invalid={Boolean(errors.firstName)}
                />
              </Field>

              <Field
                id="lastName"
                label="Last name"
                required
                error={errors.lastName}
              >
                <Input
                  id="lastName"
                  autoComplete="family-name"
                  required
                  maxLength={80}
                  value={lastName}
                  onChange={(event) => {
                    setLastName(event.target.value);
                    clearError("lastName");
                  }}
                  placeholder="Perera"
                  className="h-11"
                  aria-invalid={Boolean(errors.lastName)}
                />
              </Field>
            </div>

            <Field
              id="gender"
              label="Gender"
              hint="Used for your Mr. / Ms. title in the workspace."
              required
              error={errors.gender}
            >
              <div className="relative">
                <select
                  id="gender"
                  required
                  value={gender}
                  onChange={(event) => {
                    setGender(event.target.value);
                    clearError("gender");
                  }}
                  className={cn(
                    inputClassName,
                    "h-11 appearance-none pr-9",
                    !gender && "text-subtle",
                  )}
                  aria-invalid={Boolean(errors.gender)}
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
          </>
        ) : (
          <>
            <Field
              id="email"
              label="Work email"
              hint={EMAIL_HINT}
              required
              error={errors.email}
            >
              <Input
                id="email"
                type="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                required
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  clearError("email");
                }}
                placeholder="you@hospital.org"
                className="h-11"
                aria-invalid={Boolean(errors.email)}
              />
            </Field>

            <Field
              id="password"
              label="Password"
              hint="Use at least 8 characters."
              required
              error={errors.password}
            >
              <PasswordInput
                id="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  clearError("password");
                }}
                placeholder="Create a password"
              />
            </Field>

            <Field
              id="confirm"
              label="Confirm password"
              required
              error={errors.confirm}
            >
              <PasswordInput
                id="confirm"
                fieldLabel="confirm password"
                autoComplete="new-password"
                required
                value={confirm}
                onChange={(event) => {
                  setConfirm(event.target.value);
                  clearError("confirm");
                }}
                placeholder="Repeat your password"
              />
            </Field>
          </>
        )}

        {error ? (
          <p
            role="alert"
            className="rounded-md border border-danger/20 bg-danger-soft px-3.5 py-3 text-[12px] leading-5 text-danger"
          >
            {error}
          </p>
        ) : null}

        {step === 1 ? (
          <Button type="submit" className="h-11 w-full text-[14px] font-semibold">
            Continue
            <AppIcon name="arrowRight" className="h-4 w-4" />
          </Button>
        ) : (
          <div className="flex gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setErrors({});
                setError(null);
                setStep(1);
              }}
              className="h-11"
            >
              <AppIcon name="arrowLeft" className="h-4 w-4" />
              Back
            </Button>
            <Button
              type="submit"
              disabled={loading}
              className="h-11 flex-1 text-[14px] font-semibold"
            >
              {loading ? "Sending request…" : "Request access"}
            </Button>
          </div>
        )}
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