"use client";

import { useEffect, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppIcon, type IconName } from "@/components/app-icon";
import { PatientAvatar } from "@/components/patients/patient-avatar";
import { patientName } from "@/components/patients/patient-utils";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClassName } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input, inputClassName } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppSession } from "@/lib/app-session";
import {
  ApiError,
  createPatientRequest,
  patientRequest,
  updatePatientRequest,
  type PatientWriteInput,
} from "@/lib/api";
import { clearToken } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { hasAnyPermission } from "@/lib/permissions";
import { getRoleLabel } from "@/lib/user";

type Mode = "create" | "edit";

type Values = {
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: string;
  phone: string;
  address: string;
};

type FieldKey = keyof Values;
type Errors = Partial<Record<FieldKey, string>>;

const EMPTY_VALUES: Values = {
  firstName: "",
  lastName: "",
  dateOfBirth: "",
  gender: "",
  phone: "",
  address: "",
};

const NAME_PATTERN = /^[\p{L}\p{M} .'-]+$/u;
const PHONE_PATTERN = /^\+?[0-9][0-9\s()-]*$/;

function validate(values: Values): Errors {
  const errors: Errors = {};
  const firstName = values.firstName.trim();
  const lastName = values.lastName.trim();

  if (!firstName) {
    errors.firstName = "Enter the patient’s first name.";
  } else if (firstName.length > 80) {
    errors.firstName = "First name must be 80 characters or fewer.";
  } else if (!NAME_PATTERN.test(firstName)) {
    errors.firstName = "First name contains invalid characters.";
  }

  if (!lastName) {
    errors.lastName = "Enter the patient’s last name.";
  } else if (lastName.length > 80) {
    errors.lastName = "Last name must be 80 characters or fewer.";
  } else if (!NAME_PATTERN.test(lastName)) {
    errors.lastName = "Last name contains invalid characters.";
  }

  if (!values.dateOfBirth) {
    errors.dateOfBirth = "Enter the patient’s date of birth.";
  } else {
    const date = parseDateOnly(values.dateOfBirth);
    const today = new Date();
    today.setHours(23, 59, 59, 999);

    if (!date) {
      errors.dateOfBirth = "Enter a valid date of birth.";
    } else if (date > today) {
      errors.dateOfBirth = "Date of birth cannot be in the future.";
    } else if (date.getFullYear() < 1900) {
      errors.dateOfBirth = "Date of birth must be after 1900.";
    }
  }

  if (!values.gender) {
    errors.gender = "Select the patient’s gender.";
  }

  const phone = values.phone.trim();

  if (!phone) {
    errors.phone = "Enter a contact phone number.";
  } else if (phone.length < 7) {
    errors.phone = "Phone number must be at least 7 characters.";
  } else if (phone.length > 30) {
    errors.phone = "Phone number must be 30 characters or fewer.";
  } else if (!PHONE_PATTERN.test(phone)) {
    errors.phone = "Enter a valid phone number.";
  }

  if (values.address.trim().length > 300) {
    errors.address = "Address must be 300 characters or fewer.";
  }

  return errors;
}

function parseDateOnly(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;

  const [, year, month, day] = match.map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return date;
}

function agePreview(value: string): number | null {
  const date = parseDateOnly(value);
  if (!date) return null;

  const today = new Date();
  let age = today.getUTCFullYear() - date.getUTCFullYear();
  const monthDiff = today.getUTCMonth() - date.getUTCMonth();

  if (
    monthDiff < 0 ||
    (monthDiff === 0 && today.getUTCDate() < date.getUTCDate())
  ) {
    age -= 1;
  }

  return age >= 0 ? age : null;
}

function FormSection({
  id,
  icon,
  title,
  description,
  divided = false,
  children,
}: {
  id: string;
  icon: IconName;
  title: string;
  description: string;
  divided?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={`${id}-heading`}
      className={cn("min-w-0", divided && "border-t border-line")}
    >
      <div className="flex items-start gap-3 px-5 pt-5 sm:px-7">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
          <AppIcon name={icon} className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <h2
            id={`${id}-heading`}
            className="text-[13px] font-semibold tracking-[-0.01em] text-ink"
          >
            {title}
          </h2>
          <p className="mt-0.5 text-[11.5px] leading-5 text-muted">
            {description}
          </p>
        </div>
      </div>
      <div className="px-5 pb-6 pt-4 sm:px-7">{children}</div>
    </section>
  );
}

export function PatientFormPage({
  mode,
  patientId,
}: {
  mode: Mode;
  patientId?: string;
}) {
  const router = useRouter();
  const user = useAppSession();
  const canWrite = hasAnyPermission(user.permissions, ["patients:write"]);

  const [values, setValues] = useState<Values>(EMPTY_VALUES);
  const [errors, setErrors] = useState<Errors>({});
  const [patientLabel, setPatientLabel] = useState<string | null>(null);
  const [patientPhoto, setPatientPhoto] = useState<string | null>(null);
  const [loadState, setLoadState] = useState<
    "loading" | "ready" | "error" | "missing"
  >(mode === "edit" ? "loading" : "ready");
  const [loadKey, setLoadKey] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (mode !== "edit" || !patientId) return;

    let active = true;

    patientRequest(patientId)
      .then((patient) => {
        if (!active) return;

        setValues({
          firstName: patient.firstName,
          lastName: patient.lastName,
          dateOfBirth: patient.dateOfBirth.slice(0, 10),
          gender: patient.gender,
          phone: patient.phone,
          address: patient.address ?? "",
        });
        setPatientLabel(patientName(patient));
        setPatientPhoto(patient.photoUrl ?? null);
        setLoadState("ready");
      })
      .catch((error: unknown) => {
        if (!active) return;

        if (error instanceof ApiError && error.status === 404) {
          setLoadState("missing");
          return;
        }

        setLoadState("error");
      });

    return () => {
      active = false;
    };
  }, [mode, patientId, loadKey]);

  if (!canWrite) {
    return (
      <div className="enter mx-auto w-full max-w-[720px]">
        <Card className="p-6 sm:p-8">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-danger-soft text-danger">
            <AppIcon name="lock" className="h-5 w-5" />
          </span>
          <Badge tone="danger" className="mt-4">
            Access restricted
          </Badge>
          <h1 className="mt-4 text-[22px] font-semibold tracking-[-0.02em] text-ink">
            Patient registration is not part of your role
          </h1>
          <p className="mt-2 text-[13px] leading-6 text-muted">
            {getRoleLabel(user.role)} accounts can view patients but cannot
            create or change records. Front desk and nursing staff manage
            registrations.
          </p>
          <Link
            href="/patients"
            className={buttonClassName({
              variant: "secondary",
              className: "mt-5 h-9",
            })}
          >
            <AppIcon name="arrowLeft" className="h-4 w-4" />
            Back to patients
          </Link>
        </Card>
      </div>
    );
  }

  function updateValue(field: FieldKey, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setFormError(null);
  }

  function describedBy(field: FieldKey) {
    return errors[field] ? `${field}-error` : undefined;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const nextErrors = validate(values);
    const firstInvalid = (Object.keys(nextErrors) as FieldKey[])[0];

    if (firstInvalid) {
      setErrors(nextErrors);
      document.getElementById(firstInvalid)?.focus();
      return;
    }

    const payload: PatientWriteInput = {
      firstName: values.firstName.trim(),
      lastName: values.lastName.trim(),
      dateOfBirth: values.dateOfBirth,
      gender: values.gender,
      phone: values.phone.trim(),
      address: values.address.trim() ? values.address.trim() : null,
    };

    setSaving(true);

    try {
      if (mode === "create") {
        const patient = await createPatientRequest(payload);
        router.push(`/patients/${patient.id}`);
        return;
      }

      await updatePatientRequest(patientId!, payload);
      router.push(`/patients/${patientId}`);
      router.refresh();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        clearToken();
        router.replace("/login");
        return;
      }

      setFormError(
        error instanceof ApiError
          ? error.message
          : "Unable to save the patient record. Please try again.",
      );
      setSaving(false);
    }
  }

  if (mode === "edit" && loadState === "loading") {
    return (
      <div className="mx-auto w-full max-w-[980px]" aria-busy="true">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="mt-5 h-9 w-64 max-w-full" />
        <Skeleton className="mt-3 h-4 w-96 max-w-full" />
        <Card className="mt-7 p-5 sm:p-7">
          <div className="grid gap-5 sm:grid-cols-2">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="space-y-2">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-10 w-full" />
              </div>
            ))}
          </div>
        </Card>
      </div>
    );
  }

  if (mode === "edit" && loadState === "missing") {
    return (
      <div className="enter mx-auto w-full max-w-[720px]">
        <Card className="p-6 sm:p-8">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-warning-soft text-warning">
            <AppIcon name="alert" className="h-5 w-5" />
          </span>
          <h1 className="mt-4 text-[22px] font-semibold tracking-[-0.02em] text-ink">
            Patient not found
          </h1>
          <p className="mt-2 text-[13px] leading-6 text-muted">
            This record may have been removed, or the link is no longer valid.
          </p>
          <Link
            href="/patients"
            className={buttonClassName({
              variant: "secondary",
              className: "mt-5 h-9",
            })}
          >
            <AppIcon name="arrowLeft" className="h-4 w-4" />
            Back to patients
          </Link>
        </Card>
      </div>
    );
  }

  if (mode === "edit" && loadState === "error") {
    return (
      <div className="enter mx-auto w-full max-w-[720px]">
        <Card className="p-6 sm:p-8">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-danger-soft text-danger">
            <AppIcon name="alert" className="h-5 w-5" />
          </span>
          <h1 className="mt-4 text-[22px] font-semibold tracking-[-0.02em] text-ink">
            We couldn’t open this patient
          </h1>
          <p className="mt-2 text-[13px] leading-6 text-muted">
            The records service did not respond. Check your connection and try
            again.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button
              onClick={() => {
                setLoadState("loading");
                setLoadKey((key) => key + 1);
              }}
            >
              Try again
            </Button>
            <Link
              href="/patients"
              className={buttonClassName({
                variant: "secondary",
                className: "h-10",
              })}
            >
              Back to patients
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  const age = agePreview(values.dateOfBirth);
  const fullName = `${values.firstName} ${values.lastName}`.trim();
  const title = mode === "create" ? "Register a patient" : "Edit patient";
  const description =
    mode === "create"
      ? "Create the patient record used across appointments, admissions, laboratory and billing."
      : "Update demographics and contact details. Every change is written to the audit trail.";

  return (
    <div className="enter mx-auto w-full max-w-[1060px]">
      <Link
        href={
          mode === "edit" && patientId ? `/patients/${patientId}` : "/patients"
        }
        className="group inline-flex items-center gap-1.5 text-[11.5px] font-medium text-muted transition-colors hover:text-ink"
      >
        <AppIcon
          name="arrowLeft"
          className="h-3.5 w-3.5 transition-transform duration-150 group-hover:-translate-x-0.5"
        />
        {mode === "edit" ? "Patient profile" : "Patients"}
      </Link>

      <header className="mt-4 flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3.5">
          {mode === "edit" && fullName ? (
            <PatientAvatar name={fullName} src={patientPhoto} size="lg" />
          ) : null}
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-brand-700">
              {mode === "create" ? "New registration" : "Patient record"}
            </p>
            <h1 className="mt-1 text-[26px] font-semibold leading-tight tracking-[-0.03em] text-ink sm:text-[28px]">
              {mode === "edit" && patientLabel ? patientLabel : title}
            </h1>
            <p className="mt-1.5 max-w-[620px] text-[13px] leading-6 text-muted">
              {description}
            </p>
          </div>
        </div>
        <Badge
          tone="brand"
          className="mt-1 hidden h-7 shrink-0 items-center px-3 sm:inline-flex"
        >
          {mode === "create" ? "New record" : "Editing"}
        </Badge>
      </header>

      <div className="mt-6 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
        <Card>
          <form onSubmit={handleSubmit} noValidate>
            <FormSection
              id="personal-details"
              icon="user"
              title="Personal details"
              description="Legal name, date of birth and gender as shown on the patient’s ID."
            >
              <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
                <Field
                  id="firstName"
                  label="First name"
                  required
                  error={errors.firstName}
                  hint="As written on the patient’s ID."
                >
                  <Input
                    id="firstName"
                    name="firstName"
                    value={values.firstName}
                    onChange={(event) =>
                      updateValue("firstName", event.target.value)
                    }
                    autoComplete="given-name"
                    maxLength={80}
                    aria-invalid={Boolean(errors.firstName)}
                    aria-describedby={describedBy("firstName")}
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
                    name="lastName"
                    value={values.lastName}
                    onChange={(event) =>
                      updateValue("lastName", event.target.value)
                    }
                    autoComplete="family-name"
                    maxLength={80}
                    aria-invalid={Boolean(errors.lastName)}
                    aria-describedby={describedBy("lastName")}
                  />
                </Field>

                <Field
                  id="dateOfBirth"
                  label="Date of birth"
                  required
                  error={errors.dateOfBirth}
                  hint={
                    age !== null
                      ? `Age ${age}`
                      : "Used to calculate age automatically."
                  }
                >
                  <Input
                    id="dateOfBirth"
                    name="dateOfBirth"
                    type="date"
                    value={values.dateOfBirth}
                    onChange={(event) =>
                      updateValue("dateOfBirth", event.target.value)
                    }
                    max={todayInputValue()}
                    aria-invalid={Boolean(errors.dateOfBirth)}
                    aria-describedby={
                      errors.dateOfBirth
                        ? "dateOfBirth-error"
                        : age !== null
                          ? "dateOfBirth-hint"
                          : undefined
                    }
                  />
                </Field>

                <Field
                  id="gender"
                  label="Gender"
                  required
                  error={errors.gender}
                >
                  <div className="relative">
                    <select
                      id="gender"
                      name="gender"
                      value={values.gender}
                      onChange={(event) =>
                        updateValue("gender", event.target.value)
                      }
                      className={cn(
                        inputClassName,
                        "appearance-none pr-9",
                        !values.gender && "text-subtle",
                      )}
                      aria-invalid={Boolean(errors.gender)}
                      aria-describedby={describedBy("gender")}
                    >
                      <option value="">Select gender</option>
                      <option value="Female">Female</option>
                      <option value="Male">Male</option>
                      <option value="Other">Other</option>
                    </select>
                    <AppIcon
                      name="chevronDown"
                      className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle"
                    />
                  </div>
                </Field>
              </div>
            </FormSection>

            <FormSection
              id="contact-details"
              icon="phone"
              title="Contact details"
              description="How the hospital reaches the patient for appointments and follow-up."
              divided
            >
              <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
                <Field
                  id="phone"
                  label="Phone number"
                  required
                  error={errors.phone}
                  hint="Include the country code, for example +94 71 234 5678."
                >
                  <Input
                    id="phone"
                    name="phone"
                    type="tel"
                    inputMode="tel"
                    value={values.phone}
                    onChange={(event) =>
                      updateValue("phone", event.target.value)
                    }
                    autoComplete="tel"
                    maxLength={30}
                    aria-invalid={Boolean(errors.phone)}
                    aria-describedby={describedBy("phone") ?? "phone-hint"}
                  />
                </Field>

                <Field
                  id="address"
                  label="Address"
                  error={errors.address}
                  hint={`${values.address.length}/300 characters`}
                >
                  <textarea
                    id="address"
                    name="address"
                    value={values.address}
                    onChange={(event) =>
                      updateValue("address", event.target.value)
                    }
                    rows={3}
                    maxLength={300}
                    autoComplete="street-address"
                    className={cn(
                      inputClassName,
                      "h-auto min-h-[96px] py-2.5 leading-6",
                    )}
                    aria-invalid={Boolean(errors.address)}
                    aria-describedby={
                      describedBy("address") ?? "address-hint"
                    }
                  />
                </Field>
              </div>
            </FormSection>

            {formError ? (
              <div
                role="alert"
                className="mx-5 mb-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-danger-soft px-3.5 py-3 text-[12.5px] leading-5 text-danger sm:mx-7"
              >
                <AppIcon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
                {formError}
              </div>
            ) : null}

            <div className="z-10 flex flex-col-reverse gap-2.5 rounded-b-[11px] border-t border-line bg-surface/95 px-5 py-4 backdrop-blur supports-[backdrop-filter]:bg-surface/85 sm:sticky sm:bottom-0 sm:flex-row sm:items-center sm:justify-between sm:px-7">
              <p className="text-[11px] leading-5 text-subtle">
                <span className="text-danger" aria-hidden="true">
                  *
                </span>{" "}
                Required fields. Records are audit-logged.
              </p>
              <div className="flex flex-col-reverse gap-2.5 sm:flex-row">
                <Link
                  href={
                    mode === "edit" && patientId
                      ? `/patients/${patientId}`
                      : "/patients"
                  }
                  className={buttonClassName({
                    variant: "secondary",
                    className: "h-10",
                  })}
                >
                  Cancel
                </Link>
                <Button type="submit" disabled={saving} className="h-10">
                  {saving ? (
                    <>
                      <span
                        className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white"
                        aria-hidden="true"
                      />
                      Saving…
                    </>
                  ) : mode === "create" ? (
                    <>
                      <AppIcon name="plus" className="h-4 w-4" />
                      Register patient
                    </>
                  ) : (
                    <>
                      <AppIcon name="check" className="h-4 w-4" />
                      Save changes
                    </>
                  )}
                </Button>
              </div>
            </div>
          </form>
        </Card>

        <aside className="space-y-4 xl:sticky xl:top-20">
          <Card className="overflow-hidden">
            <div className="flex items-center gap-3 border-b border-line bg-slate-50/70 px-4 py-3.5">
              {fullName ? (
                <PatientAvatar
                  name={fullName}
                  src={mode === "edit" ? patientPhoto : null}
                  size="md"
                />
              ) : (
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
                  <AppIcon name="user" className="h-5 w-5" />
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold text-ink">
                  {fullName || "New patient"}
                </p>
                <p className="mt-0.5 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-subtle">
                  {mode === "create" ? "Registration preview" : "Patient record"}
                </p>
              </div>
            </div>
            <dl className="divide-y divide-line px-4 py-1 text-[11.5px]">
              <div className="flex items-center justify-between gap-3 py-2">
                <dt className="text-muted">Age</dt>
                <dd className="font-medium text-ink">
                  {age !== null ? `${age} years` : "—"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2">
                <dt className="text-muted">Gender</dt>
                <dd className="font-medium text-ink">
                  {values.gender || "—"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2">
                <dt className="shrink-0 text-muted">Phone</dt>
                <dd className="truncate font-medium text-ink">
                  {values.phone.trim() || "—"}
                </dd>
              </div>
            </dl>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                <AppIcon name="shield" className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[12.5px] font-semibold text-ink">
                  Before you save
                </p>
                <p className="mt-0.5 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-subtle">
                  Confidential record
                </p>
              </div>
            </div>
            <ul className="mt-3.5 space-y-2.5">
              {[
                "Confirm the spelling of the full name.",
                "Check the date of birth against an ID document.",
                "Use a phone number the patient can be reached on.",
              ].map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2 text-[12px] leading-5 text-muted"
                >
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
                    <AppIcon name="check" className="h-2.5 w-2.5" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
            <p className="mt-3.5 border-t border-line pt-3 text-[11px] leading-5 text-subtle">
              Only use information supplied by the patient or their authorised
              representative. Access is role-limited and audited.
            </p>
          </Card>

          {mode === "create" ? (
            <Card className="p-5">
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-subtle">
                After registration
              </p>
              <p className="mt-2 text-[12px] leading-5 text-muted">
                Documents can be uploaded from the patient profile.
                Appointments, admissions and billing will link back to this
                record.
              </p>
              <div className="mt-3.5 flex items-center gap-2 rounded-lg bg-brand-50/70 px-3 py-2 text-[11.5px] font-medium text-brand-800">
                <AppIcon name="file" className="h-4 w-4 shrink-0" />
                PDF, JPEG and PNG up to 5 MB
              </div>
            </Card>
          ) : null}
        </aside>
      </div>
    </div>
  );
}

function todayInputValue() {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${today.getFullYear()}-${month}-${day}`;
}
