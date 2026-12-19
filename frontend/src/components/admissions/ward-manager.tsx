"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import {
  WARD_TYPE_OPTIONS,
  admissionTabs,
  wardTypeLabel,
} from "@/components/admissions/admission-utils";
import { AppIcon } from "@/components/app-icon";
import { PatientAvatar } from "@/components/patients/patient-avatar";
import { ConfirmDialog, Modal } from "@/components/staff/staff-dialog";
import { SectionPage } from "@/components/section-page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Input, inputClassName } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { useAppSession } from "@/lib/app-session";
import {
  ApiError,
  addBedRequest,
  createWardRequest,
  deleteBedRequest,
  deleteWardRequest,
  updateBedRequest,
  updateWardRequest,
  wardsRequest,
  type AdmissionBed,
  type WardSummary,
  type WardType,
} from "@/lib/api";
import { formatCurrency, formatNumber } from "@/lib/format";
import { hasAnyPermission } from "@/lib/permissions";

type Status = "loading" | "ready" | "error";

export function WardManager() {
  const user = useAppSession();
  const canConfigure = hasAnyPermission(user.permissions, ["admissions:configure"]);

  const [wards, setWards] = useState<WardSummary[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [wardDialog, setWardDialog] = useState<{
    ward: WardSummary | null;
  } | null>(null);
  const [bedDialog, setBedDialog] = useState<{
    ward: WardSummary;
    bed: AdmissionBed | null;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<
    { kind: "ward"; ward: WardSummary } | { kind: "bed"; ward: WardSummary; bed: AdmissionBed } | null
  >(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const load = useCallback(() => {
    return wardsRequest()
      .then((data) => {
        setWards(data.items);
        setStatus("ready");
      })
      .catch(() => {
        setStatus("error");
      });
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const totals = useMemo(() => {
    const beds = wards.reduce((sum, ward) => sum + ward.bedCount, 0);
    const occupied = wards.reduce((sum, ward) => sum + ward.occupiedBeds, 0);
    return { beds, occupied };
  }, [wards]);

  async function confirmDelete() {
    if (!deleteTarget) return;

    setDeleting(true);
    setDeleteError(null);

    try {
      if (deleteTarget.kind === "ward") {
        await deleteWardRequest(deleteTarget.ward.id);
      } else {
        await deleteBedRequest(deleteTarget.bed.id);
      }

      setDeleteTarget(null);
      await load();
    } catch (error) {
      setDeleteError(
        error instanceof ApiError
          ? error.message
          : "The item could not be removed. Please try again.",
      );
    } finally {
      setDeleting(false);
    }
  }

  let content: ReactNode;

  if (status === "loading") {
    content = (
      <div aria-busy="true" className="space-y-4">
        {Array.from({ length: 2 }).map((_, index) => (
          <Card key={index} className="p-5">
            <div className="flex items-center gap-3">
              <Skeleton className="h-9 w-9 rounded-lg" />
              <div className="space-y-2">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3 w-56" />
              </div>
            </div>
            <div className="mt-4 space-y-2">
              <Skeleton className="h-11 w-full rounded-lg" />
              <Skeleton className="h-11 w-full rounded-lg" />
            </div>
          </Card>
        ))}
      </div>
    );
  } else if (status === "error") {
    content = (
      <Card className="p-5 sm:p-6">
        <EmptyState
          icon={<AppIcon name="alert" className="h-5 w-5" />}
          title="We couldn't load the ward configuration"
          description="The admissions service did not respond. Check that the backend is running, then try again."
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setStatus("loading");
                void load();
              }}
            >
              Try again
            </Button>
          }
        />
      </Card>
    );
  } else if (wards.length === 0) {
    content = (
      <Card className="p-5 sm:p-6">
        <EmptyState
          icon={<AppIcon name="building" className="h-5 w-5" />}
          title="No wards configured yet"
          description="Create the first ward, set its nightly rate and add beds to start admitting patients."
          action={
            canConfigure ? (
              <Button onClick={() => setWardDialog({ ward: null })} className="h-9">
                <AppIcon name="plus" className="h-4 w-4" />
                Add ward
              </Button>
            ) : null
          }
        />
      </Card>
    );
  } else {
    content = (
      <div className="space-y-4">
        {!canConfigure ? (
          <div className="rounded-lg border border-line bg-slate-50/70 px-4 py-3 text-[12px] text-muted">
            You can review the ward layout, but administrator access is required to add,
            edit or close wards and beds.
          </div>
        ) : null}

        {wards.map((ward) => (
          <WardSetupCard
            key={ward.id}
            ward={ward}
            canConfigure={canConfigure}
            onEditWard={() => setWardDialog({ ward })}
            onDeleteWard={() => {
              setDeleteError(null);
              setDeleteTarget({ kind: "ward", ward });
            }}
            onAddBed={() => setBedDialog({ ward, bed: null })}
            onEditBed={(bed) => setBedDialog({ ward, bed })}
            onDeleteBed={(bed) => {
              setDeleteError(null);
              setDeleteTarget({ kind: "bed", ward, bed });
            }}
          />
        ))}
      </div>
    );
  }

  return (
    <SectionPage
      title="Admissions"
      description="Configure the inpatient layout, nightly ward rates and bed availability used by the occupancy board."
      tabs={admissionTabs(canConfigure)}
      actions={
        <>
          {wards.length > 0 ? (
            <Badge tone="neutral" className="h-9 px-3 text-[10px]">
              {formatNumber(totals.beds)} beds · {formatNumber(totals.occupied)} occupied
            </Badge>
          ) : null}
          {canConfigure ? (
            <Button
              onClick={() => setWardDialog({ ward: null })}
              className="h-9 px-3.5"
            >
              <AppIcon name="plus" className="h-4 w-4" />
              Add ward
            </Button>
          ) : (
            <Badge tone="neutral" className="h-8 px-3 text-[9px]">
              Read-only access
            </Badge>
          )}
        </>
      }
    >
      {content}

      <p className="mt-4 text-[11px] text-subtle">
        Wards with admitted patients cannot be closed, and beds with active patients cannot
        be removed. Historical admissions keep their ward and bed labels.
      </p>

      {wardDialog ? (
        <WardDialog
          open
          ward={wardDialog.ward}
          onClose={() => setWardDialog(null)}
          onSaved={async () => {
            setWardDialog(null);
            await load();
          }}
        />
      ) : null}

      {bedDialog ? (
        <BedDialog
          open
          ward={bedDialog.ward}
          bed={bedDialog.bed}
          onClose={() => setBedDialog(null)}
          onSaved={async () => {
            setBedDialog(null);
            await load();
          }}
        />
      ) : null}

      <ConfirmDialog
        open={deleteTarget !== null}
        title={
          deleteTarget?.kind === "bed" ? "Remove this bed?" : "Delete this ward?"
        }
        description={
          deleteTarget?.kind === "bed" ? (
            <>
              Bed <strong>{deleteTarget.bed.label}</strong> in {deleteTarget.ward.name} will
              be removed from the occupancy board. Beds with admission history cannot be
              deleted.
            </>
          ) : deleteTarget?.kind === "ward" ? (
            <>
              <strong>{deleteTarget.ward.name}</strong> and its bed layout will be removed.
              Wards with beds or admission history cannot be deleted.
            </>
          ) : null
        }
        confirmLabel="Remove"
        onConfirm={() => void confirmDelete()}
        onClose={() => {
          if (deleting) return;
          setDeleteTarget(null);
          setDeleteError(null);
        }}
        pending={deleting}
        error={deleteError}
      />
    </SectionPage>
  );
}

function WardSetupCard({
  ward,
  canConfigure,
  onEditWard,
  onDeleteWard,
  onAddBed,
  onEditBed,
  onDeleteBed,
}: {
  ward: WardSummary;
  canConfigure: boolean;
  onEditWard: () => void;
  onDeleteWard: () => void;
  onAddBed: () => void;
  onEditBed: (bed: AdmissionBed) => void;
  onDeleteBed: (bed: AdmissionBed) => void;
}) {
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-line px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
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
              {!ward.isActive ? (
                <Badge tone="warning" className="text-[9px]">
                  Closed
                </Badge>
              ) : null}
            </div>
            <p className="mt-1 text-[11.5px] text-muted">
              {ward.floor ?? "Floor not set"} ·{" "}
              {formatCurrency(ward.dailyRate)} per night · {ward.occupiedBeds}/
              {ward.bedCount} beds occupied
            </p>
            {ward.description ? (
              <p className="mt-1.5 max-w-xl text-[12px] leading-5 text-muted">
                {ward.description}
              </p>
            ) : null}
          </div>
        </div>

        {canConfigure ? (
          <div className="flex shrink-0 items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={onEditWard}
              aria-label={`Edit ${ward.name}`}
              className="h-8 w-8 px-0"
            >
              <AppIcon name="edit" className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={onDeleteWard}
              aria-label={`Delete ${ward.name}`}
              className="h-8 w-8 px-0 text-danger hover:bg-danger-soft hover:text-danger"
            >
              <AppIcon name="trash" className="h-3.5 w-3.5" />
            </Button>
          </div>
        ) : null}
      </div>

      <div className="p-4 sm:p-5">
        {ward.beds.length === 0 ? (
          <div className="rounded-lg border border-dashed border-line-strong px-4 py-6 text-center">
            <p className="text-[12.5px] font-medium text-ink">No beds yet</p>
            <p className="mt-1 text-[11.5px] text-muted">
              Add beds so this ward can appear on the occupancy board.
            </p>
            {canConfigure ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={onAddBed}
                className="mt-3 h-8"
              >
                <AppIcon name="plus" className="h-3.5 w-3.5" />
                Add first bed
              </Button>
            ) : null}
          </div>
        ) : (
          <ul className="space-y-2">
            {ward.beds.map((bed) => (
              <li
                key={bed.id}
                className={cn(
                  "flex flex-wrap items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5",
                  bed.status === "OCCUPIED"
                    ? "border-brand-200 bg-brand-50/50"
                    : bed.status === "INACTIVE"
                      ? "border-line bg-slate-50"
                      : "border-line bg-surface",
                )}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[10.5px] font-semibold",
                      bed.status === "OCCUPIED"
                        ? "bg-brand-100 text-brand-800"
                        : bed.status === "INACTIVE"
                          ? "bg-slate-200 text-slate-500"
                          : "bg-success-soft text-success",
                    )}
                  >
                    {bed.label.slice(0, 3)}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-medium text-ink">
                      Bed {bed.label}
                      {bed.notes ? (
                        <span className="font-normal text-muted"> · {bed.notes}</span>
                      ) : null}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-muted">
                      {bed.occupant ? (
                        <>
                          <PatientAvatar
                            name={bed.occupant.patient.fullName}
                            src={bed.occupant.patient.photoUrl}
                            size="xs"
                            className="h-3.5 w-3.5 text-[6px]"
                          />
                          <span className="truncate">
                            {bed.occupant.patient.fullName}
                          </span>
                        </>
                      ) : bed.status === "INACTIVE" ? (
                        "Closed for admissions"
                      ) : (
                        "Available"
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Badge
                    tone={
                      bed.status === "OCCUPIED"
                        ? "brand"
                        : bed.status === "INACTIVE"
                          ? "neutral"
                          : "success"
                    }
                    className="text-[9px]"
                  >
                    {bed.status === "OCCUPIED"
                      ? "Occupied"
                      : bed.status === "INACTIVE"
                        ? "Closed"
                        : "Available"}
                  </Badge>

                  {bed.occupant ? (
                    <Link
                      href={`/admissions/${bed.occupant.admissionId}`}
                      className="text-[11px] font-medium text-brand-700 transition-colors hover:text-brand-800"
                    >
                      Open stay
                    </Link>
                  ) : null}

                  {canConfigure ? (
                    <div className="flex items-center gap-0.5">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onEditBed(bed)}
                        aria-label={`Edit bed ${bed.label}`}
                        className="h-7 w-7 px-0"
                      >
                        <AppIcon name="edit" className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onDeleteBed(bed)}
                        aria-label={`Delete bed ${bed.label}`}
                        className="h-7 w-7 px-0 text-danger hover:bg-danger-soft hover:text-danger"
                      >
                        <AppIcon name="trash" className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}

        {canConfigure && ward.beds.length > 0 ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={onAddBed}
            className="mt-3 h-8"
          >
            <AppIcon name="plus" className="h-3.5 w-3.5" />
            Add bed
          </Button>
        ) : null}
      </div>
    </Card>
  );
}

function WardDialog({
  open,
  ward,
  onClose,
  onSaved,
}: {
  open: boolean;
  ward: WardSummary | null;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}) {
  const [name, setName] = useState(ward?.name ?? "");
  const [type, setType] = useState<WardType>(ward?.type ?? "GENERAL");
  const [floor, setFloor] = useState(ward?.floor ?? "");
  const [dailyRate, setDailyRate] = useState(
    ward ? String(ward.dailyRate) : "6500",
  );
  const [description, setDescription] = useState(ward?.description ?? "");
  const [isActive, setIsActive] = useState(ward?.isActive ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (name.trim().length < 2) {
      setError("Enter a ward name with at least 2 characters.");
      return;
    }

    const rate = Number(dailyRate);

    if (!Number.isFinite(rate) || rate < 0) {
      setError("Enter a valid nightly rate.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const input = {
        name: name.trim(),
        type,
        floor: floor.trim() || undefined,
        description: description.trim() || undefined,
        dailyRate: rate,
      };

      if (ward) {
        await updateWardRequest(ward.id, { ...input, isActive });
      } else {
        await createWardRequest(input);
      }

      await onSaved();
    } catch (submitError) {
      setError(
        submitError instanceof ApiError
          ? submitError.message
          : "The ward could not be saved. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={ward ? `Edit ${ward.name}` : "Add ward"}
      description={
        ward
          ? "Update the ward profile, nightly rate and availability."
          : "Create a ward for the inpatient occupancy board."
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving} className="h-9">
            Cancel
          </Button>
          <Button onClick={() => void submit()} disabled={saving} className="h-9">
            {saving ? "Saving…" : ward ? "Save ward" : "Create ward"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="ward-name" label="Ward name" required>
            <Input
              id="ward-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={120}
              placeholder="e.g. Ward 6"
            />
          </Field>

          <Field id="ward-type" label="Ward type" required>
            <div className="relative">
              <select
                id="ward-type"
                value={type}
                onChange={(event) => setType(event.target.value as WardType)}
                className={cn(inputClassName, "appearance-none pr-8 text-[13px]")}
              >
                {WARD_TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <AppIcon
                name="chevronDown"
                className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-subtle"
              />
            </div>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="ward-floor" label="Floor / location">
            <Input
              id="ward-floor"
              value={floor}
              onChange={(event) => setFloor(event.target.value)}
              maxLength={120}
              placeholder="e.g. Level 6 · East Wing"
            />
          </Field>

          <Field
            id="ward-rate"
            label="Nightly rate (Rs)"
            required
            hint="Used for the discharge bill estimate."
          >
            <Input
              id="ward-rate"
              type="number"
              min={0}
              step="0.01"
              value={dailyRate}
              onChange={(event) => setDailyRate(event.target.value)}
            />
          </Field>
        </div>

        <Field id="ward-description" label="Description">
          <textarea
            id="ward-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={3}
            maxLength={500}
            className={cn(inputClassName, "h-auto resize-y py-2 leading-6")}
            placeholder="Care profile, staffing and special facilities…"
          />
        </Field>

        {ward ? (
          <label className="flex items-center gap-2.5 rounded-lg border border-line bg-slate-50/60 px-3.5 py-3">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(event) => setIsActive(event.target.checked)}
              className="h-4 w-4 rounded border-line-strong accent-brand-700"
            />
            <span>
              <span className="block text-[12.5px] font-medium text-ink">
                Open for admissions
              </span>
              <span className="mt-0.5 block text-[11px] text-muted">
                Closing a ward hides it from the occupancy board.
              </span>
            </span>
          </label>
        ) : null}

        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-danger-soft px-3 py-2.5 text-[12.5px] leading-5 text-danger"
          >
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

function BedDialog({
  open,
  ward,
  bed,
  onClose,
  onSaved,
}: {
  open: boolean;
  ward: WardSummary;
  bed: AdmissionBed | null;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}) {
  const [label, setLabel] = useState(bed?.label ?? "");
  const [notes, setNotes] = useState(bed?.notes ?? "");
  const [isActive, setIsActive] = useState(bed?.isActive ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!label.trim()) {
      setError("Enter a bed label.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      if (bed) {
        await updateBedRequest(bed.id, {
          label: label.trim(),
          notes: notes.trim() || undefined,
          isActive,
        });
      } else {
        await addBedRequest(ward.id, {
          label: label.trim(),
          notes: notes.trim() || undefined,
        });
      }

      await onSaved();
    } catch (submitError) {
      setError(
        submitError instanceof ApiError
          ? submitError.message
          : "The bed could not be saved. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={bed ? `Edit bed ${bed.label}` : `Add bed to ${ward.name}`}
      description="Bed labels appear on the occupancy board and in patient history."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving} className="h-9">
            Cancel
          </Button>
          <Button onClick={() => void submit()} disabled={saving} className="h-9">
            {saving ? "Saving…" : bed ? "Save bed" : "Add bed"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field
          id="bed-label"
          label="Bed label"
          required
          hint="Short and unique within the ward, for example 12A or ICU-03."
        >
          <Input
            id="bed-label"
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            maxLength={32}
            placeholder="e.g. 12A"
          />
        </Field>

        <Field id="bed-notes" label="Notes">
          <Input
            id="bed-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            maxLength={500}
            placeholder="e.g. Window bed, oxygen point"
          />
        </Field>

        {bed ? (
          <label className="flex items-center gap-2.5 rounded-lg border border-line bg-slate-50/60 px-3.5 py-3">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(event) => setIsActive(event.target.checked)}
              disabled={bed.status === "OCCUPIED"}
              className="h-4 w-4 rounded border-line-strong accent-brand-700"
            />
            <span>
              <span className="block text-[12.5px] font-medium text-ink">
                Bed available for admission
              </span>
              <span className="mt-0.5 block text-[11px] text-muted">
                {bed.status === "OCCUPIED"
                  ? "Move the patient to another bed before closing this one."
                  : "Closed beds stay in the layout but cannot be allocated."}
              </span>
            </span>
          </label>
        ) : null}

        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-danger-soft px-3 py-2.5 text-[12.5px] leading-5 text-danger"
          >
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
