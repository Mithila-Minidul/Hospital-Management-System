"use client";

import { useRef, useState } from "react";
import { StaffSelfService } from "@/components/account/staff-self-service";
import { AppIcon } from "@/components/app-icon";
import { SectionPage } from "@/components/section-page";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input, inputClassName } from "@/components/ui/input";
import { useAppSession } from "@/lib/app-session";
import {
  ApiError,
  removeAvatarRequest,
  updateProfileRequest,
  uploadAvatarRequest,
} from "@/lib/api";
import { cn } from "@/lib/cn";
import { getRoleLabel, getUserFullName } from "@/lib/user";

const GENDERS = [
  { value: "MALE", label: "Male" },
  { value: "FEMALE", label: "Female" },
  { value: "OTHER", label: "Other" },
];

function notifySessionUpdated() {
  window.dispatchEvent(new Event("hms:session-updated"));
}

export function ProfileClient() {
  const user = useAppSession();

  const [firstName, setFirstName] = useState(user.firstName ?? "");
  const [lastName, setLastName] = useState(user.lastName ?? "");
  const [gender, setGender] = useState(user.gender ?? "");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    user.avatarUrl ?? null,
  );

  const [saving, setSaving] = useState(false);
  const [photoPending, setPhotoPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const fullName = getUserFullName({
    firstName,
    lastName,
    email: user.email,
  });

  async function saveProfile() {
    if (!firstName.trim() || !lastName.trim()) {
      setError("Enter your first and last name.");
      return;
    }

    setSaving(true);
    setError(null);
    setNotice(null);

    try {
      await updateProfileRequest({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        gender: gender || undefined,
      });
      setFirstName(firstName.trim());
      setLastName(lastName.trim());
      setNotice("Profile updated.");
      notifySessionUpdated();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Unable to save your profile. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function onPhotoSelected(file: File | undefined) {
    if (!file) return;

    setPhotoPending(true);
    setError(null);
    setNotice(null);

    try {
      const updated = await uploadAvatarRequest(file);
      setAvatarUrl(updated.avatarUrl ?? null);
      setNotice("Profile photo updated.");
      notifySessionUpdated();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Unable to upload the photo. Please try again.",
      );
    } finally {
      setPhotoPending(false);
    }
  }

  async function removePhoto() {
    setPhotoPending(true);
    setError(null);
    setNotice(null);

    try {
      await removeAvatarRequest();
      setAvatarUrl(null);
      setNotice("Profile photo removed.");
      notifySessionUpdated();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Unable to remove the photo. Please try again.",
      );
    } finally {
      setPhotoPending(false);
    }
  }

  return (
    <SectionPage
      title="My profile"
      description="Your staff details, display name and profile photo. Your name and title appear in the workspace greeting."
    >
      {notice ? (
        <div
          role="status"
          className="mb-4 flex items-center gap-2.5 rounded-lg border border-green-200 bg-success-soft px-3.5 py-2.5 text-[12.5px] font-medium text-success"
        >
          <AppIcon name="check" className="h-4 w-4 shrink-0" />
          <span className="flex-1">{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss message"
            className="flex h-6 w-6 items-center justify-center rounded-md text-success/70 transition-colors hover:bg-green-100 hover:text-success"
          >
            <AppIcon name="close" className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {error ? (
        <p
          role="alert"
          className="mb-4 rounded-md border border-danger-soft bg-danger-soft/50 px-3 py-2 text-[12px] text-danger"
        >
          {error}
        </p>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="overflow-hidden">
          <div className="border-b border-line px-5 py-5 sm:px-7">
            <h2 className="text-[15px] font-semibold text-ink">
              Personal details
            </h2>
            <p className="mt-1 text-[12px] text-muted">
              Used across the workspace and on your profile.
            </p>
          </div>

          <form
            className="space-y-5 p-5 sm:p-7"
            onSubmit={(event) => {
              event.preventDefault();
              void saveProfile();
            }}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="firstName" label="First name" required>
                <Input
                  id="firstName"
                  name="firstName"
                  value={firstName}
                  onChange={(event) => setFirstName(event.target.value)}
                  autoComplete="given-name"
                  maxLength={80}
                />
              </Field>

              <Field id="lastName" label="Last name" required>
                <Input
                  id="lastName"
                  name="lastName"
                  value={lastName}
                  onChange={(event) => setLastName(event.target.value)}
                  autoComplete="family-name"
                  maxLength={80}
                />
              </Field>

              <Field
                id="gender"
                label="Gender"
                hint="Used for the Mr. / Ms. title in the greeting."
              >
                <div className="relative">
                  <select
                    id="gender"
                    name="gender"
                    value={gender}
                    onChange={(event) => setGender(event.target.value)}
                    className={cn(inputClassName, "appearance-none pr-9")}
                  >
                    <option value="">Not specified</option>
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

              <Field id="email" label="Email">
                <Input id="email" name="email" value={user.email} disabled />
              </Field>
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-line pt-5">
              <span className="inline-flex items-center gap-2 text-[11.5px] text-subtle">
                <Badge tone="neutral">{getRoleLabel(user.role)}</Badge>
                {user.status === "ACTIVE" ? "Active account" : user.status}
              </span>
              <Button type="submit" disabled={saving} className="h-10">
                {saving ? "Saving…" : "Save changes"}
              </Button>
            </div>
          </form>
        </Card>

        <Card className="h-fit p-5 text-center sm:p-6">
          <div className="mx-auto w-fit">
            <div className="relative w-fit">
              <Avatar name={fullName} src={avatarUrl} size="2xl" />
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                disabled={photoPending}
                aria-label="Upload profile photo"
                className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface text-muted shadow-card transition-colors hover:border-brand-200 hover:text-brand-700 disabled:opacity-60"
              >
                <AppIcon
                  name={photoPending ? "refresh" : "upload"}
                  className={cn("h-4 w-4", photoPending && "animate-spin")}
                />
              </button>
            </div>
            <input
              ref={inputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              onChange={(event) => {
                void onPhotoSelected(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
          </div>

          <h3 className="mt-4 text-[15px] font-semibold text-ink">
            {fullName}
          </h3>
          <p className="mt-0.5 text-[11.5px] text-muted">
            {getRoleLabel(user.role)}
          </p>

          <div className="mt-4 flex flex-col gap-2">
            <Button
              variant="secondary"
              onClick={() => inputRef.current?.click()}
              disabled={photoPending}
              className="h-9"
            >
              <AppIcon name="upload" className="h-4 w-4" />
              {avatarUrl ? "Change photo" : "Upload photo"}
            </Button>
            {avatarUrl ? (
              <Button
                variant="ghost"
                onClick={() => void removePhoto()}
                disabled={photoPending}
                className="h-9"
              >
                Remove photo
              </Button>
            ) : null}
          </div>

          <p className="mt-3 text-[10.5px] leading-4 text-subtle">
            JPG, PNG or WebP · up to 5 MB. Photos are stored on Cloudinary.
          </p>
        </Card>
      </div>

      <StaffSelfService />
    </SectionPage>
  );
}