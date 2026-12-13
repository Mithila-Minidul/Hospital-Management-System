"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppIcon } from "@/components/app-icon";
import { StaffPage } from "@/components/staff/staff-page";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClassName } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input, inputClassName } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppSession } from "@/lib/app-session";
import {
  ApiError,
  createDoctorRequest,
  departmentsRequest,
  doctorRequest,
  updateDoctorRequest,
  type DepartmentSummary,
  type DoctorCreateInput,
  type DoctorUpdateInput,
} from "@/lib/api";
import { clearToken } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { hasAnyPermission } from "@/lib/permissions";
import { getRoleLabel } from "@/lib/user";

type Mode = "create" | "edit";
type LoadState = "loading" | "ready" | "error" | "missing";

type Values = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  gender: string;
  phone: string;
  departmentId: string;
  specialization: string;
  licenseNumber: string;
  consultationFee: string;
  bio: string;
  status: "ACTIVE" | "SUSPENDED";
};

type FieldKey = keyof Values;
type Errors = Partial<Record<FieldKey, string>>;

const EMPTY_VALUES: Values = {
  email: "",
  password: "",
  firstName: "",
  lastName: "",
  gender: "",
  phone: "",
  departmentId: "",
  specialization: "",
  licenseNumber: "",
  consultationFee: "",
  bio: "",
  status: "ACTIVE",
};

const NAME_PATTERN = /^[\p{L}\p{M} .'-]+$/u;
const PHONE_PATTERN = /^\+?[0-9][0-9\s()-]*$/;
const LICENSE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 /.-]*$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(values: Values, mode: Mode): Errors {
  const errors: Errors = {};

  const email = values.email.trim();

  if (!email) {
    errors.email = "Enter the doctor’s work email address.";
  } else if (email.length > 160) {
    errors.email = "Email must be 160 characters or fewer.";
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = "Enter a valid email address.";
  }

  if (mode === "create") {
    if (!values.password) {
      errors.password = "Set a temporary password for the account.";
    } else if (values.password.length < 8) {
      errors.password = "Password must be at least 8 characters.";
    } else if (values.password.length > 72) {
      errors.password = "Password must be 72 characters or fewer.";
    }
  }

  const firstName = values.firstName.trim();

  if (!firstName) {
    errors.firstName = "Enter the doctor’s first name.";
  } else if (firstName.length > 80) {
    errors.firstName = "First name must be 80 characters or fewer.";
  } else if (!NAME_PATTERN.test(firstName)) {
    errors.firstName = "First name contains invalid characters.";
  }

  const lastName = values.lastName.trim();

  if (!lastName) {
    errors.lastName = "Enter the doctor’s last name.";
  } else if (lastName.length > 80) {
    errors.lastName = "Last name must be 80 characters or fewer.";
  } else if (!NAME_PATTERN.test(lastName)) {
    errors.lastName = "Last name contains invalid characters.";
  }

  if (!values.gender) {
    errors.gender = "Select the doctor’s gender.";
  }

  const phone = values.phone.trim();

  if (phone) {
    if (phone.length < 7) {
      errors.phone = "Phone number must be at least 7 characters.";
    } else if (phone.length > 30) {
      errors.phone = "Phone number must be 30 characters or fewer.";
    } else if (!PHONE_PATTERN.test(phone)) {
      errors.phone = "Enter a valid phone number.";
    }
  }

  if (!values.departmentId) {
    errors.departmentId = "Select the doctor’s department.";
  }

  const specialization = values.specialization.trim();

  if (!specialization) {
    errors.specialization = "Enter the doctor’s specialisation.";
  } else if (specialization.length < 2) {
    errors.specialization = "Specialisation must be at least 2 characters.";
  } else if (specialization.length > 120) {
    errors.specialization = "Specialisation must be 120 characters or fewer.";
  }

  const licenseNumber = values.licenseNumber.trim();

  if (!licenseNumber) {
    errors.licenseNumber = "Enter the medical licence number.";
  } else if (licenseNumber.length < 2) {
    errors.licenseNumber = "Licence number must be at least 2 characters.";
  } else if (licenseNumber.length > 60) {
    errors.licenseNumber = "Licence number must be 60 characters or fewer.";
  } else if (!LICENSE_PATTERN.test(licenseNumber)) {
    errors.licenseNumber = "Enter a valid medical licence number.";
  }

  const fee = values.consultationFee.trim();
  if (fee) {
    const amount = Number(fee);
    if (Number.isNaN(amount) || amount < 0) {
      errors.consultationFee = "Enter a valid consultation fee.";
    } else if (amount > 10_000_000) {
      errors.consultationFee = "Consultation fee is too large.";
    }
  }

  if (values.bio.trim().length > 1000) {
    errors.bio = "Profile summary must be 1,000 characters or fewer.";
  }

  return errors;
}

export function DoctorFormPage({
  mode,
  doctorId,
}: {
  mode: Mode;
  doctorId?: string;
}) {
  const router = useRouter();
  const user = useAppSession();
  const canWrite = hasAnyPermission(user.permissions, ["doctors:write"]);

  const [values, setValues] = useState<Values>(EMPTY_VALUES);
  const [departments, setDepartments] = useState<DepartmentSummary[]>([]);
  const [errors, setErrors] = useState<Errors>({});
  const [loadState, setLoadState] = useState<LoadState>(
    mode === "edit" && !doctorId ? "missing" : "loading",
  );
  const [loadKey, setLoadKey] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (mode === "edit" && !doctorId) return;

    let active = true;

    async function load() {
      try {
        const departmentResult = await departmentsRequest();

        if (!active) return;

        setDepartments(departmentResult.items);

        if (mode === "edit" && doctorId) {
          const doctor = await doctorRequest(doctorId);

          if (!active) return;

          setValues({
            email: doctor.email,
            password: "",
            firstName: doctor.firstName ?? "",
            lastName: doctor.lastName ?? "",
            gender: doctor.gender ?? "",
            phone: doctor.phone ?? "",
            departmentId: doctor.department.id,
            specialization: doctor.specialization,
            licenseNumber: doctor.licenseNumber,
            consultationFee:
              doctor.consultationFee > 0 ? String(doctor.consultationFee) : "",
            bio: doctor.bio ?? "",
            status: doctor.status === "SUSPENDED" ? "SUSPENDED" : "ACTIVE",
          });
        }

        setLoadState("ready");
      } catch (error) {
        if (!active) return;

        if (error instanceof ApiError && error.status === 404) {
          setLoadState("missing");
          return;
        }

        setLoadState("error");
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [mode, doctorId, loadKey]);

  if (!canWrite) {
    return (
      <StaffPage
        title={mode === "create" ? "Add doctor" : "Edit doctor"}
        description="Doctor accounts are managed by hospital administration."
        backHref="/staff/doctors"
        backLabel="Doctors"
      >
        <Card className="max-w-[720px] p-6 sm:p-8">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-danger-soft text-danger">
            <AppIcon name="lock" className="h-5 w-5" />
          </span>
          <Badge tone="danger" className="mt-4">
            Access restricted
          </Badge>
          <h2 className="mt-4 text-[22px] font-semibold tracking-[-0.02em] text-ink">
            Doctor administration is not part of your role
          </h2>
          <p className="mt-2 text-[13px] leading-6 text-muted">
            {getRoleLabel(user.role)} accounts can view the doctor directory and
            clinic schedules, but cannot create or change doctor accounts.
            Hospital administration manages the medical team.
          </p>
          <Link
            href="/staff/doctors"
            className={buttonClassName({
              variant: "secondary",
              className: "mt-5 h-9",
            })}
          >
            <AppIcon name="arrowLeft" className="h-4 w-4" />
            Back to doctors
          </Link>
        </Card>
      </StaffPage>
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

    const nextErrors = validate(values, mode);
    const firstInvalid = (Object.keys(nextErrors) as FieldKey[])[0];

    if (firstInvalid) {
      setErrors(nextErrors);
      document.getElementById(firstInvalid)?.focus();
      return;
    }

    setSaving(true);

    try {
      if (mode === "create") {
        const payload: DoctorCreateInput = {
          email: values.email.trim().toLowerCase(),
          password: values.password,
          firstName: values.firstName.trim(),
          lastName: values.lastName.trim(),
          gender: values.gender,
          phone: values.phone.trim() ? values.phone.trim() : null,
          departmentId: values.departmentId,
          specialization: values.specialization.trim(),
          licenseNumber: values.licenseNumber.trim(),
          consultationFee: values.consultationFee.trim()
            ? Number(values.consultationFee)
            : undefined,
          bio: values.bio.trim() ? values.bio.trim() : null,
        };

        const doctor = await createDoctorRequest(payload);
        router.push(`/staff/doctors/${doctor.id}`);
        return;
      }

      const payload: DoctorUpdateInput = {
        email: values.email.trim().toLowerCase(),
        firstName: values.firstName.trim(),
        lastName: values.lastName.trim(),
        gender: values.gender,
        phone: values.phone.trim() ? values.phone.trim() : null,
        departmentId: values.departmentId,
        specialization: values.specialization.trim(),
        licenseNumber: values.licenseNumber.trim(),
        consultationFee: values.consultationFee.trim()
          ? Number(values.consultationFee)
          : 0,
        bio: values.bio.trim() ? values.bio.trim() : null,
        status: values.status,
      };

      await updateDoctorRequest(doctorId!, payload);
      router.push(`/staff/doctors/${doctorId}`);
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
          : "Unable to save the doctor record. Please try again.",
      );
      setSaving(false);
    }
  }

  if (loadState === "loading") {
    return (
      <StaffPage
        title={mode === "create" ? "Add doctor" : "Edit doctor"}
        description="Professional details, department assignment and account access."
        backHref="/staff/doctors"
        backLabel="Doctors"
      >
        <Card className="max-w-[1040px] p-5 sm:p-7" aria-busy="true">
          <div className="grid gap-5 sm:grid-cols-2">
            {Array.from({ length: 8 }).map((_, index) => (
              <div key={index} className="space-y-2">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-10 w-full" />
              </div>
            ))}
          </div>
        </Card>
      </StaffPage>
    );
  }

  if (loadState === "missing") {
    return (
      <StaffPage
        title="Doctor not found"
        description="The doctor record you requested is not available."
        backHref="/staff/doctors"
        backLabel="Doctors"
      >
        <Card className="max-w-[720px] p-6 sm:p-8">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-warning-soft text-warning">
            <AppIcon name="alert" className="h-5 w-5" />
          </span>
          <h2 className="mt-4 text-[22px] font-semibold tracking-[-0.02em] text-ink">
            This doctor record does not exist
          </h2>
          <p className="mt-2 text-[13px] leading-6 text-muted">
            The record may have been removed, or the link is no longer valid.
          </p>
          <Link
            href="/staff/doctors"
            className={buttonClassName({
              variant: "secondary",
              className: "mt-5 h-9",
            })}
          >
            <AppIcon name="arrowLeft" className="h-4 w-4" />
            Back to doctors
          </Link>
        </Card>
      </StaffPage>
    );
  }

  if (loadState === "error") {
    return (
      <StaffPage
        title={mode === "create" ? "Add doctor" : "Edit doctor"}
        description="Professional details, department assignment and account access."
        backHref="/staff/doctors"
        backLabel="Doctors"
      >
        <Card className="max-w-[720px] p-6 sm:p-8">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-danger-soft text-danger">
            <AppIcon name="alert" className="h-5 w-5" />
          </span>
          <h2 className="mt-4 text-[22px] font-semibold tracking-[-0.02em] text-ink">
            We couldn’t prepare this form
          </h2>
          <p className="mt-2 text-[13px] leading-6 text-muted">
            The staff service did not respond. Check your connection and try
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
              href="/staff/doctors"
              className={buttonClassName({
                variant: "secondary",
                className: "h-10",
              })}
            >
              Back to doctors
            </Link>
          </div>
        </Card>
      </StaffPage>
    );
  }

  const title = mode === "create" ? "Add a doctor" : "Edit doctor";
  const description =
    mode === "create"
      ? "Create the doctor’s staff record, sign-in account and department assignment. Clinic blocks can be added from the profile afterwards."
      : "Update professional details, department assignment and account access. Every change is recorded in the audit trail.";

  return (
    <StaffPage
      title={title}
      description={description}
      backHref="/staff/doctors"
      backLabel="Doctors"
      actions={
        <Badge tone="brand" className="h-8 px-3">
          {mode === "create" ? "New doctor" : "Editing"}
        </Badge>
      }
    >
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
        <Card className="overflow-hidden">
          <form onSubmit={handleSubmit} noValidate>
            <fieldset className="min-w-0 border-0 border-b border-line px-5 py-5 sm:px-7">
              <legend className="text-[11px] font-semibold uppercase tracking-[0.12em] text-subtle">
                Account access
              </legend>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field
                  id="email"
                  label="Work email"
                  required
                  error={errors.email}
                  hint={
                    mode === "create"
                      ? "Used as the doctor’s sign-in name."
                      : "Changing this updates the sign-in name."
                  }
                >
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    value={values.email}
                    onChange={(event) =>
                      updateValue("email", event.target.value)
                    }
                    autoComplete="email"
                    maxLength={160}
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={describedBy("email") ?? "email-hint"}
                  />
                </Field>

                {mode === "create" ? (
                  <Field
                    id="password"
                    label="Temporary password"
                    required
                    error={errors.password}
                    hint="At least 8 characters. The doctor signs in with this."
                  >
                    <PasswordInput
                      id="password"
                      name="password"
                      value={values.password}
                      onChange={(event) =>
                        updateValue("password", event.target.value)
                      }
                      autoComplete="new-password"
                      maxLength={72}
                      aria-invalid={Boolean(errors.password)}
                      aria-describedby={
                        describedBy("password") ?? "password-hint"
                      }
                    />
                  </Field>
                ) : (
                  <div className="sm:col-span-1">
                    <Field
                      id="status"
                      label="Account status"
                      hint="Suspending revokes active sessions immediately."
                    >
                      <div className="relative">
                        <select
                          id="status"
                          name="status"
                          value={values.status}
                          onChange={(event) =>
                            setValues((current) => ({
                              ...current,
                              status:
                                event.target.value === "SUSPENDED"
                                  ? "SUSPENDED"
                                  : "ACTIVE",
                            }))
                          }
                          className={cn(inputClassName, "appearance-none pr-9")}
                        >
                          <option value="ACTIVE">Active</option>
                          <option value="SUSPENDED">Suspended</option>
                        </select>
                        <AppIcon
                          name="chevronDown"
                          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle"
                        />
                      </div>
                    </Field>
                  </div>
                )}
              </div>
            </fieldset>

            <fieldset className="min-w-0 border-0 border-b border-line px-5 py-5 sm:px-7">
              <legend className="text-[11px] font-semibold uppercase tracking-[0.12em] text-subtle">
                Personal details
              </legend>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field
                  id="firstName"
                  label="First name"
                  required
                  error={errors.firstName}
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

                <div className="sm:col-span-2">
                  <Field
                    id="gender"
                    label="Gender"
                    required
                    error={errors.gender}
                    hint="Used for the doctor’s Mr. / Ms. title. The clinical title stays “Dr.”."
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
                        <option value="" disabled>
                          Select gender
                        </option>
                        <option value="MALE">Male</option>
                        <option value="FEMALE">Female</option>
                        <option value="OTHER">Other</option>
                      </select>
                      <AppIcon
                        name="chevronDown"
                        className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle"
                      />
                    </div>
                  </Field>
                </div>

                <div className="sm:col-span-2">
                  <Field
                    id="phone"
                    label="Phone number"
                    error={errors.phone}
                    hint="Optional. Used for internal coordination, not shown to patients."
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
                </div>
              </div>
            </fieldset>

            <fieldset className="min-w-0 border-0 px-5 py-5 sm:px-7">
              <legend className="text-[11px] font-semibold uppercase tracking-[0.12em] text-subtle">
                Professional details
              </legend>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field
                  id="departmentId"
                  label="Department"
                  required
                  error={errors.departmentId}
                >
                  <div className="relative">
                    <select
                      id="departmentId"
                      name="departmentId"
                      value={values.departmentId}
                      onChange={(event) =>
                        updateValue("departmentId", event.target.value)
                      }
                      className={cn(
                        inputClassName,
                        "appearance-none pr-9",
                        !values.departmentId && "text-subtle",
                      )}
                      aria-invalid={Boolean(errors.departmentId)}
                      aria-describedby={describedBy("departmentId")}
                    >
                      <option value="">Select department</option>
                      {departments.map((department) => (
                        <option key={department.id} value={department.id}>
                          {department.name}
                        </option>
                      ))}
                    </select>
                    <AppIcon
                      name="chevronDown"
                      className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle"
                    />
                  </div>
                </Field>

                <Field
                  id="specialization"
                  label="Specialisation"
                  required
                  error={errors.specialization}
                  hint="For example Consultant Cardiologist."
                >
                  <Input
                    id="specialization"
                    name="specialization"
                    value={values.specialization}
                    onChange={(event) =>
                      updateValue("specialization", event.target.value)
                    }
                    maxLength={120}
                    aria-invalid={Boolean(errors.specialization)}
                    aria-describedby={
                      describedBy("specialization") ?? "specialization-hint"
                    }
                  />
                </Field>

                <div className="sm:col-span-2">
                  <Field
                    id="licenseNumber"
                    label="Medical licence number"
                    required
                    error={errors.licenseNumber}
                    hint="Must be unique across the hospital."
                  >
                    <Input
                      id="licenseNumber"
                      name="licenseNumber"
                      value={values.licenseNumber}
                      onChange={(event) =>
                        updateValue("licenseNumber", event.target.value)
                      }
                      maxLength={60}
                      aria-invalid={Boolean(errors.licenseNumber)}
                      aria-describedby={
                        describedBy("licenseNumber") ?? "licenseNumber-hint"
                      }
                    />
                  </Field>
                </div>

                <Field
                  id="consultationFee"
                  label="Consultation fee (Rs)"
                  error={errors.consultationFee}
                  hint="Charged on completed appointments for this doctor."
                >
                  <Input
                    id="consultationFee"
                    name="consultationFee"
                    type="number"
                    min={0}
                    step="0.01"
                    inputMode="decimal"
                    value={values.consultationFee}
                    onChange={(event) =>
                      updateValue("consultationFee", event.target.value)
                    }
                    placeholder="0"
                    aria-invalid={Boolean(errors.consultationFee)}
                    aria-describedby={
                      describedBy("consultationFee") ?? "consultationFee-hint"
                    }
                  />
                </Field>

                <div className="sm:col-span-2">
                  <Field
                    id="bio"
                    label="Profile summary"
                    error={errors.bio}
                    hint={`${values.bio.length}/1,000 characters`}
                  >
                    <textarea
                      id="bio"
                      name="bio"
                      value={values.bio}
                      onChange={(event) =>
                        updateValue("bio", event.target.value)
                      }
                      rows={4}
                      maxLength={1000}
                      placeholder="Clinical interests, services offered and professional background."
                      className={cn(
                        inputClassName,
                        "h-auto min-h-[108px] py-2.5 leading-6",
                      )}
                      aria-invalid={Boolean(errors.bio)}
                      aria-describedby={describedBy("bio") ?? "bio-hint"}
                    />
                  </Field>
                </div>
              </div>

              {departments.length === 0 ? (
                <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-warning-soft px-3.5 py-3 text-[12px] leading-5 text-warning">
                  <AppIcon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    No departments are available yet.{" "}
                    <Link
                      href="/staff/departments"
                      className="font-semibold underline decoration-amber-400 underline-offset-2"
                    >
                      Create a department
                    </Link>{" "}
                    before adding a doctor.
                  </span>
                </div>
              ) : null}
            </fieldset>

            {formError ? (
              <div
                role="alert"
                className="mx-5 mb-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-danger-soft px-3.5 py-3 text-[12.5px] leading-5 text-danger sm:mx-7"
              >
                <AppIcon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
                {formError}
              </div>
            ) : null}

            <div className="flex flex-col-reverse gap-2.5 border-t border-line bg-slate-50/60 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7">
              <p className="text-[11px] leading-5 text-subtle">
                <span className="text-danger" aria-hidden="true">
                  *
                </span>{" "}
                Required fields. Account and schedule changes are audit-logged.
              </p>
              <div className="flex flex-col-reverse gap-2.5 sm:flex-row">
                <Link
                  href={
                    mode === "edit" && doctorId
                      ? `/staff/doctors/${doctorId}`
                      : "/staff/doctors"
                  }
                  className={buttonClassName({
                    variant: "secondary",
                    className: "h-10",
                  })}
                >
                  Cancel
                </Link>
                <Button
                  type="submit"
                  disabled={saving || departments.length === 0}
                  className="h-10"
                >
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
                      Add doctor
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

        <aside className="space-y-4">
          <Card className="p-5">
            <div className="flex items-start gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                <AppIcon name="shield" className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[12.5px] font-semibold text-ink">
                  Account security
                </p>
                <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                  Doctor access
                </p>
              </div>
            </div>
            <p className="mt-3 text-[11.5px] leading-5 text-muted">
              Doctor accounts can view patients and their own schedule, but
              cannot add or change doctor records or departments.
            </p>
          </Card>

          <Card className="p-5">
            <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-subtle">
              Before you save
            </p>
            <ul className="mt-3 space-y-2.5">
              {[
                "Confirm the name and medical licence number.",
                "Assign the correct clinical department.",
                "Use a work email the doctor can access.",
              ].map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2 text-[11.5px] leading-5 text-muted"
                >
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
                    <AppIcon name="check" className="h-2.5 w-2.5" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-5">
            <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-subtle">
              After the profile
            </p>
            <p className="mt-2 text-[11.5px] leading-5 text-muted">
              Add recurring clinic blocks from the doctor’s profile to publish
              weekly appointment availability.
            </p>
            <div className="mt-3 flex items-center gap-2 text-[11.5px] font-medium text-brand-700">
              <AppIcon name="calendar" className="h-4 w-4" />
              Monday to Sunday schedule
            </div>
          </Card>
        </aside>
      </div>
    </StaffPage>
  );
}
