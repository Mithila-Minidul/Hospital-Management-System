"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AppIcon } from "@/components/app-icon";
import { Modal } from "@/components/staff/staff-dialog";
import { StaffPage } from "@/components/staff/staff-page";
import {
  attendanceTone,
  combineDateAndTime,
  formatDateKeyLabel,
  localDateKey,
  timeInputFromIso,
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
  createStaffAttendanceRequest,
  staffAttendanceRequest,
  staffAttendanceSummaryRequest,
  staffEmployeesRequest,
  updateStaffAttendanceRequest,
  type AttendanceStatus,
  type StaffAttendance,
  type StaffAttendanceSummary,
  type StaffEmployee,
} from "@/lib/api";
import { clearToken } from "@/lib/auth";
import { formatNumber, formatTime } from "@/lib/format";
import { hasAnyPermission } from "@/lib/permissions";

type Status = "loading" | "ready" | "error";

const STATUS_OPTIONS: { value: AttendanceStatus; label: string }[] = [
  { value: "PRESENT", label: "Present" },
  { value: "LATE", label: "Late" },
  { value: "ABSENT", label: "Absent" },
  { value: "ON_LEAVE", label: "On leave" },
];

type EditorState =
  | { mode: "create" }
  | { mode: "edit"; record: StaffAttendance }
  | null;

export function AttendanceDirectory() {
  const router = useRouter();
  const user = useAppSession();
  const canManage = hasAnyPermission(user.permissions, ["staff:manage"]);

  const [records, setRecords] = useState<StaffAttendance[]>([]);
  const [employees, setEmployees] = useState<StaffEmployee[]>([]);
  const [summary, setSummary] = useState<StaffAttendanceSummary | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [reloadKey, setReloadKey] = useState(0);

  const [search, setSearch] = useState("");
  const [employeeFilter, setEmployeeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [editor, setEditor] = useState<EditorState>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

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

    staffAttendanceSummaryRequest()
      .then((result) => {
        if (active) setSummary(result);
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [reloadKey]);

  useEffect(() => {
    let active = true;

    staffAttendanceRequest({
      page,
      pageSize: 15,
      search: search.trim() || undefined,
      employeeId: employeeFilter || undefined,
      status: (statusFilter || undefined) as AttendanceStatus | undefined,
      from: from || undefined,
      to: to || undefined,
    })
      .then((result) => {
        if (!active) return;
        setRecords(result.items);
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
  }, [reloadKey, page, search, employeeFilter, statusFilter, from, to, router]);

  function reload() {
    setStatus("loading");
    setReloadKey((key) => key + 1);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor) return;

    const form = new FormData(event.currentTarget);
    const employeeId = String(form.get("employeeId") ?? "");
    const date = String(form.get("date") ?? "");
    const clockInTime = String(form.get("clockIn") ?? "");
    const clockOutTime = String(form.get("clockOut") ?? "");
    const statusValue = String(form.get("status") ?? "PRESENT") as AttendanceStatus;

    if (editor.mode === "create" && !employeeId) {
      setFormError("Select an employee.");
      return;
    }
    if (!date || !clockInTime) {
      setFormError("Date and clock-in time are required.");
      return;
    }

    setSaving(true);
    setFormError(null);

    try {
      if (editor.mode === "create") {
        await createStaffAttendanceRequest({
          employeeId,
          date,
          clockIn: combineDateAndTime(date, clockInTime),
          clockOut: clockOutTime
            ? combineDateAndTime(date, clockOutTime)
            : undefined,
          status: statusValue,
        });
        setNotice("Attendance recorded.");
      } else {
        await updateStaffAttendanceRequest(editor.record.id, {
          date,
          clockIn: combineDateAndTime(date, clockInTime),
          clockOut: clockOutTime
            ? combineDateAndTime(date, clockOutTime)
            : undefined,
          status: statusValue,
        });
        setNotice("Attendance updated.");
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
          : "Unable to save the attendance record. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  const actions = (
    <>
      {status === "ready" ? (
        <Badge tone="neutral" className="h-9 px-3 text-[10px]">
          {formatNumber(total)} {total === 1 ? "entry" : "entries"}
        </Badge>
      ) : null}
      {canManage ? (
        <Button onClick={() => setEditor({ mode: "create" })} className="h-9 px-3.5">
          <AppIcon name="plus" className="h-4 w-4" />
          Record attendance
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
      title="Attendance"
      description="Track daily staff attendance with clock-in and clock-out times. Use the profile page for personal clock-in and leave requests."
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

      {summary ? (
        <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-5">
          <SummaryTile label="Today present" value={summary.present} tone="text-success" />
          <SummaryTile label="Late arrivals" value={summary.late} tone="text-warning" />
          <SummaryTile label="Absent" value={summary.absent} tone="text-danger" />
          <SummaryTile label="On leave" value={summary.onLeave} tone="text-muted" />
          <SummaryTile label="Open clock-ins" value={summary.open} tone="text-brand-700" />
        </div>
      ) : null}

      <Card className="mt-5 p-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.4fr)_repeat(4,minmax(0,1fr))]">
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
              placeholder="Search employee"
              className="pl-9"
              aria-label="Search attendance"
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
            aria-label="Filter by attendance status"
          >
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <Input
            type="date"
            value={from}
            max={to || undefined}
            onChange={(event) => {
              setFrom(event.target.value);
              setPage(1);
            }}
            aria-label="From date"
          />
          <Input
            type="date"
            value={to}
            min={from || undefined}
            onChange={(event) => {
              setTo(event.target.value);
              setPage(1);
            }}
            aria-label="To date"
          />
        </div>
      </Card>

      {status === "loading" ? (
        <AttendanceSkeleton />
      ) : status === "error" ? (
        <Card className="mt-5 p-5 sm:p-6">
          <EmptyState
            icon={<AppIcon name="alert" className="h-5 w-5" />}
            title="We could not load attendance"
            description="The staff service did not respond. Check that the backend is running, then try again."
            action={
              <Button variant="secondary" onClick={reload}>
                Try again
              </Button>
            }
          />
        </Card>
      ) : records.length === 0 ? (
        <Card className="mt-5 p-5 sm:p-6">
          <EmptyState
            icon={<AppIcon name="clock" className="h-5 w-5" />}
            title="No attendance records found"
            description="Record attendance for employees or ask staff to clock in from their profile page."
            action={
              canManage ? (
                <Button onClick={() => setEditor({ mode: "create" })}>
                  <AppIcon name="plus" className="h-4 w-4" />
                  Record attendance
                </Button>
              ) : null
            }
          />
        </Card>
      ) : (
        <Card className="mt-5 overflow-hidden">
          <div className="hidden grid-cols-[minmax(0,1.6fr)_120px_110px_110px_110px_100px] gap-4 border-b border-line bg-slate-50/70 px-5 py-2.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle lg:grid">
            <span>Employee</span>
            <span>Date</span>
            <span>Clock in</span>
            <span>Clock out</span>
            <span>Status</span>
            <span className="text-right">Action</span>
          </div>
          <ul className="divide-y divide-line">
            {records.map((record) => (
              <li
                key={record.id}
                className="grid gap-2 px-5 py-3.5 lg:grid-cols-[minmax(0,1.6fr)_120px_110px_110px_110px_100px] lg:items-center lg:gap-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar
                    name={record.employee.fullName}
                    src={record.employee.avatarUrl}
                    size="xs"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-semibold text-ink">
                      {record.employee.fullName}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-muted">
                      {record.employee.designation} · {record.employee.department.name}
                    </p>
                  </div>
                </div>
                <span className="text-[12px] text-ink">
                  {formatDateKeyLabel(record.date)}
                </span>
                <span className="text-[12px] tabular-nums text-ink">
                  {formatTime(record.clockIn)}
                </span>
                <span className="text-[12px] tabular-nums text-muted">
                  {record.clockOut ? formatTime(record.clockOut) : "Open"}
                </span>
                <div>
                  <Badge tone={attendanceTone(record.status)} className="text-[9px]">
                    {record.statusLabel}
                  </Badge>
                </div>
                <div className="flex lg:justify-end">
                  {canManage ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setEditor({ mode: "edit", record })}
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
        title={editor?.mode === "edit" ? "Edit attendance" : "Record attendance"}
        description={
          editor?.mode === "edit"
            ? "Adjust the attendance date, times or status."
            : "Add an attendance entry for an employee."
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
            <Button type="submit" form="attendance-form" disabled={saving} className="h-9">
              {saving ? "Saving…" : editor?.mode === "edit" ? "Save changes" : "Record attendance"}
            </Button>
          </>
        }
      >
        {editor ? (
          <form
            key={editor.mode === "edit" ? editor.record.id : "new"}
            id="attendance-form"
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
              <Field id="attendance-employee" label="Employee" required>
                <select
                  id="attendance-employee"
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
                  name={editor.record.employee.fullName}
                  src={editor.record.employee.avatarUrl}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold text-ink">
                    {editor.record.employee.fullName}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted">
                    {editor.record.employee.designation} · {editor.record.employee.department.name}
                  </p>
                </div>
              </div>
            )}
            <Field id="attendance-date" label="Date" required>
              <Input
                id="attendance-date"
                name="date"
                type="date"
                defaultValue={
                  editor.mode === "edit" ? editor.record.date : localDateKey()
                }
                required
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="attendance-clock-in" label="Clock in" required>
                <Input
                  id="attendance-clock-in"
                  name="clockIn"
                  type="time"
                  defaultValue={
                    editor.mode === "edit"
                      ? timeInputFromIso(editor.record.clockIn)
                      : "08:00"
                  }
                  required
                />
              </Field>
              <Field id="attendance-clock-out" label="Clock out" hint="Leave blank if still on duty.">
                <Input
                  id="attendance-clock-out"
                  name="clockOut"
                  type="time"
                  defaultValue={
                    editor.mode === "edit" && editor.record.clockOut
                      ? timeInputFromIso(editor.record.clockOut)
                      : ""
                  }
                />
              </Field>
            </div>
            <Field id="attendance-status" label="Status" required>
              <select
                id="attendance-status"
                name="status"
                defaultValue={editor.mode === "edit" ? editor.record.status : "PRESENT"}
                className={inputClassName}
                required
              >
                {STATUS_OPTIONS.map((option) => (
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

function SummaryTile({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: string;
}) {
  return (
    <Card className="px-4 py-3.5">
      <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
        {label}
      </p>
      <p className={`mt-1 text-[22px] font-semibold tabular-nums tracking-[-0.02em] ${tone}`}>
        {formatNumber(value)}
      </p>
    </Card>
  );
}

function AttendanceSkeleton() {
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
