"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppIcon } from "@/components/app-icon";
import { ConfirmDialog, Modal } from "@/components/staff/staff-dialog";
import { StaffPage } from "@/components/staff/staff-page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Input, inputClassName } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppSession } from "@/lib/app-session";
import {
  ApiError,
  createDepartmentRequest,
  deleteDepartmentRequest,
  departmentsRequest,
  updateDepartmentRequest,
  type DepartmentSummary,
} from "@/lib/api";
import { clearToken } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { formatNumber, formatShortDate } from "@/lib/format";
import { hasAnyPermission } from "@/lib/permissions";

type Status = "loading" | "ready" | "error";

type EditorState =
  { mode: "create" } | { mode: "edit"; department: DepartmentSummary } | null;

export function DepartmentDirectory() {
  const router = useRouter();
  const user = useAppSession();
  const canWrite = hasAnyPermission(user.permissions, ["doctors:write"]);

  const [departments, setDepartments] = useState<DepartmentSummary[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [reloadKey, setReloadKey] = useState(0);
  const [editor, setEditor] = useState<EditorState>(null);
  const [deleteTarget, setDeleteTarget] = useState<DepartmentSummary | null>(
    null,
  );
  const [deletePending, setDeletePending] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    departmentsRequest()
      .then((result) => {
        if (!active) return;

        setDepartments(result.items);
        setStatus("ready");
      })
      .catch(() => {
        if (active) setStatus("error");
      });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  const totalDoctors = departments.reduce(
    (total, department) => total + department.doctorCount,
    0,
  );
  const totalStaff = departments.reduce(
    (total, department) => total + department.employeeCount,
    0,
  );
  const locations = departments.filter(
    (department) => department.location,
  ).length;

  function handleSaved(saved: DepartmentSummary, mode: "create" | "edit") {
    setDepartments((current) => {
      if (mode === "edit") {
        return current
          .map((department) =>
            department.id === saved.id ? saved : department,
          )
          .sort((left, right) => left.name.localeCompare(right.name));
      }

      return [...current, saved].sort((left, right) =>
        left.name.localeCompare(right.name),
      );
    });
    setEditor(null);
    setNotice(
      mode === "create" ? "Department created." : "Department updated.",
    );
  }

  async function confirmDelete() {
    if (!deleteTarget) return;

    setDeletePending(true);
    setDeleteError(null);

    try {
      await deleteDepartmentRequest(deleteTarget.id);
      setDepartments((current) =>
        current.filter((department) => department.id !== deleteTarget.id),
      );
      setDeleteTarget(null);
      setNotice("Department removed.");
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        clearToken();
        router.replace("/login");
        return;
      }

      setDeleteError(
        caught instanceof ApiError
          ? caught.message
          : "Unable to remove this department. Please try again.",
      );
    } finally {
      setDeletePending(false);
    }
  }

  const actions = (
    <>
      {status === "ready" ? (
        <Badge tone="neutral" className="h-9 px-3 text-[10px]">
          {formatNumber(departments.length)}{" "}
          {departments.length === 1 ? "department" : "departments"}
        </Badge>
      ) : null}
      {canWrite ? (
        <Button
          onClick={() => setEditor({ mode: "create" })}
          className="h-9 px-3.5"
        >
          <AppIcon name="plus" className="h-4 w-4" />
          New department
        </Button>
      ) : (
        <Badge tone="neutral" className="h-8 px-3 text-[9px]">
          Read-only access
        </Badge>
      )}
    </>
  );

  return (
    <StaffPage
      title="Departments"
      description="Clinical units that group doctors and staff. Keep locations and contact details current so the hospital directory stays accurate."
      actions={actions}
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

      {status === "loading" ? (
        <DepartmentSkeleton />
      ) : status === "error" ? (
        <Card className="p-5 sm:p-6">
          <EmptyState
            icon={<AppIcon name="alert" className="h-5 w-5" />}
            title="We couldn’t load the departments"
            description="The staff service did not respond. Check that the backend is running, then try again."
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setStatus("loading");
                  setReloadKey((key) => key + 1);
                }}
              >
                Try again
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <SummaryTile
              icon="building"
              label="Departments"
              value={formatNumber(departments.length)}
              detail="Clinical units on record"
            />
            <SummaryTile
              icon="doctor"
              label="Doctors assigned"
              value={formatNumber(totalDoctors)}
              detail="Across all departments"
            />
            <SummaryTile
              icon="staff"
              label="Locations set"
              value={`${formatNumber(locations)}/${formatNumber(departments.length)}`}
              detail={
                totalStaff > 0
                  ? `${totalStaff} other staff assigned`
                  : "Add a location for each unit"
              }
            />
          </div>

          {departments.length === 0 ? (
            <Card className="mt-5 p-5 sm:p-6">
              <EmptyState
                icon={<AppIcon name="building" className="h-5 w-5" />}
                title="No departments have been created yet"
                description="Create the hospital’s clinical units before adding doctors or building schedules."
                action={
                  canWrite ? (
                    <Button onClick={() => setEditor({ mode: "create" })}>
                      <AppIcon name="plus" className="h-4 w-4" />
                      New department
                    </Button>
                  ) : null
                }
              />
            </Card>
          ) : (
            <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {departments.map((department) => (
                <Card
                  key={department.id}
                  className="group flex h-full flex-col overflow-hidden transition-shadow duration-200 hover:shadow-[0_18px_40px_-30px_rgba(7,31,54,0.3)]"
                >
                  <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
                        <AppIcon name="building" className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <h2 className="truncate text-[14px] font-semibold text-ink">
                          {department.name}
                        </h2>
                        <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                          {department.doctorCount}{" "}
                          {department.doctorCount === 1 ? "doctor" : "doctors"}
                          {department.employeeCount > 0
                            ? ` · ${department.employeeCount} staff`
                            : ""}
                        </p>
                      </div>
                    </div>

                    {canWrite ? (
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setEditor({ mode: "edit", department })
                          }
                          aria-label={`Edit ${department.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-md text-subtle transition-colors hover:bg-slate-100 hover:text-ink"
                        >
                          <AppIcon name="edit" className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError(null);
                            setDeleteTarget(department);
                          }}
                          aria-label={`Remove ${department.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-md text-subtle transition-colors hover:bg-danger-soft hover:text-danger"
                        >
                          <AppIcon name="trash" className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : null}
                  </div>

                  <div className="flex flex-1 flex-col px-5 py-4">
                    <p className="line-clamp-3 min-h-[60px] text-[12px] leading-5 text-muted">
                      {department.description ?? "No description provided."}
                    </p>

                    <dl className="mt-4 space-y-2">
                      <div className="flex items-center gap-2 text-[11.5px]">
                        <AppIcon
                          name="building"
                          className="h-3.5 w-3.5 shrink-0 text-subtle"
                        />
                        <dt className="sr-only">Location</dt>
                        <dd className="min-w-0 truncate text-muted">
                          {department.location ?? "Location not set"}
                        </dd>
                      </div>
                      <div className="flex items-center gap-2 text-[11.5px]">
                        <AppIcon
                          name="phone"
                          className="h-3.5 w-3.5 shrink-0 text-subtle"
                        />
                        <dt className="sr-only">Phone</dt>
                        <dd className="min-w-0 truncate">
                          {department.phone ? (
                            <a
                              href={`tel:${department.phone.replace(/[^\d+]/g, "")}`}
                              className="text-muted transition-colors hover:text-brand-700"
                            >
                              {department.phone}
                            </a>
                          ) : (
                            <span className="text-muted">Phone not set</span>
                          )}
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3.5">
                      <Link
                        href={`/staff/doctors?departmentId=${department.id}`}
                        className="inline-flex items-center gap-1 text-[11.5px] font-medium text-brand-700 transition-colors hover:text-brand-800"
                      >
                        View doctors
                        <AppIcon name="arrowRight" className="h-3.5 w-3.5" />
                      </Link>
                      <span className="text-[10px] text-subtle">
                        Updated {formatShortDate(department.updatedAt)}
                      </span>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      {editor ? (
        <DepartmentEditor
          key={
            editor.mode === "edit" ? `edit-${editor.department.id}` : "create"
          }
          department={editor.mode === "edit" ? editor.department : undefined}
          onClose={() => setEditor(null)}
          onSaved={handleSaved}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove department?"
        description={
          <>
            <strong className="font-semibold text-ink">
              {deleteTarget?.name}
            </strong>{" "}
            will be removed from the hospital directory. Departments with
            doctors or staff assigned cannot be removed — move them to another
            unit first.
          </>
        }
        confirmLabel="Remove department"
        onConfirm={() => void confirmDelete()}
        onClose={() => {
          if (!deletePending) setDeleteTarget(null);
        }}
        pending={deletePending}
        error={deleteError}
      />
    </StaffPage>
  );
}

function DepartmentEditor({
  department,
  onClose,
  onSaved,
}: {
  department?: DepartmentSummary;
  onClose: () => void;
  onSaved: (department: DepartmentSummary, mode: "create" | "edit") => void;
}) {
  const router = useRouter();
  const mode = department ? "edit" : "create";

  const [name, setName] = useState(department?.name ?? "");
  const [description, setDescription] = useState(department?.description ?? "");
  const [location, setLocation] = useState(department?.location ?? "");
  const [phone, setPhone] = useState(department?.phone ?? "");
  const [errors, setErrors] = useState<{
    name?: string;
    description?: string;
    location?: string;
    phone?: string;
  }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const nextErrors: typeof errors = {};
    const cleanName = name.trim().replace(/\s+/g, " ");
    const cleanDescription = description.trim();
    const cleanLocation = location.trim();
    const cleanPhone = phone.trim();

    if (!cleanName) {
      nextErrors.name = "Enter the department name.";
    } else if (cleanName.length < 2) {
      nextErrors.name = "Department name must be at least 2 characters.";
    } else if (cleanName.length > 80) {
      nextErrors.name = "Department name must be 80 characters or fewer.";
    } else if (!/^[\p{L}\p{M}0-9 &.,'()/-]+$/u.test(cleanName)) {
      nextErrors.name = "Department name contains invalid characters.";
    }

    if (cleanDescription.length > 500) {
      nextErrors.description = "Description must be 500 characters or fewer.";
    }

    if (cleanLocation.length > 160) {
      nextErrors.location = "Location must be 160 characters or fewer.";
    }

    if (cleanPhone) {
      if (cleanPhone.length < 7) {
        nextErrors.phone = "Phone number must be at least 7 characters.";
      } else if (cleanPhone.length > 30) {
        nextErrors.phone = "Phone number must be 30 characters or fewer.";
      } else if (!/^\+?[0-9][0-9\s()-]*$/.test(cleanPhone)) {
        nextErrors.phone = "Enter a valid department phone number.";
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      const firstInvalid = Object.keys(nextErrors)[0];
      document.getElementById(`department-${firstInvalid}`)?.focus();
      return;
    }

    setSaving(true);

    try {
      const payload = {
        name: cleanName,
        description: cleanDescription ? cleanDescription : null,
        location: cleanLocation ? cleanLocation : null,
        phone: cleanPhone ? cleanPhone : null,
      };

      const saved = department
        ? await updateDepartmentRequest(department.id, payload)
        : await createDepartmentRequest({
            name: cleanName,
            description: payload.description,
            location: payload.location,
            phone: payload.phone,
          });

      onSaved(saved, mode);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        clearToken();
        router.replace("/login");
        return;
      }

      setFormError(
        caught instanceof ApiError
          ? caught.message
          : "Unable to save this department. Please try again.",
      );
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={department ? "Edit department" : "New department"}
      description={
        department
          ? "Update the clinical unit’s directory details."
          : "Add a clinical unit to group doctors and plan schedules."
      }
      footer={
        <>
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={saving}
            className="h-9"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="department-form"
            disabled={saving}
            className="h-9"
          >
            {saving ? (
              <>
                <span
                  className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white"
                  aria-hidden="true"
                />
                Saving…
              </>
            ) : (
              <>
                <AppIcon name="check" className="h-4 w-4" />
                {department ? "Save changes" : "Create department"}
              </>
            )}
          </Button>
        </>
      }
    >
      <form id="department-form" onSubmit={handleSubmit} noValidate>
        <div className="grid gap-4">
          <Field
            id="department-name"
            label="Department name"
            required
            error={errors.name}
            hint="For example Cardiology or General Medicine."
          >
            <Input
              id="department-name"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setErrors((current) => ({ ...current, name: undefined }));
                setFormError(null);
              }}
              maxLength={80}
              autoComplete="off"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={
                errors.name ? "department-name-error" : "department-name-hint"
              }
            />
          </Field>

          <Field
            id="department-description"
            label="Description"
            error={errors.description}
            hint={`${description.length}/500 characters`}
          >
            <textarea
              id="department-description"
              value={description}
              onChange={(event) => {
                setDescription(event.target.value);
                setErrors((current) => ({
                  ...current,
                  description: undefined,
                }));
                setFormError(null);
              }}
              rows={3}
              maxLength={500}
              placeholder="Services, patient group and clinical focus."
              className={cn(
                inputClassName,
                "h-auto min-h-[88px] py-2.5 leading-6",
              )}
              aria-invalid={Boolean(errors.description)}
              aria-describedby={
                errors.description
                  ? "department-description-error"
                  : "department-description-hint"
              }
            />
          </Field>

          <Field
            id="department-location"
            label="Location"
            error={errors.location}
            hint="Building, level or room, for example Level 3 · Heart Centre."
          >
            <Input
              id="department-location"
              value={location}
              onChange={(event) => {
                setLocation(event.target.value);
                setErrors((current) => ({ ...current, location: undefined }));
                setFormError(null);
              }}
              maxLength={160}
              autoComplete="off"
              aria-invalid={Boolean(errors.location)}
              aria-describedby={
                errors.location
                  ? "department-location-error"
                  : "department-location-hint"
              }
            />
          </Field>

          <Field
            id="department-phone"
            label="Department phone"
            error={errors.phone}
            hint="Optional internal or external reachable number."
          >
            <Input
              id="department-phone"
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(event) => {
                setPhone(event.target.value);
                setErrors((current) => ({ ...current, phone: undefined }));
                setFormError(null);
              }}
              maxLength={30}
              autoComplete="off"
              aria-invalid={Boolean(errors.phone)}
              aria-describedby={
                errors.phone
                  ? "department-phone-error"
                  : "department-phone-hint"
              }
            />
          </Field>
        </div>

        {formError ? (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-danger-soft px-3.5 py-3 text-[12px] leading-5 text-danger"
          >
            <AppIcon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
            {formError}
          </div>
        ) : null}

        <p className="mt-4 text-[11px] leading-5 text-subtle">
          Departments with doctors or staff assigned cannot be removed. Move
          staff to another unit before deleting.
        </p>
      </form>
    </Modal>
  );
}

function SummaryTile({
  icon,
  label,
  value,
  detail,
}: {
  icon: "building" | "doctor" | "staff";
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <Card className="flex items-center gap-3.5 p-4">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
        <AppIcon name={icon} className="h-[18px] w-[18px]" />
      </span>
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
          {label}
        </p>
        <p className="mt-0.5 text-[20px] font-semibold leading-none tracking-[-0.03em] text-ink">
          {value}
        </p>
        <p className="mt-1 truncate text-[10.5px] text-muted">{detail}</p>
      </div>
    </Card>
  );
}

function DepartmentSkeleton() {
  return (
    <div aria-busy="true">
      <div className="grid gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <Card key={index} className="flex items-center gap-3.5 p-4">
            <Skeleton className="h-10 w-10 rounded-lg" />
            <div className="space-y-2">
              <Skeleton className="h-2.5 w-20" />
              <Skeleton className="h-5 w-12" />
            </div>
          </Card>
        ))}
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <Card key={index} className="p-5">
            <div className="flex items-center gap-3">
              <Skeleton className="h-9 w-9 rounded-lg" />
              <div className="space-y-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-2.5 w-20" />
              </div>
            </div>
            <Skeleton className="mt-4 h-3 w-full" />
            <Skeleton className="mt-2 h-3 w-4/5" />
            <Skeleton className="mt-5 h-3 w-36" />
            <Skeleton className="mt-2 h-3 w-28" />
          </Card>
        ))}
      </div>
    </div>
  );
}
