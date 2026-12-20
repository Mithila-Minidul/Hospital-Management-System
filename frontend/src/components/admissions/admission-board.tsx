"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AdmitPatientModal } from "@/components/admissions/admit-patient-modal";
import {
  admissionTabs,
  occupancyPercent,
  wardTypeLabel,
} from "@/components/admissions/admission-utils";
import { AppIcon } from "@/components/app-icon";
import { PatientAvatar } from "@/components/patients/patient-avatar";
import { SectionPage } from "@/components/section-page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppSession } from "@/lib/app-session";
import {
  admissionBoardRequest,
  type AdmissionBoard,
  type AdmissionDetail,
  type AdmissionBed,
  type WardSummary,
} from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatCurrency, formatNumber } from "@/lib/format";
import { hasAnyPermission } from "@/lib/permissions";

type Status = "loading" | "ready" | "error";

export function AdmissionBoardView() {
  const router = useRouter();
  const user = useAppSession();
  const canManage = hasAnyPermission(user.permissions, ["admissions:manage"]);
  const canConfigure = hasAnyPermission(user.permissions, ["admissions:configure"]);

  const [board, setBoard] = useState<AdmissionBoard | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState(false);
  const [admitOpen, setAdmitOpen] = useState(false);
  const [preset, setPreset] = useState({ wardId: "", bedId: "" });

  const boardRef = useRef<AdmissionBoard | null>(null);
  const requestId = useRef(0);

  const load = useCallback(() => {
    const id = ++requestId.current;

    return admissionBoardRequest()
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

  function openAdmit(wardId = "", bedId = "") {
    setPreset({ wardId, bedId });
    setAdmitOpen(true);
  }

  function handleAdmitted(admission: AdmissionDetail) {
    setAdmitOpen(false);
    router.push(`/admissions/${admission.id}`);
  }

  const actions = (
    <>
      {board ? (
        <Badge tone="brand" className="h-9 px-3 text-[10px]">
          {formatNumber(board.summary.active)} inpatients
        </Badge>
      ) : null}
      {canManage ? (
        <Button onClick={() => openAdmit()} className="h-9 px-3.5">
          <AppIcon name="plus" className="h-4 w-4" />
          Admit patient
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
    content = <BoardSkeleton />;
  } else if (status === "error" || !board) {
    content = (
      <Card className="p-5 sm:p-6">
        <EmptyState
          icon={<AppIcon name="alert" className="h-5 w-5" />}
          title="We couldn't load the occupancy board"
          description="The admissions service did not respond. Check that the backend is running, then try again."
          action={
            <Button variant="secondary" onClick={() => void load()}>
              Try again
            </Button>
          }
        />
      </Card>
    );
  } else {
    const activeWards = board.wards.filter((ward) => ward.isActive);

    content = (
      <>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            icon="patients"
            label="Inpatients"
            value={formatNumber(board.summary.active)}
            detail={`${formatNumber(board.summary.admittedToday)} admitted today`}
          />
          <StatCard
            icon="admissions"
            label="Bed occupancy"
            value={`${board.summary.occupancyRate}%`}
            detail={`${formatNumber(board.summary.occupiedBeds)} of ${formatNumber(
              board.summary.beds,
            )} beds in use`}
          />
          <StatCard
            icon="building"
            label="Available beds"
            value={formatNumber(board.summary.availableBeds)}
            detail={`${formatNumber(board.summary.wards)} active wards`}
          />
          <StatCard
            icon="check"
            label="Discharges today"
            value={formatNumber(board.summary.dischargesToday)}
            detail="Bills prepared for finance"
          />
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-[11px] text-muted">
            <LegendDot className="bg-brand-500" label="Occupied" />
            <LegendDot className="bg-success" label="Available" />
            <LegendDot className="bg-slate-300" label="Closed" />
          </div>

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
            Refresh board
          </Button>
        </div>

        {refreshError ? (
          <p
            role="status"
            className="mt-3 rounded-lg border border-amber-200 bg-warning-soft px-3 py-2 text-[12px] text-warning"
          >
            Could not refresh the board — showing the last known occupancy.
          </p>
        ) : null}

        {activeWards.length === 0 ? (
          <Card className="mt-4 p-5 sm:p-6">
            <EmptyState
              icon={<AppIcon name="building" className="h-5 w-5" />}
              title="No wards configured yet"
              description="Add wards and beds before admitting the first inpatient."
              action={
                canConfigure ? (
                  <Link
                    href="/admissions/wards"
                    className="inline-flex h-9 items-center gap-2 rounded-md bg-brand-700 px-3.5 text-sm font-medium text-white transition-colors hover:bg-brand-800"
                  >
                    <AppIcon name="building" className="h-4 w-4" />
                    Configure wards
                  </Link>
                ) : null
              }
            />
          </Card>
        ) : (
          <div
            aria-busy={refreshing}
            className={cn(
              "mt-4 grid gap-4 transition-opacity duration-200 xl:grid-cols-2",
              refreshing && "opacity-60",
            )}
          >
            {activeWards.map((ward) => (
              <WardCard
                key={ward.id}
                ward={ward}
                canManage={canManage}
                canConfigure={canConfigure}
                onAdmit={(bedId) => openAdmit(ward.id, bedId)}
              />
            ))}
          </div>
        )}

        {board.unassigned.length > 0 ? (
          <Card className="mt-4 overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
              <div>
                <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
                  Awaiting bed allocation
                </h2>
                <p className="mt-1 text-[12px] text-muted">
                  These admissions have no bed assigned.
                </p>
              </div>
              <Badge tone="warning">{board.unassigned.length}</Badge>
            </div>
            <ul className="divide-y divide-line">
              {board.unassigned.map((entry) => (
                <li key={entry.admissionId}>
                  <Link
                    href={`/admissions/${entry.admissionId}`}
                    className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-brand-50/40"
                  >
                    <PatientAvatar
                      name={entry.patient.fullName}
                      src={entry.patient.photoUrl}
                      size="sm"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold text-ink">
                        {entry.patient.fullName}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-muted">
                        {entry.wardName ?? "No ward"} · {entry.patient.age} yrs ·{" "}
                        {entry.patient.gender}
                      </span>
                    </span>
                    <AppIcon name="chevronRight" className="h-4 w-4 text-subtle" />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        ) : null}

        <p className="mt-4 text-[11px] text-subtle">
          Occupancy updates as patients are admitted, transferred and discharged. Every
          movement is recorded in the audit trail.
        </p>
      </>
    );
  }

  return (
    <SectionPage
      title="Admissions"
      description="Live ward occupancy, bed allocation and the daily inpatient list. Admit, transfer and discharge patients with a complete movement history."
      actions={actions}
      tabs={admissionTabs(canConfigure)}
    >
      {content}

      {admitOpen && board ? (
        <AdmitPatientModal
          open={admitOpen}
          onClose={() => setAdmitOpen(false)}
          wards={board.wards}
          presetWardId={preset.wardId}
          presetBedId={preset.bedId}
          onSuccess={handleAdmitted}
        />
      ) : null}
    </SectionPage>
  );
}

function WardCard({
  ward,
  canManage,
  canConfigure,
  onAdmit,
}: {
  ward: WardSummary;
  canManage: boolean;
  canConfigure: boolean;
  onAdmit: (bedId: string) => void;
}) {
  const percent = occupancyPercent(ward);

  return (
    <Card className="overflow-hidden">
      <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
            <AppIcon name="building" className="h-[18px] w-[18px]" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-[15px] font-semibold tracking-[-0.01em] text-ink">
                {ward.name}
              </h2>
              <Badge tone="neutral" className="text-[9px]">
                {ward.typeLabel || wardTypeLabel(ward.type)}
              </Badge>
            </div>
            <p className="mt-1 truncate text-[11.5px] text-muted">
              {ward.floor ?? "Floor not set"} · {formatCurrency(ward.dailyRate)} per night
            </p>
          </div>
        </div>

        <div className="shrink-0 text-right">
          <p className="text-[17px] font-semibold leading-none tracking-[-0.02em] text-ink">
            {ward.occupiedBeds}
            <span className="text-[12px] font-normal text-subtle">
              /{ward.bedCount}
            </span>
          </p>
          <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
            Occupied
          </p>
        </div>
      </div>

      <div className="px-5 pt-3.5">
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
          <div
            className={cn(
              "h-full rounded-full transition-all duration-500",
              percent >= 90 ? "bg-danger" : percent >= 70 ? "bg-warning" : "bg-brand-500",
            )}
            style={{ width: `${percent}%` }}
          />
        </div>
        <div className="mt-2 flex items-center justify-between text-[10.5px] text-subtle">
          <span>{percent}% occupied</span>
          <span>
            {ward.bedCount - ward.occupiedBeds} bed
            {ward.bedCount - ward.occupiedBeds === 1 ? "" : "s"} free
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 px-5 py-4 sm:grid-cols-3">
        {ward.beds.length === 0 ? (
          <div className="col-span-full rounded-lg border border-dashed border-line-strong px-3 py-4 text-center text-[11.5px] text-muted">
            No beds configured for this ward.
          </div>
        ) : (
          ward.beds.map((bed) => (
            <BedTile
              key={bed.id}
              bed={bed}
              canManage={canManage}
              onAdmit={() => onAdmit(bed.id)}
            />
          ))
        )}
      </div>

      {canConfigure ? (
        <div className="border-t border-line px-5 py-2.5 text-right">
          <Link
            href="/admissions/wards"
            className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-700 transition-colors hover:text-brand-800"
          >
            Manage beds
            <AppIcon name="chevronRight" className="h-3 w-3" />
          </Link>
        </div>
      ) : null}
    </Card>
  );
}

function BedTile({
  bed,
  canManage,
  onAdmit,
}: {
  bed: AdmissionBed;
  canManage: boolean;
  onAdmit: () => void;
}) {
  if (bed.status === "OCCUPIED" && bed.occupant) {
    return (
      <Link
        href={`/admissions/${bed.occupant.admissionId}`}
        title={`${bed.label} · ${bed.occupant.patient.fullName}`}
        className="group flex min-h-[58px] flex-col justify-between rounded-lg border border-brand-200 bg-brand-50/70 px-2.5 py-2 transition-colors hover:border-brand-400 hover:bg-brand-50"
      >
        <span className="flex items-center justify-between gap-1">
          <span className="truncate text-[10.5px] font-semibold uppercase tracking-[0.08em] text-brand-700">
            {bed.label}
          </span>
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
        </span>
        <span className="mt-1 flex items-center gap-1.5">
          <PatientAvatar
            name={bed.occupant.patient.fullName}
            src={bed.occupant.patient.photoUrl}
            size="xs"
            className="h-4 w-4 text-[7px]"
          />
          <span className="truncate text-[12px] font-medium text-ink">
            {bed.occupant.patient.firstName}{" "}
            {bed.occupant.patient.lastName.charAt(0)}.
          </span>
        </span>
      </Link>
    );
  }

  if (bed.status === "INACTIVE") {
    return (
      <div className="flex min-h-[58px] flex-col justify-between rounded-lg border border-line bg-slate-50 px-2.5 py-2 text-subtle">
        <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em]">
          {bed.label}
        </span>
        <span className="mt-1 text-[11px]">Closed</span>
      </div>
    );
  }

  const body = (
    <>
      <span className="flex items-center justify-between gap-1">
        <span className="truncate text-[10.5px] font-semibold uppercase tracking-[0.08em] text-success">
          {bed.label}
        </span>
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-success" />
      </span>
      <span className="mt-1 flex items-center gap-1 text-[11.5px] font-medium text-muted">
        <AppIcon name="plus" className="h-3 w-3 text-success" />
        Available
      </span>
    </>
  );

  const className =
    "flex min-h-[58px] flex-col justify-between rounded-lg border border-dashed border-line-strong bg-surface px-2.5 py-2 text-left transition-colors";

  return canManage ? (
    <button
      type="button"
      onClick={onAdmit}
      title={`Admit to ${bed.label}`}
      className={cn(
        className,
        "hover:border-success/60 hover:bg-success-soft/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
      )}
    >
      {body}
    </button>
  ) : (
    <div className={className}>{body}</div>
  );
}

function StatCard({
  icon,
  label,
  value,
  detail,
}: {
  icon: "patients" | "admissions" | "building" | "check";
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

function BoardSkeleton() {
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

      <div className="mt-5 grid gap-4 xl:grid-cols-2">
        {Array.from({ length: 2 }).map((_, index) => (
          <Card key={index} className="overflow-hidden">
            <div className="flex items-center gap-3 border-b border-line px-5 py-4">
              <Skeleton className="h-9 w-9 rounded-lg" />
              <div className="space-y-2">
                <Skeleton className="h-3.5 w-36" />
                <Skeleton className="h-3 w-48" />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 px-5 py-4">
              {Array.from({ length: 6 }).map((__, bed) => (
                <Skeleton key={bed} className="h-[58px] rounded-lg" />
              ))}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
