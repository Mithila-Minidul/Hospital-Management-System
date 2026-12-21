"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppIcon, type IconName } from "@/components/app-icon";
import { PatientAvatar } from "@/components/patients/patient-avatar";
import { DeletePatientDialog } from "@/components/patients/patient-delete-dialog";
import { PatientDocumentsPanel } from "@/components/patients/patient-documents";
import { PatientHistoryPanel } from "@/components/patients/patient-history";
import { patientName } from "@/components/patients/patient-utils";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClassName } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppSession } from "@/lib/app-session";
import {
  ApiError,
  patientRequest,
  removePatientPhotoRequest,
  uploadPatientPhotoRequest,
  type PatientDetail,
  type PatientHistory,
} from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDate, formatDateOnly, formatNumber } from "@/lib/format";
import { hasAnyPermission } from "@/lib/permissions";

type LoadState = "loading" | "ready" | "error" | "missing";
type TabId = "overview" | "history" | "documents";

function historyTotal(history: PatientHistory | null): number {
  if (!history) return 0;

  return (
    (history.totals?.records ?? history.records?.length ?? 0) +
    (history.totals?.appointments ?? history.appointments?.length ?? 0) +
    (history.totals?.admissions ?? history.admissions?.length ?? 0) +
    (history.totals?.labTests ?? history.labTests?.length ?? 0)
  );
}

export function PatientProfile({ patientId }: { patientId: string }) {
  const router = useRouter();
  const user = useAppSession();
  const canWritePatient = hasAnyPermission(user.permissions, ["patients:write"]);
  const canManageDocuments = hasAnyPermission(user.permissions, ["patients:documents"]);
  const canWriteRecord = hasAnyPermission(user.permissions, ["records:write"]);
  const canDeletePatient = hasAnyPermission(user.permissions, ["patients:delete"]);

  const [patient, setPatient] = useState<PatientDetail | null>(null);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [reloadKey, setReloadKey] = useState(0);
  const [tab, setTab] = useState<TabId>("overview");
  const [photoPending, setPhotoPending] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);

  async function handlePhotoSelected(file: File | undefined) {
    if (!file) return;

    setPhotoPending(true);
    setPhotoError(null);

    try {
      const updated = await uploadPatientPhotoRequest(patientId, file);
      setPatient((current) => (current ? { ...current, ...updated } : current));
    } catch (error) {
      setPhotoError(
        error instanceof ApiError
          ? error.message
          : "Unable to upload the photo. Please try again.",
      );
    } finally {
      setPhotoPending(false);
    }
  }

  async function handlePhotoRemove() {
    setPhotoPending(true);
    setPhotoError(null);

    try {
      const updated = await removePatientPhotoRequest(patientId);
      setPatient((current) => (current ? { ...current, ...updated } : current));
    } catch (error) {
      setPhotoError(
        error instanceof ApiError
          ? error.message
          : "Unable to remove the photo. Please try again.",
      );
    } finally {
      setPhotoPending(false);
    }
  }

  useEffect(() => {
    let active = true;

    patientRequest(patientId)
      .then((data) => {
        if (!active) return;
        setPatient(data);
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
  }, [patientId, reloadKey]);

  if (loadState === "loading") {
    return <PatientProfileSkeleton />;
  }

  if (loadState === "missing") {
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
            Search the registry for the correct patient.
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

  if (loadState === "error" || !patient) {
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
                setReloadKey((key) => key + 1);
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

  const name = patientName(patient);
  const total = historyTotal(patient.history);
  const hasHistory = patient.history !== null;

  const allTabs: {
    id: TabId;
    label: string;
    icon: IconName;
    count?: number;
  }[] = [
    { id: "overview", label: "Overview", icon: "overview" },
    {
      id: "history",
      label: "History",
      icon: "records",
      ...(hasHistory ? { count: total } : {}),
    },
    {
      id: "documents",
      label: "Documents",
      icon: "file",
      count: patient.documents.length,
    },
  ];
  const tabs = allTabs.filter(
    (item) => item.id !== "documents" || canManageDocuments,
  );

  return (
    <div className="enter mx-auto w-full max-w-[1240px]">
      <Link
        href="/patients"
        className="group inline-flex items-center gap-1.5 text-[11px] font-medium text-muted transition-colors hover:text-ink"
      >
        <AppIcon
          name="arrowLeft"
          className="h-3.5 w-3.5 transition-transform duration-150 group-hover:-translate-x-0.5"
        />
        Patients
      </Link>

      <Card className="relative mt-4 overflow-hidden rounded-2xl">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-1/2 bg-[radial-gradient(70%_120%_at_100%_0%,rgba(43,127,186,0.09),transparent_70%)]"
        />

        <div className="relative flex flex-col gap-5 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center">
            <div className="relative w-fit shrink-0">
              <PatientAvatar
                name={name}
                src={patient.photoUrl}
                size="xl"
                className="ring-2 ring-brand-100"
              />
              {canWritePatient ? (
                <>
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    disabled={photoPending}
                    aria-label="Change patient photo"
                    className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border border-line bg-surface text-muted shadow-card transition-colors hover:border-brand-200 hover:text-brand-700 disabled:opacity-60"
                  >
                    <AppIcon
                      name={photoPending ? "refresh" : "upload"}
                      className={cn(
                        "h-3.5 w-3.5",
                        photoPending && "animate-spin",
                      )}
                    />
                  </button>
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={(event) => {
                      void handlePhotoSelected(event.target.files?.[0]);
                      event.target.value = "";
                    }}
                  />
                </>
              ) : null}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="brand">Patient record</Badge>
                <Badge tone="neutral">{patient.gender}</Badge>
                <Badge tone="neutral">{patient.age} years</Badge>
              </div>

              <h1 className="mt-2.5 text-[27px] font-semibold leading-tight tracking-[-0.035em] text-ink sm:text-[30px]">
                {name}
              </h1>

              <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[12px] text-muted">
                <span>Registered {formatDate(patient.createdAt)}</span>
                <span className="text-line-strong" aria-hidden="true">
                  ·
                </span>
                <a
                  href={`tel:${patient.phone.replace(/[^\d+]/g, "")}`}
                  className="inline-flex items-center gap-1.5 font-medium text-brand-700 transition-colors hover:text-brand-800"
                >
                  <AppIcon name="phone" className="h-3.5 w-3.5" />
                  {patient.phone}
                </a>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canWriteRecord ? (
              <Link
                href={`/medical-records/new?patientId=${patient.id}`}
                className={buttonClassName({ className: "h-9" })}
              >
                <AppIcon name="plus" className="h-4 w-4" />
                New record
              </Link>
            ) : null}
            {canWritePatient && patient.photoUrl ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void handlePhotoRemove()}
                disabled={photoPending}
                className="h-9"
              >
                Remove photo
              </Button>
            ) : null}
            {canManageDocuments || canWritePatient ? (
              <>
                {canManageDocuments ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setTab("documents")}
                    className="h-9"
                  >
                    <AppIcon name="upload" className="h-4 w-4" />
                    Add document
                  </Button>
                ) : null}
                {canWritePatient ? (
                  <Link
                    href={`/patients/${patient.id}/edit`}
                    className={buttonClassName({ className: "h-9" })}
                  >
                    <AppIcon name="edit" className="h-4 w-4" />
                    Edit patient
                  </Link>
                ) : null}
              </>
            ) : (
              <Badge tone="neutral" className="h-8 px-3 text-[9px]">
                Read-only access
              </Badge>
            )}
            {canDeletePatient ? (
              <Button
                variant="danger"
                size="sm"
                onClick={() => setDeleteOpen(true)}
                className="h-9"
              >
                <AppIcon name="trash" className="h-4 w-4" />
                Delete patient
              </Button>
            ) : null}
          </div>
        </div>
      </Card>

      {photoError ? (
        <p
          role="alert"
          className="mt-2 rounded-md border border-danger-soft bg-danger-soft/50 px-3 py-2 text-[11.5px] text-danger"
        >
          {photoError}
        </p>
      ) : null}

      <div className="mt-6 border-b border-line">
        <div
          role="tablist"
          aria-label="Patient sections"
          className="scroll-slim -mb-px flex gap-0.5 overflow-x-auto sm:gap-1"
        >
          {tabs.map((item) => {
            const selected = tab === item.id;

            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={`patient-tab-${item.id}`}
                aria-selected={selected}
                aria-controls={`patient-panel-${item.id}`}
                onClick={() => setTab(item.id)}
                className={cn(
                  "relative flex shrink-0 items-center gap-1.5 border-b-2 px-2 py-2.5 text-[12.5px] font-medium transition-colors sm:gap-2 sm:px-3.5",
                  selected
                    ? "border-brand-700 text-ink"
                    : "border-transparent text-muted hover:border-line-strong hover:text-ink",
                )}
              >
                <AppIcon
                  name={item.icon}
                  className={cn(
                    "h-4 w-4",
                    selected ? "text-brand-700" : "text-subtle",
                  )}
                />
                {item.label}
                {typeof item.count === "number" ? (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
                      selected
                        ? "bg-brand-50 text-brand-800"
                        : "bg-slate-100 text-slate-600",
                    )}
                  >
                    {formatNumber(item.count)}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      <div
        key={tab}
        id={`patient-panel-${tab}`}
        role="tabpanel"
        aria-labelledby={`patient-tab-${tab}`}
        className="enter mt-5"
        tabIndex={0}
      >
        {tab === "overview" ? (
          <OverviewPanel
            patient={patient}
            canManageDocuments={canManageDocuments}
            onOpenHistory={() => setTab("history")}
            onOpenDocuments={() => setTab("documents")}
          />
        ) : null}

        {tab === "history" ? (
          patient.history ? (
            <PatientHistoryPanel history={patient.history} />
          ) : (
            <Card className="px-6 py-10 text-center">
              <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                <AppIcon name="lock" className="h-4 w-4" />
              </span>
              <p className="mt-3 text-[13px] font-semibold text-ink">
                Clinical history is not available to your role
              </p>
              <p className="mx-auto mt-1 max-w-[420px] text-[12px] leading-5 text-muted">
                Patient demographics remain available. Ask hospital
                administration if you need clinical access.
              </p>
            </Card>
          )
        ) : null}

        {tab === "documents" && canManageDocuments ? (
          <PatientDocumentsPanel
            patientId={patient.id}
            documents={patient.documents}
            canWrite={canManageDocuments}
            onChange={(documents) =>
              setPatient((current) =>
                current ? { ...current, documents } : current,
              )
            }
          />
        ) : null}
      </div>

      <DeletePatientDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        patientId={patient.id}
        patientName={name}
        onDeleted={() => router.replace("/patients")}
      />
    </div>
  );
}

function OverviewPanel({
  patient,
  canManageDocuments,
  onOpenHistory,
  onOpenDocuments,
}: {
  patient: PatientDetail;
  canManageDocuments: boolean;
  onOpenHistory: () => void;
  onOpenDocuments: () => void;
}) {
  const history = patient.history;

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
      <Card className="overflow-hidden">
        <header className="flex items-center gap-3 border-b border-line px-5 py-4">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
            <AppIcon name="patients" className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-[14px] font-semibold text-ink">Demographics</h2>
            <p className="mt-0.5 text-[11px] text-subtle">
              Identity and contact details on file
            </p>
          </div>
        </header>

        <dl className="grid gap-x-5 gap-y-4 px-5 py-5 sm:grid-cols-2">
          <DetailItem label="Full name">
            {patient.firstName} {patient.lastName}
          </DetailItem>
          <DetailItem label="Date of birth">
            {formatDateOnly(patient.dateOfBirth)}
            <span className="text-muted"> · {patient.age} years</span>
          </DetailItem>
          <DetailItem label="Gender">{patient.gender}</DetailItem>
          <DetailItem label="Phone number">
            <a
              href={`tel:${patient.phone.replace(/[^\d+]/g, "")}`}
              className="font-medium text-brand-700 transition-colors hover:text-brand-800"
            >
              {patient.phone}
            </a>
          </DetailItem>
          <DetailItem label="Registered">
            {formatDate(patient.createdAt)}
          </DetailItem>
          <DetailItem label="Patient ID">
            <span className="break-all font-mono text-[11.5px]">
              {patient.id}
            </span>
          </DetailItem>
          <div className="sm:col-span-2">
            <dt className="text-[9px] font-semibold uppercase tracking-[0.12em] text-subtle">
              Address
            </dt>
            <dd className="mt-1 text-[12.5px] leading-6 text-ink">
              {patient.address ?? (
                <span className="text-muted">No address recorded</span>
              )}
            </dd>
          </div>
        </dl>

        <div className="border-t border-line bg-slate-50/60 px-5 py-3 text-[10.5px] leading-5 text-subtle">
          Patient information is confidential and available only to authorised
          staff.
        </div>
      </Card>

      <div className="space-y-4">
        <Card className="overflow-hidden">
          <header className="flex items-center gap-3 border-b border-line px-5 py-4">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
              <AppIcon name="records" className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-[14px] font-semibold text-ink">
                Care snapshot
              </h2>
              <p className="mt-0.5 text-[11px] text-subtle">
                Activity visible to your role
              </p>
            </div>
          </header>

          {history ? (
            <div className="px-5 py-4">
              <div className="grid grid-cols-2 gap-2.5">
                {history.totals?.records !== undefined ||
                history.records !== undefined ? (
                  <SnapshotTile
                    icon="records"
                    label="Medical records"
                    value={
                      history.totals?.records ?? history.records?.length ?? 0
                    }
                    onClick={onOpenHistory}
                  />
                ) : null}
                {history.totals?.appointments !== undefined ||
                history.appointments !== undefined ? (
                  <SnapshotTile
                    icon="appointments"
                    label="Appointments"
                    value={
                      history.totals?.appointments ??
                      history.appointments?.length ??
                      0
                    }
                    onClick={onOpenHistory}
                  />
                ) : null}
                {history.totals?.admissions !== undefined ||
                history.admissions !== undefined ? (
                  <SnapshotTile
                    icon="admissions"
                    label="Admissions"
                    value={
                      history.totals?.admissions ??
                      history.admissions?.length ??
                      0
                    }
                    onClick={onOpenHistory}
                  />
                ) : null}
                {history.totals?.labTests !== undefined ||
                history.labTests !== undefined ? (
                  <SnapshotTile
                    icon="lab"
                    label="Lab tests"
                    value={
                      history.totals?.labTests ?? history.labTests?.length ?? 0
                    }
                    onClick={onOpenHistory}
                  />
                ) : null}
              </div>

              <button
                type="button"
                onClick={onOpenHistory}
                className="mt-4 inline-flex items-center gap-1 text-[11.5px] font-medium text-brand-700 transition-colors hover:text-brand-800"
              >
                Open medical history
                <AppIcon name="arrowRight" className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div className="px-5 py-5">
              <p className="text-[12px] leading-5 text-muted">
                Your role can view patient demographics. Clinical history is
                hidden until your role includes clinical access.
              </p>
            </div>
          )}
        </Card>

        {canManageDocuments ? (
          <Card className="overflow-hidden">
            <div className="flex items-center gap-3 px-5 py-4">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                <AppIcon name="file" className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-[14px] font-semibold text-ink">Documents</h2>
                <p className="mt-0.5 text-[11px] text-subtle">
                  {patient.documents.length}{" "}
                  {patient.documents.length === 1 ? "file" : "files"} on record
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenDocuments}
                className="inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-[11.5px] font-medium text-brand-700 transition-colors hover:bg-brand-50"
              >
                Open
                <AppIcon name="chevronRight" className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="border-t border-line px-5 py-3 text-[10.5px] leading-5 text-subtle">
              Referral letters, scans and reports can be attached to this record.
            </div>
          </Card>
        ) : null}
      </div>
    </div>
  );
}

function DetailItem({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-[9px] font-semibold uppercase tracking-[0.12em] text-subtle">
        {label}
      </dt>
      <dd className="mt-1 text-[12.5px] leading-6 text-ink">{children}</dd>
    </div>
  );
}

function SnapshotTile({
  icon,
  label,
  value,
  onClick,
}: {
  icon: IconName;
  label: string;
  value: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group rounded-lg border border-line bg-slate-50/60 px-3 py-2.5 text-left transition-colors hover:border-brand-200 hover:bg-brand-50/50"
    >
      <div className="flex items-center gap-1.5 text-subtle">
        <AppIcon name={icon} className="h-3.5 w-3.5 text-brand-700" />
        <span className="text-[9px] font-semibold uppercase tracking-[0.1em]">
          {label}
        </span>
      </div>
      <p className="mt-1.5 text-[20px] font-semibold tracking-[-0.02em] text-ink">
        {formatNumber(value)}
      </p>
    </button>
  );
}

function PatientProfileSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1240px]" aria-busy="true">
      <Skeleton className="h-3 w-20" />
      <Card className="mt-4 rounded-2xl p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <Skeleton className="h-16 w-16 rounded-full" />
          <div className="flex-1 space-y-2.5">
            <Skeleton className="h-4 w-40 max-w-[50%]" />
            <Skeleton className="h-6 w-64 max-w-[70%]" />
            <Skeleton className="h-3.5 w-80 max-w-full" />
          </div>
        </div>
      </Card>
      <div className="mt-6 flex gap-3 border-b border-line pb-2.5">
        {Array.from({ length: 3 }).map((_, index) => (
          <Skeleton key={index} className="h-5 w-24" />
        ))}
      </div>
      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <Card className="p-5">
          <Skeleton className="h-4 w-36" />
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="space-y-2">
                <Skeleton className="h-2.5 w-20" />
                <Skeleton className="h-4 w-32 max-w-full" />
              </div>
            ))}
          </div>
        </Card>
        <Card className="p-5">
          <Skeleton className="h-4 w-28" />
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-20 w-full rounded-lg" />
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
