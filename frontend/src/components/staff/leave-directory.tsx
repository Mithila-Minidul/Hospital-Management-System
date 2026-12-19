"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AppIcon } from "@/components/app-icon";
import { Modal } from "@/components/staff/staff-dialog";
import { StaffPage } from "@/components/staff/staff-page";
import {
  formatDateKeyLabel,
  leaveTone,
  localDateKey,
} from "@/components/staff/staff-utils";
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
  createStaffLeaveRequest,
  staffEmployeesRequest,
  staffLeavesRequest,
  updateStaffLeaveRequest,
  type LeaveStatus,
  type StaffEmployee,
  type StaffLeave,
} from "@/lib/api";
import { clearToken } from "@/lib/auth";
import { formatNumber } from "@/lib/format";
import { hasAnyPermission } from "@/lib/permissions";

type Status = "loading" | "ready" | "error";

const LEAVE_STATUS_OPTIONS: { value: LeaveStatus; label: string }[] = [
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
];

type EditorState =
  | { mode: "create" }
  | { mode: "edit"; leave: StaffLeave }
  | null;

export function LeaveDirectory() {
  const router = useRouter();
  const user = useAppSession();
  const canManage = hasAnyPermission(user.permissions, ["staff:manage"]);

  const [leaves, setLeaves] = useState<StaffLeave[]>([]);
  const [employees, setEmployees] = useState<StaffEmployee[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [reloadKey, setReloadKey] = useState(0);

  const [search, setSearch] = useState("");
  const [employeeFilter, setEmployeeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [editor, setEditor] = useState<EditorState>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionPendingId, setActionPendingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    staffEmployeesRequest({ pageSize: 100 })
      .then((result) => {
        if (active) setEmployees(result.items);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    staffLeavesRequest({
      page,
      pageSize: 15,
      search: search.trim() || undefined,
      employeeId: employeeFilter || undefined,
      status: (statusFilter || undefined) as LeaveStatus | undefined,
    })
      .then((result) => {
        if (!active) return;
        setLeaves(result.items);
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
  }, [reloadKey, page, search, employeeFilter, statusFilter, router]);

  function reload() {
    setStatus("loading");
    setReloadKey((key) => key + 1);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor) return;

    const form = new FormData(event.currentTarget);
    const employeeId = String(form.get("employeeId") ?? "");
    const startDate = String(form.get("startDate") ?? "");
    const endDate = String(form.get("endDate") ?? "");
    const reason = String(form.get("reason") ?? "").trim();
    const statusValue = String(form.get("status") ?? "PENDING") as LeaveStatus;

    if (editor.mode === "create" && !employeeId) {
      setFormError("Select an employee.");
      return;
    }
    if (!startDate || !endDate) {
      setFormError("Start and end dates are required.");
      return;
    }
    if (endDate < startDate) {
      setFormError("End date must be on or after the start date.");
      return;
    }
    if (reason.length < 2) {
      setFormError("Enter a reason for the leave.");
      return;
    }

    setSaving(true);
    setFormError(null);

    try {
      if (editor.mode === "create") {
        await createStaffLeaveRequest({
          employeeId,
          startDate,
          endDate,
          reason,
          status: statusValue,
        });
        setNotice("Leave record created.");
      } else {
        await updateStaffLeaveRequest(editor.leave.id, {
          startDate,
          endDate,
          reason,
          status: statusValue,
        });
        setNotice("Leave record updated.");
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
          : "Unable to save the leave record. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function decide(leave: StaffLeave, next: "APPROVED" | "REJECTED") {
    setActionPendingId(leave.id);
    setActionError(null);

    try {
      await updateStaffLeaveRequest(leave.id, { status: next });
      setNotice(next === "APPROVED" ? "Leave approved." : "Leave rejected.");
      reload();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        clearToken();
        router.replace("/login");
        return;
      }
      setActionError(
        error instanceof ApiError
          ? error.message
          : "Unable to update the leave status. Please try again.",
      );
    } finally {
      setActionPendingId(null);
    }
  }

  const actions = (
    <>
      {status === "ready" ? (
        <Badge tone="neutral" className="h-9 px-3 text-[10px]">
          {formatNumber(total)} {total === 1 ? "record" : "records"}
        </Badge>
      ) : null}
      {canManage ? (
        <Button onClick={() => setEditor({ mode: "create" })} className="h-9 px-3.5">
          <AppIcon name="plus" className="h-4 w-4" />
          Add leave record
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
      title="Leave records"
      description="Review staff leave requests, approve or reject pending requests and keep a complete leave history for each employee."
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

      {actionError ? (
        <div
          role="alert"
          className="mb-4 flex items-center gap-2.5 rounded-lg border border-red-200 bg-danger-soft px-3.5 py-2.5 text-[12.5px] font-medium text-danger"
        >
          <AppIcon name="alert" className="h-4 w-4 shrink-0" />
          <span className="flex-1">{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label="Dismiss error"
            className="flex h-6 w-6 items-center justify-center rounded-md text-danger/70 transition-colors hover:bg-red-100"
          >
            <AppIcon name="close" className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)]">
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
              placeholder="Search employee or reason"
              className="pl-9"
              aria-label="Search leave records"
            />
          </div>
          <select
            value={employeeFilter}
            onChange={(event) => {
              setEmployeeFilter(event.target.value);
              setPage(1);
            }}
            className={inputClassName}
            aria-label="Filter by employee"
          >
            <option value="">All employees</option>
            {employees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.fullName}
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
            aria-label="Filter by leave status"
          >
            <option value="">All statuses</option>
            {LEAVE_STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {status === "loading" ? (
        <LeaveSkeleton />
      ) : status === "error" ? (
        <Card className="mt-5 p-5 sm:p-6">
          <EmptyState
            icon={<AppIcon name="alert" className="h-5 w-5" />}
            title="We could not load leave records"
            description="The staff service did not respond. Check that the backend is running, then try again."
            action={
              <Button variant="secondary" onClick={reload}>
                Try again
              </Button>
            }
          />
        </Card>
      ) : leaves.length === 0 ? (
        <Card className="mt-5 p-5 sm:p-6">
          <EmptyState
            icon={<AppIcon name="calendar" className="h-5 w-5" />}
            title="No leave records found"
            description="Staff can request leave from their profile page, or administrators can record leave here."
            action={
              canManage ? (
                <Button onClick={() => setEditor({ mode: "create" })}>
                  <AppIcon name="plus" className="h-4 w-4" />
                  Add leave record
                </Button>
              ) : null
            }
          />
        </Card>
      ) : (
        <Card className="mt-5 overflow-hidden">
          <div className="hidden grid-cols-[minmax(0,1.5fr)_minmax(0,1.1fr)_minmax(0,1.5fr)_110px_210px] gap-4 border-b border-line bg-slate-50/70 px-5 py-2.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle lg:grid">
            <span>Employee</span>
            <span>Dates</span>
            <span>Reason</span>
            <span>Status</span>
            <span className="text-right">Action</span>
          </div>
          <ul className="divide-y divide-line">
            {leaves.map((leave) => (
              <li
                key={leave.id}
                className="grid gap-2 px-5 py-3.5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1.1fr)_minmax(0,1.5fr)_110px_210px] lg:items-center lg:gap-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar
                    name={leave.employee.fullName}
                    src={leave.employee.avatarUrl}
                    size="xs"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-semibold text-ink">
                      {leave.employee.fullName}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-muted">
                      {leave.employee.designation} · {leave.employee.department.name}
                    </p>
                  </div>
                </div>
                <div className="text-[11.5px] text-ink">
                  <p>
                    {formatDateKeyLabel(leave.startDate)} –{" "}
                    {formatDateKeyLabel(leave.endDate)}
                  </p>
                  <p className="mt-0.5 text-[10.5px] text-muted">
                    {leave.days} {leave.days === 1 ? "day" : "days"}
                  </p>
                </div>
                <p className="line-clamp-2 text-[11.5px] text-muted">
                  {leave.reason}
                </p>
                <div>
                  <Badge tone={leaveTone(leave.status)} className="text-[9px]">
                    {leave.statusLabel}
                  </Badge>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 lg:justify-end">
                  {canManage && leave.status === "PENDING" ? (
                    <>
                      <Button
                        size="sm"
                        onClick={() => decide(leave, "APPROVED")}
                        disabled={actionPendingId === leave.id}
                        className="h-8"
                      >
                        <AppIcon name="check" className="h-3.5 w-3.5" />
                        Approve
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => decide(leave, "REJECTED")}
                        disabled={actionPendingId === leave.id}
                        className="h-8"
                      >
                        Reject
                      </Button>
                    </>
                  ) : null}
                  {canManage ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setEditor({ mode: "edit", leave })}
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
              Page {page} of {totalPages} · {formatNumber(total)} records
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
        title={editor?.mode === "edit" ? "Edit leave record" : "Add leave record"}
        description={
          editor?.mode === "edit"
            ? "Update the leave dates, reason or approval status."
            : "Record leave for an employee or capture a paper request."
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
            <Button type="submit" form="leave-form" disabled={saving} className="h-9">
              {saving ? "Saving…" : editor?.mode === "edit" ? "Save changes" : "Add leave record"}
            </Button>
          </>
        }
      >
        {editor ? (
          <form
            key={editor.mode === "edit" ? editor.leave.id : "new"}
            id="leave-form"
            onSubmit={handleSubmit}
            className="space-y-4"
            noValidate
          >
            {formError ? (
              <p
                role="alert"
                className="rounded-lg border border-red-200 bg-danger-soft px-3.5 py-2.5 text-[12px] leading-5 text-danger"
              >
                {formError}
              </p>
            ) : null}
            {editor.mode === "create" ? (
              <Field id="leave-employee" label="Employee" required>
                <select
                  id="leave-employee"
                  name="employeeId"
                  className={inputClassName}
                  required
                >
                  <option value="">Select employee</option>
                  {employees.map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {employee.fullName} · {employee.designation}
                    </option>
                  ))}
                </select>
              </Field>
            ) : (
              <div className="flex items-center gap-2.5 rounded-lg border border-line bg-slate-50/70 px-3.5 py-2.5">
                <Avatar
                  name={editor.leave.employee.fullName}
                  src={editor.leave.employee.avatarUrl}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold text-ink">
                    {editor.leave.employee.fullName}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted">
                    {editor.leave.employee.designation} · {editor.leave.employee.department.name}
                  </p>
                </div>
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="leave-start" label="Start date" required>
                <Input
                  id="leave-start"
                  name="startDate"
                  type="date"
                  defaultValue={
                    editor.mode === "edit" ? editor.leave.startDate : localDateKey()
                  }
                  required
                />
              </Field>
              <Field id="leave-end" label="End date" required>
                <Input
                  id="leave-end"
                  name="endDate"
                  type="date"
                  defaultValue={
                    editor.mode === "edit" ? editor.leave.endDate : localDateKey()
                  }
                  required
                />
              </Field>
            </div>
            <Field id="leave-reason" label="Reason" required>
              <textarea
                id="leave-reason"
                name="reason"
                defaultValue={editor.mode === "edit" ? editor.leave.reason : ""}
                rows={3}
                maxLength={500}
                required
                className="w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-subtle focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                placeholder="Reason for leave"
              />
            </Field>
            <Field id="leave-status" label="Status" required>
              <select
                id="leave-status"
                name="status"
                defaultValue={editor.mode === "edit" ? editor.leave.status : "PENDING"}
                className={inputClassName}
                required
              >
                {LEAVE_STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
          </form>
        ) : null}
      </Modal>
    </StaffPage>
  );
}

function LeaveSkeleton() {
  return (
    <Card className="mt-5 overflow-hidden" aria-busy="true">
      <div className="divide-y divide-line">
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="flex items-center gap-4 px-5 py-4">
            <Skeleton className="h-7 w-7 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-40" />
              <Skeleton className="h-3 w-56" />
            </div>
            <Skeleton className="h-6 w-20" />
          </div>
        ))}
      </div>
    </Card>
  );
}
