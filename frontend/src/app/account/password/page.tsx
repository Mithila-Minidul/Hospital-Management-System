"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { Button, buttonClassName } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { PasswordInput } from "@/components/ui/password-input";
import { ApiError, changePasswordRequest } from "@/lib/api";
import { clearToken } from "@/lib/auth";

export default function ChangePasswordPage() {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [updated, setUpdated] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (newPassword.length < 8) {
      setError("The new password must be at least 8 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("The new passwords do not match.");
      return;
    }

    if (newPassword === currentPassword) {
      setError("The new password must be different from the current password.");
      return;
    }

    setLoading(true);

    try {
      await changePasswordRequest(currentPassword, newPassword);
      clearToken();
      setUpdated(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearToken();
        router.replace("/login");
        return;
      }

      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to change the password. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  if (updated) {
    return (
      <AuthShell panel="password">
        <div className="enter">
          <span className="flex h-12 w-12 items-center justify-center rounded-full border border-success/20 bg-success-soft text-success">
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
            Account security
          </p>
          <h1 className="mt-3 text-[30px] font-semibold leading-tight tracking-[-0.03em] text-ink">
            Password updated.
          </h1>
          <p className="mt-3 text-[13px] leading-6 text-muted">
            Sign in again with your new password. All other sessions have been
            signed out.
          </p>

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
    <AuthShell panel="password">
      <Link
        href="/dashboard"
        className="group inline-flex items-center gap-1.5 text-[11px] font-medium text-muted transition-colors hover:text-ink"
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
        Back to dashboard
      </Link>

      <h1 className="mt-5 text-[30px] font-semibold leading-tight tracking-[-0.03em] text-ink">
        Change password
      </h1>
      <p className="mt-2 text-[13px] leading-6 text-muted">
        For your security, every other session is signed out when your password
        changes.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <Field id="currentPassword" label="Current password" required>
          <PasswordInput
            id="currentPassword"
            fieldLabel="current password"
            autoComplete="current-password"
            required
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            placeholder="Your current password"
          />
        </Field>

        <Field
          id="newPassword"
          label="New password"
          hint="At least 8 characters. Use a password you do not use elsewhere."
          required
        >
          <PasswordInput
            id="newPassword"
            fieldLabel="new password"
            autoComplete="new-password"
            required
            minLength={8}
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            placeholder="Create a new password"
          />
        </Field>

        <Field id="confirmPassword" label="Confirm new password" required>
          <PasswordInput
            id="confirmPassword"
            fieldLabel="confirm new password"
            autoComplete="new-password"
            required
            minLength={8}
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            placeholder="Repeat the new password"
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
          {loading ? "Updating…" : "Update password"}
        </Button>
      </form>

      <p className="mt-4 flex items-start gap-2 text-[11px] leading-5 text-subtle">
        <svg
          viewBox="0 0 20 20"
          fill="none"
          aria-hidden="true"
          className="mt-0.5 h-3.5 w-3.5 shrink-0"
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
        You will need to sign in again after the change.
      </p>
    </AuthShell>
  );
}
