"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { AppIcon } from "@/components/app-icon";
import {
  LAB_CATEGORY_OPTIONS,
  LAB_SAMPLE_OPTIONS,
  labTabs,
} from "@/components/laboratory/laboratory-utils";
import { SectionPage } from "@/components/section-page";
import { ConfirmDialog, Modal } from "@/components/staff/staff-dialog";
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
  createLabCatalogRequest,
  deleteLabCatalogRequest,
  labCatalogRequest,
  updateLabCatalogRequest,
  type LabCatalogEntry,
  type LabCategory,
  type LabSampleType,
} from "@/lib/api";
import { formatCurrency, formatNumber } from "@/lib/format";
import { hasAnyPermission } from "@/lib/permissions";

type Status = "loading" | "ready" | "error";

export function LabCatalogManager() {
  const user = useAppSession();
  const canConfigure = hasAnyPermission(user.permissions, ["lab:configure"]);

  const [entries, setEntries] = useState<LabCatalogEntry[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [dialog, setDialog] = useState<{ entry: LabCatalogEntry | null } | null>(
    null,
  );
  const [deleteTarget, setDeleteTarget] = useState<LabCatalogEntry | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const load = useCallback(() => {
    return labCatalogRequest()
      .then((data) => {
        setEntries(data.items);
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
    const active = entries.filter((entry) => entry.isActive).length;
    return { active, total: entries.length };
  }, [entries]);

  async function confirmDelete() {
    if (!deleteTarget) return;

    setDeleting(true);
    setDeleteError(null);

    try {
      await deleteLabCatalogRequest(deleteTarget.id);
      setDeleteTarget(null);
      await load();
    } catch (error) {
      setDeleteError(
        error instanceof ApiError
          ? error.message
          : "The test could not be removed. Please try again.",
      );
    } finally {
      setDeleting(false);
    }
  }

  let content: ReactNode;

  if (status === "loading") {
    content = (
      <div aria-busy="true" className="space-y-4">
        {Array.from({ length: 3 }).map((_, index) => (
          <Card key={index} className="p-5">
            <div className="flex items-center gap-3">
              <Skeleton className="h-9 w-9 rounded-lg" />
              <div className="space-y-2">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3 w-56" />
              </div>
            </div>
            <Skeleton className="mt-4 h-12 w-full rounded-lg" />
          </Card>
        ))}
      </div>
    );
  } else if (status === "error") {
    content = (
      <Card className="p-5 sm:p-6">
        <EmptyState
          icon={<AppIcon name="alert" className="h-5 w-5" />}
          title="We couldn't load the test catalogue"
          description="The laboratory service did not respond. Check that the backend is running, then try again."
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
  } else if (entries.length === 0) {
    content = (
      <Card className="p-5 sm:p-6">
        <EmptyState
          icon={<AppIcon name="lab" className="h-5 w-5" />}
          title="No tests in the catalogue yet"
          description="Add the tests your laboratory offers so clinicians can raise orders against them."
          action={
            canConfigure ? (
              <Button onClick={() => setDialog({ entry: null })} className="h-9">
                <AppIcon name="plus" className="h-4 w-4" />
                Add test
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
            You can review the test catalogue, but administrator access is
            required to add, edit or deactivate tests.
          </div>
        ) : null}

        <Card className="overflow-hidden">
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[900px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line bg-slate-50/70">
                  {[
                    "Test",
                    "Category",
                    "Sample",
                    "Price",
                    "Turnaround",
                    "Orders",
                    "Status",
                  ].map((heading) => (
                    <th
                      key={heading}
                      scope="col"
                      className="px-4 py-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-subtle first:pl-6 last:pr-6"
                    >
                      {heading}
                    </th>
                  ))}
                  <th scope="col" className="w-20 px-4 py-3">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {entries.map((entry) => (
                  <tr key={entry.id} className="transition-colors hover:bg-brand-50/30">
                    <td className="px-4 py-3.5 pl-6">
                      <p className="text-[13px] font-semibold text-ink">
                        {entry.name}
                      </p>
                      {entry.referenceRange ? (
                        <p className="mt-0.5 max-w-[280px] truncate text-[10.5px] text-subtle">
                          {entry.referenceRange}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3.5 text-[12px] text-muted">
                      {entry.categoryLabel}
                    </td>
                    <td className="px-4 py-3.5 text-[12px] text-muted">
                      {entry.sampleTypeLabel}
                    </td>
                    <td className="px-4 py-3.5 text-[12px] font-medium text-ink">
                      {formatCurrency(entry.price)}
                    </td>
                    <td className="px-4 py-3.5 text-[12px] text-muted">
                      {entry.turnaroundHours} h
                    </td>
                    <td className="px-4 py-3.5 text-[12px] text-muted">
                      {formatNumber(entry.testCount)}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge
                        tone={entry.isActive ? "success" : "neutral"}
                        className="text-[9px]"
                      >
                        {entry.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 pr-6">
                      {canConfigure ? (
                        <div className="flex items-center justify-end gap-0.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDialog({ entry })}
                            aria-label={`Edit ${entry.name}`}
                            className="h-8 w-8 px-0"
                          >
                            <AppIcon name="edit" className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setDeleteError(null);
                              setDeleteTarget(entry);
                            }}
                            aria-label={`Delete ${entry.name}`}
                            className="h-8 w-8 px-0 text-danger hover:bg-danger-soft hover:text-danger"
                          >
                            <AppIcon name="trash" className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="divide-y divide-line md:hidden">
            {entries.map((entry) => (
              <li key={entry.id} className="px-4 py-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-[13.5px] font-semibold text-ink">
                      {entry.name}
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-muted">
                      {entry.categoryLabel} · {entry.sampleTypeLabel} ·{" "}
                      {entry.turnaroundHours} h
                    </p>
                  </div>
                  <Badge
                    tone={entry.isActive ? "success" : "neutral"}
                    className="shrink-0 text-[8.5px]"
                  >
                    {entry.isActive ? "Active" : "Inactive"}
                  </Badge>
                </div>

                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11.5px]">
                  <div>
                    <dt className="text-subtle">Price</dt>
                    <dd className="mt-0.5 text-muted">
                      {formatCurrency(entry.price)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-subtle">Orders</dt>
                    <dd className="mt-0.5 text-muted">
                      {formatNumber(entry.testCount)}
                    </dd>
                  </div>
                </dl>

                {canConfigure ? (
                  <div className="mt-3 flex items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setDialog({ entry })}
                      className="h-8"
                    >
                      <AppIcon name="edit" className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setDeleteError(null);
                        setDeleteTarget(entry);
                      }}
                      className="h-8 text-danger hover:bg-danger-soft hover:text-danger"
                    >
                      <AppIcon name="trash" className="h-3.5 w-3.5" />
                      Remove
                    </Button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </Card>
      </div>
    );
  }

  return (
    <SectionPage
      title="Laboratory"
      description="Configure the tests clinicians can order. Each entry sets the category, sample type, price, turnaround target and reference range used on the bench."
      backHref="/laboratory"
      backLabel="Worklist"
      tabs={labTabs(canConfigure)}
      actions={
        <>
          {entries.length > 0 ? (
            <Badge tone="neutral" className="h-9 px-3 text-[10px]">
              {formatNumber(totals.active)} active · {formatNumber(totals.total)}{" "}
              total
            </Badge>
          ) : null}
          {canConfigure ? (
            <Button
              onClick={() => setDialog({ entry: null })}
              className="h-9 px-3.5"
            >
              <AppIcon name="plus" className="h-4 w-4" />
              Add test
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
        Deactivating a test keeps existing orders and history intact while
        removing it from new order entry. Tests with orders cannot be deleted.
      </p>

      {dialog ? (
        <LabCatalogDialog
          open
          entry={dialog.entry}
          onClose={() => setDialog(null)}
          onSaved={async () => {
            setDialog(null);
            await load();
          }}
        />
      ) : null}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete this catalogue test?"
        description={
          deleteTarget ? (
            <>
              <strong>{deleteTarget.name}</strong> will be removed from the
              catalogue. Tests that already have orders cannot be deleted —
              deactivate them instead.
            </>
          ) : null
        }
        confirmLabel="Delete"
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

function LabCatalogDialog({
  open,
  entry,
  onClose,
  onSaved,
}: {
  open: boolean;
  entry: LabCatalogEntry | null;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}) {
  const [name, setName] = useState(entry?.name ?? "");
  const [category, setCategory] = useState<LabCategory>(
    entry?.category ?? "HAEMATOLOGY",
  );
  const [sampleType, setSampleType] = useState<LabSampleType>(
    entry?.sampleType ?? "BLOOD",
  );
  const [price, setPrice] = useState(entry ? String(entry.price) : "1800");
  const [turnaround, setTurnaround] = useState(
    entry ? String(entry.turnaroundHours) : "24",
  );
  const [referenceRange, setReferenceRange] = useState(
    entry?.referenceRange ?? "",
  );
  const [description, setDescription] = useState(entry?.description ?? "");
  const [isActive, setIsActive] = useState(entry?.isActive ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (name.trim().length < 2) {
      setError("Enter a test name with at least 2 characters.");
      return;
    }

    const numericPrice = Number(price);
    const numericTurnaround = Number(turnaround);

    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      setError("Enter a valid test price.");
      return;
    }

    if (
      !Number.isInteger(numericTurnaround) ||
      numericTurnaround < 1 ||
      numericTurnaround > 720
    ) {
      setError("Enter a turnaround between 1 and 720 hours.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const input = {
        name: name.trim(),
        category,
        sampleType,
        price: numericPrice,
        turnaroundHours: numericTurnaround,
        referenceRange: referenceRange.trim() || undefined,
        description: description.trim() || undefined,
      };

      if (entry) {
        await updateLabCatalogRequest(entry.id, { ...input, isActive });
      } else {
        await createLabCatalogRequest(input);
      }

      await onSaved();
    } catch (submitError) {
      setError(
        submitError instanceof ApiError
          ? submitError.message
          : "The test could not be saved. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={entry ? `Edit ${entry.name}` : "Add catalogue test"}
      description={
        entry
          ? "Update the test profile used for new orders."
          : "Create a test that clinicians can order from the laboratory."
      }
      className="max-w-[620px]"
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
          <Button onClick={() => void submit()} disabled={saving} className="h-9">
            {saving ? "Saving…" : entry ? "Save test" : "Create test"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field id="catalog-name" label="Test name" required>
          <Input
            id="catalog-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={160}
            placeholder="e.g. Full Blood Count"
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="catalog-category" label="Category" required>
            <div className="relative">
              <select
                id="catalog-category"
                value={category}
                onChange={(event) =>
                  setCategory(event.target.value as LabCategory)
                }
                className={cn(
                  inputClassName,
                  "appearance-none pr-8 text-[13px]",
                )}
              >
                {LAB_CATEGORY_OPTIONS.map((option) => (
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

          <Field id="catalog-sample" label="Sample type" required>
            <div className="relative">
              <select
                id="catalog-sample"
                value={sampleType}
                onChange={(event) =>
                  setSampleType(event.target.value as LabSampleType)
                }
                className={cn(
                  inputClassName,
                  "appearance-none pr-8 text-[13px]",
                )}
              >
                {LAB_SAMPLE_OPTIONS.map((option) => (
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
          <Field id="catalog-price" label="Price (Rs)" required>
            <Input
              id="catalog-price"
              type="number"
              min={0}
              step="0.01"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
            />
          </Field>

          <Field
            id="catalog-turnaround"
            label="Turnaround (hours)"
            required
            hint="Target time from collection to release."
          >
            <Input
              id="catalog-turnaround"
              type="number"
              min={1}
              max={720}
              value={turnaround}
              onChange={(event) => setTurnaround(event.target.value)}
            />
          </Field>
        </div>

        <Field
          id="catalog-reference"
          label="Reference range"
          hint="Copied onto new orders to help clinicians interpret results."
        >
          <Input
            id="catalog-reference"
            value={referenceRange}
            onChange={(event) => setReferenceRange(event.target.value)}
            maxLength={300}
            placeholder="e.g. Hb 13.0–17.0 g/dL"
          />
        </Field>

        <Field id="catalog-description" label="Description">
          <textarea
            id="catalog-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={3}
            maxLength={500}
            className={cn(inputClassName, "h-auto resize-y py-2 leading-6")}
            placeholder="What the test measures and when it is used…"
          />
        </Field>

        {entry ? (
          <label className="flex items-center gap-2.5 rounded-lg border border-line bg-slate-50/60 px-3.5 py-3">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(event) => setIsActive(event.target.checked)}
              className="h-4 w-4 rounded border-line-strong accent-brand-700"
            />
            <span>
              <span className="block text-[12.5px] font-medium text-ink">
                Available for new orders
              </span>
              <span className="mt-0.5 block text-[11px] text-muted">
                Inactive tests stay on record but cannot be ordered.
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
