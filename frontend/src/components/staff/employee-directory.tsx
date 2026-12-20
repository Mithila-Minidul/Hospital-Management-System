"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AppIcon } from "@/components/app-icon";
import { Modal } from "@/components/staff/staff-dialog";
import { StaffPage } from "@/components/staff/staff-page";
import { Avatar } from "@/components/ui/avatar";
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
  createStaffEmployeeRequest,
  departmentsRequest,
  staffEmployeesRequest,
  updateStaffEmployeeRequest,
  type CreateStaffEmployeeInput,
  type DepartmentSummary,
  type StaffEmployee,
  type StaffEmployeeRole,
  type StaffEmployeeStatus,
} from "@/lib/api";
import { clearToken } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { hasAnyPermission } from "@/lib/permissions";
import { getRoleLabel } from "@/lib/user";

type Status = "loading" | "ready" | "error";

const ROLE_OPTIONS: { value: StaffEmployeeRole; label: string }[] = [
  { value: "NURSE", label: "Nurse" },
  { value: "RECEPTIONIST", label: "Receptionist" },
  { value: "LAB", label: "Laboratory staff" },
  { value: "PHARMACIST", label: "Pharmacist" },
  { value: "ACCOUNTANT", label: "Accountant" },
];

const GENDERS = [
  { value: "MALE", label: "Male" },
  { value: "FEMALE", label: "Female" },
  { value: "OTHER", label: "Other" },
];

const STATUS_OPTIONS: { value: StaffEmployeeStatus; label: string }[] = [
  { value: "ACTIVE", label: "Active" },
  { value: "PENDING", label: "Pending approval" },
  { value: "SUSPENDED", label: "Suspended" },
];

const STATUS_TONE: Record<string, "success" | "warning" | "danger" | "neutral"> =
  {
    ACTIVE: "success",
    PENDING: "warning",
    SUSPENDED: "danger",
  };

type EditorState =
  | { mode: "create" }
  | { mode: "edit"; employee: StaffEmployee }
  | null;

type FormValues = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  gender: string;
  role: StaffEmployeeRole;
  departmentId: string;
  designation: string;
  status: StaffEmployeeStatus;
};

const EMPTY_FORM: FormValues = {
  email: "",
  password: "",
  firstName: "",
  lastName: "",
  gender: "FEMALE",
  role: "NURSE",
  departmentId: "",
  designation: "",
  status: "ACTIVE",
};

export function EmployeeDirectory() {
  const router = useRouter();
  const user = useAppSession();
  const canManage = hasAnyPermission(user.permissions, ["staff:manage"]);

  const [employees, setEmployees] = useState<StaffEmployee[]>([]);
  const [total, setTotal] = useState(0);
  const [departments, setDepartments] = useState<DepartmentSummary[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [reloadKey, setReloadKey] = useState(0);

  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  const [totalPages, setTotalPages] = useState(1);

  const [editor, setEditor] = useState<EditorState>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    departmentsRequest()
      .then((result) => {
        if (active) setDepartments(result.items);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    staffEmployeesRequest({
      page,
      pageSize,
      search: search.trim() || undefined,
      departmentId: departmentFilter || undefined,
      role: roleFilter || undefined,
      status: (statusFilter || undefined) as StaffEmployeeStatus | undefined,
    })
      .then((result) => {
        if (!active) return;
        setEmployees(result.items);
        setTotal(result.meta.total);
        setTotalPages(Math.max(1, result.meta.totalPages));
        setStatus("ready");
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof ApiError && error.status === 401) {
          clearToken();
          router.replace("/login");
          return;
        }
        setStatus("error");
      });

    return () => {
      active = false;
    };
  }, [reloadKey, page, pageSize, search, departmentFilter, roleFilter, statusFilter, router]);

  function reload() {
    setStatus("loading");
    setReloadKey((key) => key + 1);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor) return;

    const form = new FormData(event.currentTarget);
    const values: FormValues = {
      email: String(form.get("email") ?? "").trim(),
      password: String(form.get("password") ?? ""),
      firstName: String(form.get("firstName") ?? "").trim(),
      lastName: String(form.get("lastName") ?? "").trim(),
      gender: String(form.get("gender") ?? "FEMALE"),
      role: (String(form.get("role") ?? "NURSE") as StaffEmployeeRole),
      departmentId: String(form.get("departmentId") ?? ""),
      designation: String(form.get("designation") ?? "").trim(),
      status: (String(form.get("status") ?? "ACTIVE") as StaffEmployeeStatus),
    };

    if (!values.email || !values.firstName || !values.lastName) {
      setFormError("First name, last name and work email are required.");
      return;
    }
    if (!values.departmentId) {
      setFormError("Select a department.");
      return;
    }
    if (values.designation.length < 2) {
      setFormError("Enter a designation for this employee.");
      return;
    }
    if (editor.mode === "create" && values.password.length < 8) {
      setFormError("Password must be at least 8 characters.");
      return;
    }

    setSaving(true);
    setFormError(null);

    try {
      if (editor.mode === "create") {
        const input: CreateStaffEmployeeInput = {
          email: values.email,
          password: values.password,
          firstName: values.firstName,
          lastName: values.lastName,
          gender: values.gender as CreateStaffEmployeeInput["gender"],
          role: values.role,
          departmentId: values.departmentId,
          designation: values.designation,
        };
        await createStaffEmployeeRequest(input);
        setNotice("Employee registered and can sign in with the new account.");
      } else {
        await updateStaffEmployeeRequest(editor.employee.id, {
          email: values.email,
          firstName: values.firstName,
          lastName: values.lastName,
          gender: values.gender as CreateStaffEmployeeInput["gender"],
          role: values.role,
          departmentId: values.departmentId,
          designation: values.designation,
          status: values.status,
        });
        setNotice("Employee record updated.");
      }

      setEditor(null);
      reload();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        clearToken();
        router.replace("/login");
        return;
      }
      setFormError(
        error instanceof ApiError
          ? error.message
          : "Unable to save the employee. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  function openEditor(state: EditorState) {
    setFormError(null);
    setEditor(state);
  }

  const actions = (
    <>
      {status === "ready" ? (
        <Badge tone="neutral" className="h-9 px-3 text-[10px]">
          {formatNumber(total)} {total === 1 ? "employee" : "employees"}
        </Badge>
      ) : null}
      {canManage ? (
        <Button onClick={() => openEditor({ mode: "create" })} className="h-9 px-3.5">
          <AppIcon name="plus" className="h-4 w-4" />
          Register employee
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
      title="Employees"
      description="Register non-clinical and nursing staff accounts, assign departments and maintain designations. Doctor profiles stay under Doctors."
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

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))_auto]">
          <div className="relative">
            <AppIcon
              name="search"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle"
            />
            <Input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search name, email or designation"
              className="pl-9"
              aria-label="Search employees"
            />
          </div>
          <select
            value={departmentFilter}
            onChange={(event) => {
              setDepartmentFilter(event.target.value);
              setPage(1);
            }}
            className={inputClassName}
            aria-label="Filter by department"
          >
            <option value="">All departments</option>
            {departments.map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
          </select>
          <select
            value={roleFilter}
            onChange={(event) => {
              setRoleFilter(event.target.value);
              setPage(1);
            }}
            className={inputClassName}
            aria-label="Filter by role"
          >
            <option value="">All roles</option>
            {ROLE_OPTIONS.map((role) => (
              <option key={role.value} value={role.value}>
                {role.label}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setPage(1);
            }}
            className={inputClassName}
            aria-label="Filter by status"
          >
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <select
            value={String(pageSize)}
            onChange={(event) => {
              setPageSize(Number(event.target.value));
              setPage(1);
            }}
            className={inputClassName}
            aria-label="Rows per page"
          >
            <option value="12">12 per page</option>
            <option value="24">24 per page</option>
            <option value="50">50 per page</option>
          </select>
        </div>
      </Card>

      {status === "loading" ? (
        <EmployeeSkeleton />
      ) : status === "error" ? (
        <Card className="mt-5 p-5 sm:p-6">
          <EmptyState
            icon={<AppIcon name="alert" className="h-5 w-5" />}
            title="We could not load employees"
            description="The staff service did not respond. Check that the backend is running, then try again."
            action={
              <Button variant="secondary" onClick={reload}>
                Try again
              </Button>
            }
          />
        </Card>
      ) : employees.length === 0 ? (
        <Card className="mt-5 p-5 sm:p-6">
          <EmptyState
            icon={<AppIcon name="staff" className="h-5 w-5" />}
            title="No employees found"
            description="Register staff members to start tracking attendance, leave and department rosters."
            action={
              canManage ? (
                <Button onClick={() => openEditor({ mode: "create" })}>
                  <AppIcon name="plus" className="h-4 w-4" />
                  Register employee
                </Button>
              ) : null
            }
          />
        </Card>
      ) : (
        <Card className="mt-5 overflow-hidden">
          <div className="hidden grid-cols-[minmax(0,2fr)_minmax(0,1.1fr)_minmax(0,1.1fr)_minmax(0,1fr)_120px] gap-4 border-b border-line bg-slate-50/70 px-5 py-2.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle lg:grid">
            <span>Employee</span>
            <span>Role &amp; designation</span>
            <span>Department</span>
            <span>Status</span>
            <span className="text-right">Action</span>
          </div>
          <ul className="divide-y divide-line">
            {employees.map((employee) => (
              <li
                key={employee.id}
                className="grid gap-3 px-5 py-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1.1fr)_minmax(0,1.1fr)_minmax(0,1fr)_120px] lg:items-center lg:gap-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={employee.fullName} src={employee.avatarUrl} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-ink">
                      {employee.fullName}
                    </p>
                    <p className="mt-0.5 truncate text-[11.5px] text-muted">
                      {employee.email}
                    </p>
                  </div>
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[12px] font-medium text-ink">
                    {getRoleLabel(employee.role)}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-muted">
                    {employee.designation}
                  </p>
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[12px] text-ink">
                    {employee.department.name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted">
                    {employee.attendanceCount} attendance · {employee.leaveCount} leave
                  </p>
                </div>
                <div>
                  <Badge
                    tone={STATUS_TONE[employee.status] ?? "neutral"}
                    className="text-[9px]"
                  >
                    {STATUS_OPTIONS.find((option) => option.value === employee.status)
                      ?.label ?? employee.status}
                  </Badge>
                </div>
                <div className="flex lg:justify-end">
                  {canManage ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => openEditor({ mode: "edit", employee })}
                      className="h-8"
                    >
                      <AppIcon name="edit" className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                  ) : (
                    <span className="text-[11px] text-subtle">View only</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3 text-[11.5px] text-muted">
            <span>
              Page {page} of {totalPages} · {formatNumber(total)} employees
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                className="h-8"
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((current) => current + 1)}
                className="h-8"
              >
                Next
              </Button>
            </div>
          </div>
        </Card>
      )}

      <Modal
        open={Boolean(editor)}
        onClose={() => {
          if (!saving) setEditor(null);
        }}
        title={editor?.mode === "edit" ? "Edit employee" : "Register employee"}
        description={
          editor?.mode === "edit"
            ? "Update the staff account, role and department assignment."
            : "Create a staff account with a role and department assignment."
        }
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setEditor(null)}
              disabled={saving}
              className="h-9"
            >
              Cancel
            </Button>
            <Button type="submit" form="employee-form" disabled={saving} className="h-9">
              {saving ? (
                <>
                  <span
                    className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white"
                    aria-hidden="true"
                  />
                  Saving…
                </>
              ) : editor?.mode === "edit" ? (
                "Save changes"
              ) : (
                "Register employee"
              )}
            </Button>
          </>
        }
      >
        {editor ? (
          <form id="employee-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
            {formError ? (
              <p
                role="alert"
                className="rounded-lg border border-red-200 bg-danger-soft px-3.5 py-2.5 text-[12px] leading-5 text-danger"
              >
                {formError}
              </p>
            ) : null}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="employee-first-name" label="First name" required>
                <Input
                  id="employee-first-name"
                  name="firstName"
                  defaultValue={editor.mode === "edit" ? editor.employee.firstName ?? "" : EMPTY_FORM.firstName}
                  maxLength={80}
                  required
                />
              </Field>
              <Field id="employee-last-name" label="Last name" required>
                <Input
                  id="employee-last-name"
                  name="lastName"
                  defaultValue={editor.mode === "edit" ? editor.employee.lastName ?? "" : EMPTY_FORM.lastName}
                  maxLength={80}
                  required
                />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="employee-email" label="Work email" required>
                <Input
                  id="employee-email"
                  name="email"
                  type="email"
                  defaultValue={editor.mode === "edit" ? editor.employee.email : EMPTY_FORM.email}
                  maxLength={160}
                  required
                />
              </Field>
              <Field id="employee-gender" label="Gender">
                <select
                  id="employee-gender"
                  name="gender"
                  defaultValue={
                    editor.mode === "edit"
                      ? editor.employee.gender ?? "FEMALE"
                      : EMPTY_FORM.gender
                  }
                  className={inputClassName}
                >
                  {GENDERS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            {editor.mode === "create" ? (
              <Field id="employee-password" label="Temporary password" required hint="At least 8 characters. Share it securely with the employee.">
                <Input
                  id="employee-password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={72}
                  required
                />
              </Field>
            ) : null}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="employee-role" label="Role" required>
                <select
                  id="employee-role"
                  name="role"
                  defaultValue={editor.mode === "edit" ? editor.employee.role : EMPTY_FORM.role}
                  className={inputClassName}
                >
                  {ROLE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field id="employee-department" label="Department" required>
                <select
                  id="employee-department"
                  name="departmentId"
                  defaultValue={
                    editor.mode === "edit"
                      ? editor.employee.department.id
                      : EMPTY_FORM.departmentId
                  }
                  className={cn(inputClassName, "appearance-none")}
                  required
                >
                  <option value="">Select department</option>
                  {departments.map((department) => (
                    <option key={department.id} value={department.id}>
                      {department.name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field id="employee-designation" label="Designation" required hint="For example Senior Staff Nurse.">
              <Input
                id="employee-designation"
                name="designation"
                defaultValue={editor.mode === "edit" ? editor.employee.designation : EMPTY_FORM.designation}
                maxLength={120}
                required
              />
            </Field>
            {editor.mode === "edit" ? (
              <Field id="employee-status" label="Account status">
                <select
                  id="employee-status"
                  name="status"
                  defaultValue={editor.employee.status}
                  className={inputClassName}
                >
                  {STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </Field>
            ) : null}
          </form>
        ) : null}
      </Modal>
    </StaffPage>
  );
}

function EmployeeSkeleton() {
  return (
    <Card className="mt-5 overflow-hidden" aria-busy="true">
      <div className="border-b border-line px-5 py-4">
        <Skeleton className="h-4 w-40" />
      </div>
      <div className="divide-y divide-line">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="flex items-center gap-4 px-5 py-4">
            <Skeleton className="h-8 w-8 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-44" />
              <Skeleton className="h-3 w-56" />
            </div>
            <Skeleton className="h-6 w-20" />
          </div>
        ))}
      </div>
    </Card>
  );
}
