"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppIcon } from "@/components/app-icon";
import { LabOrderDialog } from "@/components/laboratory/lab-dialogs";
import {
  LAB_STAGES,
  formatElapsed,
  isLabOverdue,
  labPriorityTone,
  labTabs,
} from "@/components/laboratory/laboratory-utils";
import { SectionPage } from "@/components/section-page";
import { Badge } from "@/components/ui/badge";
import { DoctorAvatar } from "@/components/staff/doctor-avatar";
import { PatientAvatar } from "@/components/patients/patient-avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppSession } from "@/lib/app-session";
import {
  labWorklistRequest,
  type LabTest,
  type LabWorklist,
} from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatNumber, formatTime } from "@/lib/format";
import { hasAnyPermission } from "@/lib/permissions";

type Status = "loading" | "ready" | "error";

export function LabWorklistView() {
  const router = useRouter();
  const user = useAppSession();
  const canRequest = hasAnyPermission(user.permissions, ["lab:request"]);
  const canManage = hasAnyPermission(user.permissions, ["lab:manage"]);
  const canConfigure = hasAnyPermission(user.permissions, ["lab:configure"]);

  const [board, setBoard] = useState<LabWorklist | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState(false);
  const [orderOpen, setOrderOpen] = useState(false);

  const boardRef = useRef<LabWorklist | null>(null);
  const requestId = useRef(0);

  const load = useCallback(() => {
    const id = ++requestId.current;

    return labWorklistRequest()
      .then((data) => {
        if (id !== requestId.current) return;

        boardRef.current = data;
        setBoard(data);
        setStatus("ready");
        setRefreshError(false);
      })
      .catch(() => {
        if (id !== requestId.current) return;

        if (boardRef.current) {
          setRefreshError(true);
        } else {
          setStatus("error");
        }
      })
      .finally(() => {
        if (id === requestId.current) setRefreshing(false);
      });
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function handleCreated(test: LabTest) {
    setOrderOpen(false);
    router.push(`/laboratory/${test.id}`);
  }

  const actions = (
    <>
      {board ? (
        <Badge tone="brand" className="h-9 px-3 text-[10px]">
          {formatNumber(board.summary.active)} active
        </Badge>
      ) : null}
      {canRequest ? (
        <Button onClick={() => setOrderOpen(true)} className="h-9 px-3.5">
          <AppIcon name="plus" className="h-4 w-4" />
          New order
        </Button>
      ) : (
        <Badge tone="neutral" className="h-8 px-3 text-[9px]">
          Read-only access
        </Badge>
      )}
    </>
  );

  let content: ReactNode;

  if (status === "loading") {
    content = <WorklistSkeleton />;
  } else if (status === "error" || !board) {
    content = (
      <Card className="p-5 sm:p-6">
        <EmptyState
          icon={<AppIcon name="alert" className="h-5 w-5" />}
          title="We couldn't load the laboratory worklist"
          description="The laboratory service did not respond. Check that the backend is running, then try again."
          action={
            <Button variant="secondary" onClick={() => void load()}>
              Try again
            </Button>
          }
        />
      </Card>
    );
  } else {
    const summary = board.summary;

    content = (
      <>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            icon="lab"
            label="Active orders"
            value={formatNumber(summary.active)}
            detail={`${formatNumber(summary.requested)} awaiting sample`}
          />
          <StatCard
            icon="check"
            label="Awaiting verification"
            value={formatNumber(summary.awaitingVerification)}
            detail="Results ready for a second review"
          />
          <StatCard
            icon="clock"
            label="Priority load"
            value={formatNumber(summary.stat + summary.urgent)}
            detail={`${formatNumber(summary.stat)} STAT · ${formatNumber(
              summary.urgent,
            )} urgent`}
          />
          <StatCard
            icon="file"
            label="Released today"
            value={formatNumber(summary.releasedToday)}
            detail={`${formatNumber(summary.overdue)} order${
              summary.overdue === 1 ? "" : "s"
            } past 24 h`}
          />
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-[11px] text-muted">
            <LegendDot className="bg-slate-300" label="Requested" />
            <LegendDot className="bg-brand-500" label="Sample in hand" />
            <LegendDot className="bg-warning" label="Needs verification" />
            <LegendDot className="bg-success" label="Released" />
          </div>

          <div className="flex items-center gap-2">
            {canManage ? (
              <Link
                href="/laboratory/list"
                className="text-[11px] font-medium text-brand-700 transition-colors hover:text-brand-800"
              >
                Browse all orders
              </Link>
            ) : null}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setRefreshing(true);
                void load();
              }}
              disabled={refreshing}
              className="h-8"
            >
              <AppIcon
                name="refresh"
                className={cn("h-3.5 w-3.5", refreshing && "animate-spin")}
              />
              Refresh worklist
            </Button>
          </div>
        </div>

        {refreshError ? (
          <p
            role="status"
            className="mt-3 rounded-lg border border-amber-200 bg-warning-soft px-3 py-2 text-[12px] text-warning"
          >
            Could not refresh the worklist — showing the last known state.
          </p>
        ) : null}

        {board.items.length === 0 ? (
          <Card className="mt-4 p-5 sm:p-6">
            <EmptyState
              icon={<AppIcon name="lab" className="h-5 w-5" />}
              title="The laboratory bench is clear"
              description={
                canRequest
                  ? "No active orders. Raise the first test order to start the workflow."
                  : "No active orders are waiting. New orders will appear here as clinicians request them."
              }
              action={
                canRequest ? (
                  <Button onClick={() => setOrderOpen(true)} className="h-9">
                    <AppIcon name="plus" className="h-4 w-4" />
                    New order
                  </Button>
                ) : null
              }
            />
          </Card>
        ) : (
          <div
            aria-busy={refreshing}
            className={cn(
              "mt-4 grid gap-4 transition-opacity duration-200 md:grid-cols-2 xl:grid-cols-4",
              refreshing && "opacity-60",
            )}
          >
            {LAB_STAGES.map((stage) => {
              const items = board.items.filter(
                (test) => test.status === stage.status,
              );

              return (
                <section
                  key={stage.status}
                  aria-label={stage.label}
                  className="flex min-w-0 flex-col"
                >
                  <header className="rounded-t-xl border border-line border-b-0 bg-slate-50/70 px-4 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink">
                        {stage.label}
                      </h2>
                      <Badge
                        tone={stage.status === "COMPLETED" ? "warning" : "neutral"}
                        className="text-[9px]"
                      >
                        {items.length}
                      </Badge>
                    </div>
                    <p className="mt-1 text-[10.5px] leading-4 text-muted">
                      {stage.description}
                    </p>
                  </header>

                  <div className="flex-1 space-y-2.5 rounded-b-xl border border-line bg-surface p-3">
                    {items.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-line-strong px-3 py-6 text-center text-[11px] text-subtle">
                        Nothing at this stage.
                      </p>
                    ) : (
                      items.map((test) => (
                        <WorklistCard
                          key={test.id}
                          test={test}
                          canManage={canManage}
                        />
                      ))
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        )}

        <Card className="mt-4 overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div>
              <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
                Released today
              </h2>
              <p className="mt-1 text-[12px] text-muted">
                Verified results sent back to the requesting clinician.
              </p>
            </div>
            <Badge tone="success" className="text-[9px]">
              {formatNumber(summary.releasedToday)}
            </Badge>
          </div>

          {board.released.length === 0 ? (
            <p className="px-5 py-6 text-center text-[12px] text-muted">
              No results have been released today.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {board.released.map((test) => (
                <li key={test.id}>
                  <Link
                    href={`/laboratory/${test.id}`}
                    className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-brand-50/40"
                  >
                    <PatientAvatar
                      name={test.patient.fullName}
                      src={test.patient.photoUrl}
                      size="sm"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold text-ink">
                        {test.testName}
                      </span>
                      <span className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted">
                        <PatientAvatar
                          name={test.patient.fullName}
                          src={test.patient.photoUrl}
                          size="xs"
                          className="h-3.5 w-3.5 text-[6px]"
                        />
                        <span className="truncate">{test.patient.fullName}</span>
                        <DoctorAvatar
                          name={test.doctor.fullName}
                          src={test.doctor.avatarUrl}
                          size="xs"
                          className="h-3.5 w-3.5 text-[6px]"
                        />
                        <span className="truncate">{test.doctor.fullName}</span>
                      </span>
                    </span>
                    <span className="hidden text-[10.5px] text-subtle sm:block">
                      {test.verifiedAt
                        ? `Verified ${formatTime(test.verifiedAt)}`
                        : "Released"}
                    </span>
                    <AppIcon
                      name="chevronRight"
                      className="h-4 w-4 text-subtle"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <p className="mt-4 text-[11px] text-subtle">
          Every order moves through sample collection, analysis, result entry and
          verification. Each step is time-stamped and kept in the audit trail.
        </p>
      </>
    );
  }

  return (
    <SectionPage
      title="Laboratory"
      description="Live bench worklist for test orders, samples and results. Receive orders, track samples through each stage, then enter, verify and release results."
      actions={actions}
      tabs={labTabs(canConfigure)}
    >
      {content}

      {orderOpen ? (
        <LabOrderDialog
          open={orderOpen}
          onClose={() => setOrderOpen(false)}
          onSuccess={handleCreated}
        />
      ) : null}
    </SectionPage>
  );
}

function WorklistCard({
  test,
  canManage,
}: {
  test: LabTest;
  canManage: boolean;
}) {
  const overdue = isLabOverdue(test.createdAt);

  return (
    <Link
      href={`/laboratory/${test.id}`}
      className="group block rounded-lg border border-line bg-surface px-3 py-2.5 transition-all duration-150 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-card"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2">
          <PatientAvatar
            name={test.patient.fullName}
            src={test.patient.photoUrl}
            size="sm"
            className="h-7 w-7 text-[10px]"
          />
          <span className="min-w-0">
            <span className="block truncate text-[12px] font-semibold text-ink group-hover:text-brand-800">
              {test.patient.fullName}
            </span>
            <span className="mt-0.5 block truncate text-[10px] text-subtle">
              {test.patient.age} yrs · {test.patient.gender}
            </span>
          </span>
        </span>

        <Badge
          tone={labPriorityTone(test.priority)}
          className="shrink-0 px-1.5 text-[8px]"
        >
          {test.priorityLabel}
        </Badge>
      </div>

      <p className="mt-2 truncate text-[12.5px] font-medium text-ink">
        {test.testName}
      </p>
      <div className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-muted">
        <span className="truncate">{test.sampleTypeLabel}</span>
        <DoctorAvatar
          name={test.doctor.fullName}
          src={test.doctor.avatarUrl}
          size="xs"
          className="h-3.5 w-3.5 text-[6px]"
        />
        <span className="truncate">{test.doctor.fullName}</span>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2 border-t border-line pt-1.5">
        <span className="inline-flex items-center gap-1 text-[10px] text-subtle">
          <AppIcon name="clock" className="h-3 w-3" />
          {formatElapsed(test.createdAt)}
        </span>
        {overdue ? (
          <Badge tone="warning" className="px-1.5 text-[8px]">
            Overdue
          </Badge>
        ) : canManage ? (
          <span className="inline-flex items-center gap-0.5 text-[9.5px] font-medium text-brand-700 opacity-0 transition-opacity group-hover:opacity-100">
            Open
            <AppIcon name="chevronRight" className="h-3 w-3" />
          </span>
        ) : null}
      </div>
    </Link>
  );
}

function StatCard({
  icon,
  label,
  value,
  detail,
}: {
  icon: "lab" | "check" | "clock" | "file";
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

function LegendDot({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn("h-1.5 w-1.5 rounded-full", className)} />
      {label}
    </span>
  );
}

function WorklistSkeleton() {
  return (
    <div aria-busy="true">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Card key={index} className="flex items-center gap-3.5 p-4">
            <Skeleton className="h-10 w-10 rounded-lg" />
            <div className="space-y-2">
              <Skeleton className="h-2.5 w-20" />
              <Skeleton className="h-5 w-10" />
            </div>
          </Card>
        ))}
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index}>
            <Skeleton className="h-14 rounded-t-xl" />
            <div className="space-y-2.5 rounded-b-xl border border-t-0 border-line p-3">
              {Array.from({ length: 3 }).map((__, card) => (
                <Skeleton key={card} className="h-24 rounded-lg" />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
