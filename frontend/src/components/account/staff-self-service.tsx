"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AppIcon } from "@/components/app-icon";
import {
  attendanceTone,
  formatDateKeyLabel,
  leaveTone,
  localDateKey,
} from "@/components/staff/staff-utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppSession } from "@/lib/app-session";
import {
  ApiError,
  clockInRequest,
  clockOutRequest,
  createMyLeaveRequest,
  myAttendanceRequest,
  myLeavesRequest,
  staffMeRequest,
  type StaffAttendance,
  type StaffEmployee,
  type StaffLeave,
} from "@/lib/api";
import { clearToken } from "@/lib/auth";
import { formatTime } from "@/lib/format";
import { hasAnyPermission } from "@/lib/permissions";

type Status = "loading" | "ready" | "error" | "hidden";

export function StaffSelfService() {
  const router = useRouter();
  const user = useAppSession();
  const canSelf = hasAnyPermission(user.permissions, ["staff:self"]);

  const [status, setStatus] = useState<Status>(
    canSelf ? "loading" : "hidden",
  );
  const [reloadKey, setReloadKey] = useState(0);
  const [employee, setEmployee] = useState<StaffEmployee | null>(null);
  const [attendance, setAttendance] = useState<StaffAttendance[]>([]);
  const [leaves, setLeaves] = useState<StaffLeave[]>([]);
  const [clockPending, setClockPending] = useState(false);
  const [leavePending, setLeavePending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!canSelf) return;
    let active = true;

    Promise.all([
      staffMeRequest(),
      myAttendanceRequest({ pageSize: 7 }),
      myLeavesRequest(),
    ])
      .then(([me, attendanceResult, leaveResult]) => {
        if (!active) return;
        setEmployee(me.employee);
        setAttendance(attendanceResult.items);
        setLeaves(leaveResult.items);
        setStatus("ready");
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof ApiError && caught.status === 401) {
          clearToken();
          router.replace("/login");
          return;
        }
        setStatus("error");
      });

    return () => {
      active = false;
    };
  }, [canSelf, reloadKey, router]);

  if (!canSelf) return null;

  const openRecord = attendance.find((record) => !record.clockOut) ?? null;
  const todayKey = localDateKey();
  const todayRecord =
    attendance.find((record) => record.date === todayKey) ?? null;

  function reload() {
    setStatus("loading");
    setReloadKey((key) => key + 1);
  }

  async function clockIn() {
    setClockPending(true);
    setError(null);
    setNotice(null);

    try {
      await clockInRequest();
      setNotice("Clocked in. Have a good shift.");
      reload();
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        clearToken();
        router.replace("/login");
        return;
      }
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Unable to clock in. Please try again.",
      );
    } finally {
      setClockPending(false);
    }
  }

  async function clockOut() {
    setClockPending(true);
    setError(null);
    setNotice(null);

    try {
      await clockOutRequest();
      setNotice("Clocked out. Attendance has been updated.");
      reload();
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        clearToken();
        router.replace("/login");
        return;
      }
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Unable to clock out. Please try again.",
      );
    } finally {
      setClockPending(false);
    }
  }

  async function submitLeave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const startDate = String(form.get("startDate") ?? "");
    const endDate = String(form.get("endDate") ?? "");
    const reason = String(form.get("reason") ?? "").trim();

    if (!startDate || !endDate) {
      setError("Choose the start and end dates for your leave.");
      return;
    }
    if (endDate < startDate) {
      setError("End date must be on or after the start date.");
      return;
    }
    if (reason.length < 2) {
      setError("Enter a reason for your leave request.");
      return;
    }

    setLeavePending(true);
    setError(null);
    setNotice(null);

    try {
      await createMyLeaveRequest({ startDate, endDate, reason });
      formElement.reset();
      setNotice("Leave request submitted for approval.");
      reload();
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        clearToken();
        router.replace("/login");
        return;
      }
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Unable to submit the leave request. Please try again.",
      );
    } finally {
      setLeavePending(false);
    }
  }

  return (
    <section className="mt-5 grid gap-5 lg:grid-cols-2" aria-label="My attendance and leave">
      <Card className="overflow-hidden">
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink">
              <AppIcon name="clock" className="h-4 w-4 text-brand-700" />
              My attendance
            </h2>
            <p className="mt-1 text-[12px] text-muted">
              Clock in and out for each shift and review your recent attendance.
            </p>
          </div>
          {todayRecord ? (
            <Badge tone={attendanceTone(todayRecord.status)}>
              {todayRecord.statusLabel}
            </Badge>
          ) : null}
        </div>

        {status === "loading" ? (
          <div className="space-y-3 p-5" aria-busy="true">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
        ) : status === "error" ? (
          <div className="px-5 py-6 text-center">
            <p className="text-[12.5px] text-muted">
              Attendance could not be loaded.
            </p>
            <Button
              variant="secondary"
              size="sm"
              className="mt-3 h-8"
              onClick={reload}
            >
              Try again
            </Button>
          </div>
        ) : (
          <div className="p-5">
            <div className="rounded-xl border border-line bg-slate-50/70 px-4 py-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                    Today
                  </p>
                  <p className="mt-1 text-[13px] font-semibold text-ink">
                    {openRecord
                      ? `Clocked in at ${formatTime(openRecord.clockIn)}`
                      : todayRecord?.clockOut
                        ? `Shift complete · ${formatTime(todayRecord.clockIn)} – ${formatTime(todayRecord.clockOut)}`
                        : "Not clocked in yet"}
                  </p>
                  {employee ? (
                    <p className="mt-0.5 text-[11px] text-muted">
                      {employee.designation} · {employee.department.name}
                    </p>
                  ) : null}
                </div>
                {openRecord ? (
                  <Button
                    variant="secondary"
                    onClick={() => void clockOut()}
                    disabled={clockPending}
                    className="h-9"
                  >
                    <AppIcon name="logout" className="h-4 w-4" />
                    {clockPending ? "Clocking out…" : "Clock out"}
                  </Button>
                ) : (
                  <Button
                    onClick={() => void clockIn()}
                    disabled={clockPending || Boolean(todayRecord)}
                    className="h-9"
                  >
                    <AppIcon name="check" className="h-4 w-4" />
                    {clockPending
                      ? "Clocking in…"
                      : todayRecord
                        ? "Attendance recorded"
                        : "Clock in"}
                  </Button>
                )}
              </div>
            </div>

            <h3 className="mt-4 text-[11px] font-semibold uppercase tracking-[0.1em] text-subtle">
              Recent attendance
            </h3>
            {attendance.length === 0 ? (
              <p className="mt-2 text-[12px] leading-5 text-muted">
                No attendance entries yet. Use Clock in to start your first record.
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-line rounded-lg border border-line">
                {attendance.map((record) => (
                  <li
                    key={record.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-[12px] font-medium text-ink">
                        {formatDateKeyLabel(record.date)}
                      </p>
                      <p className="mt-0.5 text-[11px] tabular-nums text-muted">
                        {formatTime(record.clockIn)} –{" "}
                        {record.clockOut ? formatTime(record.clockOut) : "Open"}
                      </p>
                    </div>
                    <Badge
                      tone={attendanceTone(record.status)}
                      className="shrink-0 text-[9px]"
                    >
                      {record.statusLabel}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Card>

      <Card className="overflow-hidden">
        <div className="border-b border-line px-5 py-4">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink">
            <AppIcon name="calendar" className="h-4 w-4 text-brand-700" />
            My leave
          </h2>
          <p className="mt-1 text-[12px] text-muted">
            Request leave and follow the approval status of your requests.
          </p>
        </div>

        {status === "loading" ? (
          <div className="space-y-3 p-5" aria-busy="true">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : status === "error" ? (
          <div className="px-5 py-6 text-center">
            <p className="text-[12.5px] text-muted">
              Leave requests could not be loaded.
            </p>
            <Button
              variant="secondary"
              size="sm"
              className="mt-3 h-8"
              onClick={reload}
            >
              Try again
            </Button>
          </div>
        ) : (
          <div className="p-5">
            <form onSubmit={(event) => void submitLeave(event)} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field id="my-leave-start" label="Start date" required>
                  <Input
                    id="my-leave-start"
                    name="startDate"
                    type="date"
                    defaultValue={todayKey}
                    required
                  />
                </Field>
                <Field id="my-leave-end" label="End date" required>
                  <Input
                    id="my-leave-end"
                    name="endDate"
                    type="date"
                    defaultValue={todayKey}
                    required
                  />
                </Field>
              </div>
              <Field id="my-leave-reason" label="Reason" required>
                <Input
                  id="my-leave-reason"
                  name="reason"
                  placeholder="Reason for your leave"
                  maxLength={500}
                  required
                />
              </Field>
              <Button type="submit" disabled={leavePending} className="h-9">
                <AppIcon name="plus" className="h-4 w-4" />
                {leavePending ? "Submitting…" : "Request leave"}
              </Button>
            </form>

            <h3 className="mt-5 text-[11px] font-semibold uppercase tracking-[0.1em] text-subtle">
              My requests
            </h3>
            {leaves.length === 0 ? (
              <p className="mt-2 text-[12px] leading-5 text-muted">
                No leave requests yet.
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-line rounded-lg border border-line">
                {leaves.slice(0, 6).map((leave) => (
                  <li key={leave.id} className="px-3.5 py-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-[12px] font-medium text-ink">
                        {formatDateKeyLabel(leave.startDate)} –{" "}
                        {formatDateKeyLabel(leave.endDate)}
                      </p>
                      <Badge
                        tone={leaveTone(leave.status)}
                        className="shrink-0 text-[9px]"
                      >
                        {leave.statusLabel}
                      </Badge>
                    </div>
                    <p className="mt-1 text-[11px] leading-5 text-muted">
                      {leave.reason} · {leave.days}{" "}
                      {leave.days === 1 ? "day" : "days"}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Card>

      {notice ? (
        <p
          role="status"
          className="flex items-center gap-2 rounded-lg border border-green-200 bg-success-soft px-3.5 py-2.5 text-[12px] font-medium text-success lg:col-span-2"
        >
          <AppIcon name="check" className="h-4 w-4 shrink-0" />
          {notice}
        </p>
      ) : null}
      {error ? (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-danger-soft px-3.5 py-2.5 text-[12px] font-medium text-danger lg:col-span-2"
        >
          {error}
        </p>
      ) : null}
    </section>
  );
}
