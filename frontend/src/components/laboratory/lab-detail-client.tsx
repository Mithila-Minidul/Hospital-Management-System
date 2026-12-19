"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  CancelLabTestDialog,
  CollectSampleDialog,
  EditLabOrderDialog,
  EnterResultDialog,
  VerifyResultDialog,
} from "@/components/laboratory/lab-dialogs";
import {
  labPriorityTone,
  labStatusTone,
  formatElapsed,
  isLabOverdue,
} from "@/components/laboratory/laboratory-utils";
import { AppIcon } from "@/components/app-icon";
import { DoctorAvatar } from "@/components/staff/doctor-avatar";
import { PatientAvatar } from "@/components/patients/patient-avatar";
import { PrintDocumentHeader } from "@/components/print/print-document-header";
import { SectionPage } from "@/components/section-page";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClassName } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppSession } from "@/lib/app-session";
import {
  ApiError,
  labTestRequest,
  processLabTestRequest,
  type LabTest,
} from "@/lib/api";
import { formatCurrency, formatDate, formatTime } from "@/lib/format";
import { hasAnyPermission } from "@/lib/permissions";

type Status = "loading" | "ready" | "error";
type DialogKind =
  | "edit"
  | "collect"
  | "result"
  | "verify"
  | "cancel"
  | null;

const RESULT_ENTRY_STATUSES = ["COLLECTED", "IN_PROGRESS", "COMPLETED"];

export function LabDetailClient({ testId }: { testId: string }) {
  const user = useAppSession();
  const canManage = hasAnyPermission(user.permissions, ["lab:manage"]);

  const [test, setTest] = useState<LabTest | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [processing, setProcessing] = useState(false);
  const [processError, setProcessError] = useState<string | null>(null);
  const requestId = useRef(0);

  const load = useCallback(() => {
    const id = ++requestId.current;

    return labTestRequest(testId)
      .then((data) => {
        if (id !== requestId.current) return;

        setTest(data);
        setStatus("ready");
      })
      .catch(() => {
        if (id !== requestId.current) return;
        setStatus("error");
      });
  }, [testId]);

  useEffect(() => {
    void load();
  }, [load]);

  function applyUpdate(updated: LabTest) {
    setTest(updated);
    setDialog(null);
    setProcessError(null);
  }

  async function startAnalysis() {
    if (!test) return;

    setProcessing(true);
    setProcessError(null);

    try {
      const updated = await processLabTestRequest(test.id);
      setTest(updated);
    } catch (error) {
      setProcessError(
        error instanceof ApiError
          ? error.message
          : "The analysis could not be started. Please try again.",
      );
    } finally {
      setProcessing(false);
    }
  }

  if (status === "loading") {
    return (
      <SectionPage
        title="Laboratory order"
        description="Loading the order, sample history and results…"
        backHref="/laboratory/list"
        backLabel="Test orders"
      >
        <DetailSkeleton />
      </SectionPage>
    );
  }

  if (status === "error" || !test) {
    return (
      <SectionPage
        title="Laboratory order"
        description="Test order details, sample history and results."
        backHref="/laboratory/list"
        backLabel="Test orders"
      >
        <Card className="p-5 sm:p-6">
          <EmptyState
            icon={<AppIcon name="alert" className="h-5 w-5" />}
            title="We couldn't load this laboratory order"
            description="The order may have been removed, or the laboratory service did not respond."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button variant="secondary" onClick={() => void load()}>
                  Try again
                </Button>
                <Link
                  href="/laboratory/list"
                  className={buttonClassName({ variant: "ghost", className: "h-10" })}
                >
                  Back to test orders
                </Link>
              </div>
            }
          />
        </Card>
      </SectionPage>
    );
  }

  const open = test.status !== "VERIFIED" && test.status !== "CANCELLED";
  const overdue = open && isLabOverdue(test.createdAt);
  const canEnterResult = RESULT_ENTRY_STATUSES.includes(test.status);

  return (
    <SectionPage
      title={test.testName}
      description={`${test.categoryLabel} · ${test.sampleTypeLabel} · Requested ${formatDate(
        test.createdAt,
      )} at ${formatTime(test.createdAt)}`}
      backHref="/laboratory/list"
      backLabel="Test orders"
      actions={
        <>
          <Button
            variant="secondary"
            onClick={() => window.print()}
            className="h-9 px-3.5"
          >
            <AppIcon name="file" className="h-3.5 w-3.5" />
            Print report
          </Button>
          <Badge
            tone={labStatusTone(test.status)}
            className="h-9 px-3 text-[10px]"
          >
            {test.statusLabel}
          </Badge>

          {canManage ? (
            <>
              {open ? (
                <Button
                  variant="secondary"
                  onClick={() => setDialog("edit")}
                  className="h-9 px-3"
                >
                  <AppIcon name="edit" className="h-3.5 w-3.5" />
                  Edit order
                </Button>
              ) : null}

              {test.status === "REQUESTED" ? (
                <Button onClick={() => setDialog("collect")} className="h-9 px-3.5">
                  <AppIcon name="upload" className="h-3.5 w-3.5" />
                  Collect sample
                </Button>
              ) : null}

              {test.status === "COLLECTED" ? (
                <Button
                  onClick={() => void startAnalysis()}
                  disabled={processing}
                  className="h-9 px-3.5"
                >
                  <AppIcon name="lab" className="h-3.5 w-3.5" />
                  {processing ? "Starting…" : "Start analysis"}
                </Button>
              ) : null}

              {canEnterResult ? (
                <Button
                  variant={test.status === "COMPLETED" ? "secondary" : "primary"}
                  onClick={() => setDialog("result")}
                  className="h-9 px-3.5"
                >
                  <AppIcon name="file" className="h-3.5 w-3.5" />
                  {test.status === "COMPLETED" ? "Edit result" : "Enter result"}
                </Button>
              ) : null}

              {test.status === "COMPLETED" ? (
                <Button onClick={() => setDialog("verify")} className="h-9 px-3.5">
                  <AppIcon name="check" className="h-3.5 w-3.5" />
                  Verify & release
                </Button>
              ) : null}

              {open ? (
                <Button
                  variant="ghost"
                  onClick={() => setDialog("cancel")}
                  className="h-9 px-3 text-danger hover:bg-danger-soft hover:text-danger"
                >
                  <AppIcon name="trash" className="h-3.5 w-3.5" />
                  Cancel
                </Button>
              ) : null}
            </>
          ) : (
            <Badge tone="neutral" className="h-8 px-3 text-[9px]">
              Read-only access
            </Badge>
          )}
        </>
      }
      printHeader={
        <PrintDocumentHeader
          documentLabel="Laboratory report"
          title={test.testName}
          description={`Patient: ${test.patient.fullName} · ${test.patient.age} yrs · ${test.patient.gender} · Ordered by ${test.doctor.fullName} (${test.doctor.specialization})`}
          meta={[
            `Requested: ${formatDate(test.createdAt)} at ${formatTime(test.createdAt)}`,
            `Status: ${test.statusLabel}`,
            ...(test.verifiedAt
              ? [`Verified: ${formatDate(test.verifiedAt)}`]
              : []),
          ]}
          badge={
            <Badge tone={labStatusTone(test.status)}>{test.statusLabel}</Badge>
          }
        />
      }
    >
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
              <div>
                <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
                  Order overview
                </h2>
                <p className="mt-1 text-[12px] text-muted">
                  What was requested, for whom and at what priority.
                </p>
              </div>
              <Badge tone={labPriorityTone(test.priority)} className="text-[9px]">
                {test.priorityLabel}
              </Badge>
            </div>

            <div className="grid gap-x-6 gap-y-5 p-5 sm:grid-cols-2 lg:grid-cols-3">
              <DetailItem
                icon="lab"
                label="Test"
                value={test.testName}
                hint={test.catalog ? "Catalogue test" : "Custom order"}
              />
              <DetailItem
                icon="file"
                label="Category"
                value={test.categoryLabel}
                hint={test.sampleTypeLabel}
              />
              <DetailItem
                icon="doctor"
                label="Ordering clinician"
                value={test.doctor.fullName}
                hint={test.doctor.specialization}
              />
              <DetailItem
                icon="clock"
                label="Requested"
                value={formatDate(test.createdAt)}
                hint={`${formatTime(test.createdAt)} · ${formatElapsed(
                  test.createdAt,
                )}`}
              />
              <DetailItem
                icon="calendar"
                label="Collected"
                value={test.collectedAt ? formatDate(test.collectedAt) : "Not collected"}
                hint={test.collectedAt ? formatTime(test.collectedAt) : undefined}
              />
              <DetailItem
                icon="billing"
                label="Test charge"
                value={formatCurrency(test.price)}
                hint="Recorded on this order"
              />
            </div>

            {test.notes ? (
              <div className="border-t border-line bg-slate-50/50 px-5 py-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                  Clinical notes
                </p>
                <p className="mt-1 whitespace-pre-line text-[12.5px] leading-6 text-ink">
                  {test.notes}
                </p>
              </div>
            ) : null}

            {overdue ? (
              <p
                role="status"
                className="border-t border-amber-200 bg-warning-soft px-5 py-2.5 text-[11.5px] text-warning"
              >
                This order has been open for more than 24 hours. Prioritise it on
                the next bench run.
              </p>
            ) : null}
          </Card>

          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
              <div>
                <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
                  Result
                </h2>
                <p className="mt-1 text-[12px] text-muted">
                  Values entered at the bench and released after verification.
                </p>
              </div>
              <Badge tone={labStatusTone(test.status)} className="text-[9px]">
                {test.statusLabel}
              </Badge>
            </div>

            {test.resultSummary || test.resultData ? (
              <div className="space-y-4 p-5">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                    Summary
                  </p>
                  <p className="mt-1 text-[14px] font-medium leading-6 text-ink">
                    {test.resultSummary ?? "No summary recorded"}
                  </p>
                </div>

                {test.resultData ? (
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                      Full result
                    </p>
                    <pre className="mt-1.5 overflow-x-auto whitespace-pre-wrap break-words rounded-lg border border-line bg-slate-50/70 px-4 py-3 font-mono text-[12px] leading-6 text-ink">
                      {test.resultData}
                    </pre>
                  </div>
                ) : null}

                {test.referenceRange ? (
                  <div className="rounded-lg border border-line px-4 py-3">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                      Reference range
                    </p>
                    <p className="mt-1 text-[12px] leading-5 text-muted">
                      {test.referenceRange}
                    </p>
                  </div>
                ) : null}

                {test.verifiedAt ? (
                  <p className="flex items-center gap-1.5 text-[11px] text-success">
                    <DoctorAvatar
                      name={test.verifiedBy ?? "laboratory"}
                      src={test.verifiedByAvatarUrl}
                      size="xs"
                      className="h-3.5 w-3.5 text-[6px]"
                    />
                    <span>
                      Verified by {test.verifiedBy ?? "laboratory"} on{" "}
                      {formatDate(test.verifiedAt)} at{" "}
                      {formatTime(test.verifiedAt)}.
                    </span>
                  </p>
                ) : test.status === "COMPLETED" ? (
                  <p className="text-[11px] text-warning">
                    Awaiting verification. Release the result once reviewed.
                  </p>
                ) : (
                  <p className="text-[11px] text-subtle">
                    Result recorded; verification pending.
                  </p>
                )}
              </div>
            ) : (
              <div className="p-5">
                <div className="rounded-lg border border-dashed border-line-strong px-5 py-8 text-center">
                  <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                    <AppIcon name="lab" className="h-5 w-5" />
                  </span>
                  <p className="mt-3 text-[13px] font-semibold text-ink">
                    No result entered yet
                  </p>
                  <p className="mx-auto mt-1 max-w-sm text-[11.5px] leading-5 text-muted">
                    {test.status === "REQUESTED"
                      ? "Collect the sample before running the analysis."
                      : "Start the analysis and enter the values when the run completes."}
                  </p>
                  {canManage && canEnterResult ? (
                    <Button
                      size="sm"
                      onClick={() => setDialog("result")}
                      className="mt-3 h-8"
                    >
                      <AppIcon name="plus" className="h-3.5 w-3.5" />
                      Enter result
                    </Button>
                  ) : null}
                </div>
              </div>
            )}

            {test.cancelReason ? (
              <div className="border-t border-red-200 bg-danger-soft px-5 py-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-danger">
                  Cancellation
                </p>
                <p className="mt-1 text-[12.5px] leading-6 text-danger">
                  {test.cancelReason}
                </p>
                {test.cancelledAt ? (
                  <p className="mt-1 text-[10.5px] text-danger/80">
                    Cancelled {formatDate(test.cancelledAt)} at{" "}
                    {formatTime(test.cancelledAt)}
                  </p>
                ) : null}
              </div>
            ) : null}
          </Card>

          <WorkflowCard test={test} />

          {processError ? (
            <p
              role="alert"
              className="rounded-lg border border-red-200 bg-danger-soft px-4 py-3 text-[12.5px] leading-5 text-danger"
            >
              {processError}
            </p>
          ) : null}
        </div>

        <aside className="space-y-5">
          <Card className="overflow-hidden">
            <div className="flex flex-col items-center px-5 pb-4 pt-5 text-center">
              <PatientAvatar
                name={test.patient.firstName}
                src={test.patient.photoUrl}
                size="xl"
              />
              <p className="mt-3 text-[15px] font-semibold tracking-[-0.01em] text-ink">
                {test.patient.fullName}
              </p>
              <p className="mt-1 text-[11.5px] text-muted">
                {test.patient.age} yrs · {test.patient.gender}
              </p>
              <p className="mt-2 text-[12px] text-muted">
                {test.patient.phone}
              </p>
            </div>
            <div className="border-t border-line p-3">
              <Link
                href={`/patients/${test.patient.id}`}
                className={buttonClassName({
                  variant: "secondary",
                  size: "sm",
                  className: "w-full justify-center",
                })}
              >
                <AppIcon name="patients" className="h-3.5 w-3.5" />
                Open patient record
              </Link>
            </div>
          </Card>

          <Card className="overflow-hidden">
            <div className="border-b border-line px-5 py-3.5">
              <h2 className="text-[13px] font-semibold tracking-[-0.01em] text-ink">
                Ordering clinician
              </h2>
            </div>
            <div className="p-5">
              <div className="flex items-start gap-3">
                <DoctorAvatar
                  name={test.doctor.fullName}
                  src={test.doctor.avatarUrl}
                  size="md"
                />
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-ink">
                    {test.doctor.fullName}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted">
                    {test.doctor.specialization}
                  </p>
                  <p className="mt-1 text-[11px] text-subtle">
                    {test.doctor.department}
                  </p>
                </div>
              </div>
            </div>
          </Card>

          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
              <h2 className="text-[13px] font-semibold tracking-[-0.01em] text-ink">
                Billing
              </h2>
              <Badge tone="neutral" className="text-[9px]">
                Test charge
              </Badge>
            </div>
            <div className="p-5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                Laboratory fee
              </p>
              <p className="mt-1 text-[24px] font-semibold leading-none tracking-[-0.03em] text-ink">
                {formatCurrency(test.price)}
              </p>
              <p className="mt-2 text-[11.5px] leading-5 text-muted">
                Captured on this order. The finance module raises the invoice
                when billing runs.
              </p>
              <Link
                href="/billing"
                className={buttonClassName({
                  variant: "secondary",
                  size: "sm",
                  className: "mt-3 w-full justify-center",
                })}
              >
                <AppIcon name="billing" className="h-3.5 w-3.5" />
                Go to billing
              </Link>
            </div>
          </Card>
        </aside>
      </div>

      {dialog === "edit" ? (
        <EditLabOrderDialog
          open
          test={test}
          onClose={() => setDialog(null)}
          onSuccess={applyUpdate}
        />
      ) : null}

      {dialog === "collect" ? (
        <CollectSampleDialog
          open
          test={test}
          onClose={() => setDialog(null)}
          onSuccess={applyUpdate}
        />
      ) : null}

      {dialog === "result" ? (
        <EnterResultDialog
          open
          test={test}
          onClose={() => setDialog(null)}
          onSuccess={applyUpdate}
        />
      ) : null}

      {dialog === "verify" ? (
        <VerifyResultDialog
          open
          test={test}
          onClose={() => setDialog(null)}
          onSuccess={applyUpdate}
        />
      ) : null}

      {dialog === "cancel" ? (
        <CancelLabTestDialog
          open
          test={test}
          onClose={() => setDialog(null)}
          onSuccess={applyUpdate}
        />
      ) : null}
    </SectionPage>
  );
}

function DetailItem({
  icon,
  label,
  value,
  hint,
}: {
  icon: "lab" | "file" | "doctor" | "clock" | "calendar" | "billing";
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-500">
        <AppIcon name={icon} className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
          {label}
        </p>
        <p className="mt-1 text-[12.5px] font-medium leading-5 text-ink">
          {value}
        </p>
        {hint ? (
          <p className="mt-0.5 truncate text-[11px] text-muted">{hint}</p>
        ) : null}
      </div>
    </div>
  );
}

function WorkflowCard({ test }: { test: LabTest }) {
  const steps: {
    label: string;
    description: string;
    at: string | null;
    done: boolean;
    actor?: string | null;
  }[] = [
    {
      label: "Order requested",
      description: `${test.doctor.fullName} · ${test.priorityLabel}`,
      at: test.createdAt,
      done: true,
    },
  ];

  if (test.status === "CANCELLED") {
    steps.push({
      label: "Order cancelled",
      description: test.cancelReason ?? "Cancelled before release",
      at: test.cancelledAt,
      done: Boolean(test.cancelledAt),
    });
  } else {
    steps.push(
      {
        label: "Sample collected",
        description: test.sampleTypeLabel,
        at: test.collectedAt,
        done: Boolean(test.collectedAt),
      },
      {
        label: "Analysis started",
        description: "Sample processing at the laboratory bench",
        at: null,
        done:
          test.status === "IN_PROGRESS" ||
          test.status === "COMPLETED" ||
          test.status === "VERIFIED",
      },
      {
        label: "Result entered",
        description: test.resultSummary ?? "Awaiting result entry",
        at: test.resultedAt,
        done: Boolean(test.resultedAt),
      },
      {
        label: "Verified & released",
        description: test.verifiedBy
          ? `Released by ${test.verifiedBy}`
          : "Awaiting senior verification",
        at: test.verifiedAt,
        done: Boolean(test.verifiedAt),
      },
    );
  }

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
            Workflow timeline
          </h2>
          <p className="mt-1 text-[12px] text-muted">
            Recorded stages carry an automatic time stamp for the audit trail.
          </p>
        </div>
        <Badge tone="neutral" className="text-[9px]">
          {steps.filter((step) => step.done).length}/{steps.length}
        </Badge>
      </div>

      <div className="p-5">
        <ol className="relative space-y-5 border-l border-line pl-5">
          {steps.map((step) => (
            <li key={step.label} className="relative">
              <span
                aria-hidden="true"
                className={
                  step.done
                    ? "absolute -left-[25px] top-0.5 flex h-2.5 w-2.5 items-center justify-center rounded-full border-2 border-surface bg-success"
                    : "absolute -left-[25px] top-0.5 flex h-2.5 w-2.5 items-center justify-center rounded-full border-2 border-surface bg-slate-300"
                }
              />
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <p
                  className={
                    step.done
                      ? "text-[12.5px] font-semibold text-ink"
                      : "text-[12.5px] font-medium text-subtle"
                  }
                >
                  {step.label}
                </p>
                {step.at ? (
                  <p className="text-[10.5px] text-subtle">
                    {formatDate(step.at)} · {formatTime(step.at)}
                  </p>
                ) : null}
              </div>
              <p className="mt-0.5 text-[11.5px] leading-5 text-muted">
                {step.description}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </Card>
  );
}

function DetailSkeleton() {
  return (
    <div
      aria-busy="true"
      className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]"
    >
      <div className="space-y-5">
        <Card className="p-5">
          <Skeleton className="h-5 w-40" />
          <div className="mt-5 grid gap-5 sm:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="space-y-2">
                <Skeleton className="h-2.5 w-20" />
                <Skeleton className="h-4 w-32" />
              </div>
            ))}
          </div>
        </Card>
        <Card className="p-5">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="mt-4 h-24 w-full" />
        </Card>
      </div>
      <div className="space-y-5">
        <Card className="flex flex-col items-center p-5">
          <Skeleton className="h-16 w-16 rounded-full" />
          <Skeleton className="mt-3 h-4 w-36" />
          <Skeleton className="mt-2 h-3 w-24" />
        </Card>
        <Card className="p-5">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="mt-3 h-10 w-full" />
        </Card>
      </div>
    </div>
  );
}
