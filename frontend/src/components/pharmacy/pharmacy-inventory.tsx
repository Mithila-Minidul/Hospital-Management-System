"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AppIcon } from "@/components/app-icon";
import {
  AddMedicineDialog,
  AdjustStockDialog,
  EditMedicineDialog,
  DeleteMedicineDialog,
  MedicineDetailDialog,
} from "@/components/pharmacy/pharmacy-dialogs";
import {
  MEDICINE_CATEGORY_OPTIONS,
  MEDICINE_STOCK_STATUS_OPTIONS,
  formatElapsed,
  formatShortDate,
  pharmacyTabs,
  stockStatusTone,
} from "@/components/pharmacy/pharmacy-utils";
import { SectionPage } from "@/components/section-page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppSession } from "@/lib/app-session";
import {
  medicineRequest,
  medicinesRequest,
  type Medicine,
  type MedicineDetail,
  type MedicineListQuery,
  type MedicineListResult,
} from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatCurrency, formatNumber } from "@/lib/format";
import { hasAnyPermission } from "@/lib/permissions";

type Status = "loading" | "ready" | "error";

export function PharmacyInventoryView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const user = useAppSession();
  const canManage = hasAnyPermission(user.permissions, ["pharmacy:manage"]);
  const canDispense = hasAnyPermission(user.permissions, ["pharmacy:dispense"]);

  const [result, setResult] = useState<MedicineListResult | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState(false);
  const [addMedicineOpen, setAddMedicineOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedMedicine, setSelectedMedicine] =
    useState<MedicineDetail | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [editMedicine, setEditMedicine] = useState<Medicine | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteMedicine, setDeleteMedicine] = useState<Medicine | null>(null);
  const [adjustStockOpen, setAdjustStockOpen] = useState(false);
  const [adjustStockMedicine, setAdjustStockMedicine] = useState<Medicine | null>(
    null,
  );

  const searchParamsString = searchParams.toString();
  const query = useMemo<MedicineListQuery>(() => {
    const params = new URLSearchParams(searchParamsString);
    return {
      page: Number(params.get("page")) || 1,
      pageSize: 20,
      search: params.get("search") || undefined,
      category: (params.get("category") as MedicineListQuery["category"]) ||
        undefined,
      stockStatus:
        (params.get("stockStatus") as MedicineListQuery["stockStatus"]) ||
        undefined,
      supplier: params.get("supplier") || undefined,
      sortBy: (params.get("sortBy") as MedicineListQuery["sortBy"]) || "name",
      sortOrder:
        (params.get("sortOrder") as "asc" | "desc") || "asc",
    };
  }, [searchParamsString]);

  const requestId = useRef(0);

  const load = useCallback(() => {
    const id = ++requestId.current;

    return medicinesRequest(query)
      .then((data) => {
        if (id !== requestId.current) return;

        setResult(data);
        setStatus("ready");
        setRefreshError(false);
      })
      .catch(() => {
        if (id !== requestId.current) return;

        if (result) {
          setRefreshError(true);
        } else {
          setStatus("error");
        }
      })
      .finally(() => {
        if (id === requestId.current) setRefreshing(false);
      });
  }, [query]);

  useEffect(() => {
    void load();
  }, [load]);

  function handleMedicineCreated() {
    setAddMedicineOpen(false);
    void load();
  }

  function handleMedicineUpdated() {
    setEditOpen(false);
    setEditMedicine(null);
    void load();
  }

  function handleMedicineDeleted() {
    setDeleteOpen(false);
    setDeleteMedicine(null);
    void load();
  }

  function handleStockAdjusted() {
    setAdjustStockOpen(false);
    setAdjustStockMedicine(null);
    void load();
  }

  async function handleViewMedicine(medicine: Medicine) {
    setSelectedMedicine(null);
    setDetailOpen(true);
    try {
      setSelectedMedicine(await medicineRequest(medicine.id));
    } catch {
      setSelectedMedicine({ ...medicine, movements: [] });
    }
  }

  function handleEditMedicine(medicine: Medicine) {
    setEditMedicine(medicine);
    setEditOpen(true);
  }

  function handleDeleteMedicine(medicine: Medicine) {
    setDeleteMedicine(medicine);
    setDeleteOpen(true);
  }

  function handleAdjustStock(medicine: Medicine) {
    setAdjustStockMedicine(medicine);
    setAdjustStockOpen(true);
  }

  const actions = (
    <>
      {result ? (
        <Badge tone="brand" className="h-9 px-3 text-[10px]">
          {formatNumber(result.meta.total)} medicines
        </Badge>
      ) : null}
      {canManage ? (
        <Button
          onClick={() => setAddMedicineOpen(true)}
          className="h-9 px-3.5"
        >
          <AppIcon name="plus" className="h-4 w-4" />
          Add medicine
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
    content = <InventorySkeleton />;
  } else if (status === "error" || !result) {
    content = (
      <Card className="p-5 sm:p-6">
        <EmptyState
          icon={<AppIcon name="alert" className="h-5 w-5" />}
          title="We couldn't load the medicine inventory"
          description="The pharmacy service did not respond. Check that the backend is running, then try again."
          action={
            <Button variant="secondary" onClick={() => void load()}>
              Try again
            </Button>
          }
        />
      </Card>
    );
  } else {
    content = (
      <>
        <div className="flex flex-wrap items-center gap-2 border-b border-line pb-4">
          <div className="relative flex-1 min-w-[200px] max-w-[320px]">
            <AppIcon
              name="search"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle"
            />
            <input
              type="search"
              defaultValue={query.search ?? ""}
              onChange={(e) => {
                const params = new URLSearchParams(searchParams.toString());
                if (e.target.value) params.set("search", e.target.value);
                else params.delete("search");
                params.set("page", "1");
                router.push(`/pharmacy/inventory?${params.toString()}`);
              }}
              placeholder="Search medicines..."
              className="w-full pl-9 pr-4 py-2 text-[13px] rounded-lg border border-line bg-surface focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              aria-label="Search medicines"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <select
                defaultValue={query.category ?? ""}
                aria-label="Filter by category"
                onChange={(e) => {
                  const params = new URLSearchParams(searchParams.toString());
                  if (e.target.value) params.set("category", e.target.value);
                  else params.delete("category");
                  params.set("page", "1");
                  router.push(`/pharmacy/inventory?${params.toString()}`);
                }}
                className="px-3 py-2 text-[13px] rounded-lg border border-line bg-surface focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 appearance-none pr-8"
              >
                <option value="">All categories</option>
                {MEDICINE_CATEGORY_OPTIONS.map((option) => (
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

            <div className="relative">
              <select
                defaultValue={query.stockStatus ?? ""}
                aria-label="Filter by stock status"
                onChange={(e) => {
                  const params = new URLSearchParams(searchParams.toString());
                  if (e.target.value) params.set("stockStatus", e.target.value);
                  else params.delete("stockStatus");
                  params.set("page", "1");
                  router.push(`/pharmacy/inventory?${params.toString()}`);
                }}
                className="px-3 py-2 text-[13px] rounded-lg border border-line bg-surface focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 appearance-none pr-8"
              >
                <option value="">All stock statuses</option>
                {MEDICINE_STOCK_STATUS_OPTIONS.map((option) => (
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
          </div>
        </div>

        {refreshError ? (
          <p
            role="status"
            className="mt-3 rounded-lg border border-amber-200 bg-warning-soft px-3 py-2 text-[12px] text-warning"
          >
            Could not refresh the list — showing the last known state.
          </p>
        ) : null}

        {result.items.length === 0 ? (
          <Card className="mt-4 p-5 sm:p-6">
            <EmptyState
              icon={<AppIcon name="pharmacy" className="h-5 w-5" />}
              title={query.search ? "No medicines match your search" : "No medicines in inventory"}
              description={
                query.search
                  ? "Try adjusting your search or filters."
                  : "Add the first medicine to start building the inventory."
              }
              action={
                canManage ? (
                  <Button onClick={() => setAddMedicineOpen(true)} className="h-9">
                    <AppIcon name="plus" className="h-4 w-4" />
                    Add medicine
                  </Button>
                ) : null
              }
            />
          </Card>
        ) : (
          <div className="mt-4 space-y-3">
            {result.items.map((medicine) => (
              <MedicineRow
                key={medicine.id}
                medicine={medicine}
                canManage={canManage}
                onView={handleViewMedicine}
                onEdit={handleEditMedicine}
                onDelete={handleDeleteMedicine}
                onAdjustStock={handleAdjustStock}
              />
            ))}
          </div>
        )}

        <Pagination
          currentPage={result.meta.page}
          total={result.meta.total}
          pageSize={result.meta.pageSize}
          onPageChange={(page) => {
            const params = new URLSearchParams(searchParams.toString());
            params.set("page", String(page));
            router.push(`/pharmacy/inventory?${params.toString()}`);
          }}
        />
      </>
    );
  }

  return (
    <SectionPage
      title="Pharmacy"
      description="Browse, search and manage the medicine inventory. View stock levels, expiry dates and record stock movements."
      actions={actions}
      tabs={pharmacyTabs(canManage, canDispense)}
    >
      {content}

      {addMedicineOpen ? (
        <AddMedicineDialog
          open={addMedicineOpen}
          onClose={() => setAddMedicineOpen(false)}
          onSuccess={handleMedicineCreated}
        />
      ) : null}

      {detailOpen ? (
        <MedicineDetailDialog
          open={detailOpen}
          medicine={selectedMedicine}
          onClose={() => {
            setDetailOpen(false);
            setSelectedMedicine(null);
          }}
        />
      ) : null}

      {editOpen ? (
        <EditMedicineDialog
          open={editOpen}
          medicine={editMedicine}
          onClose={() => {
            setEditOpen(false);
            setEditMedicine(null);
          }}
          onSuccess={handleMedicineUpdated}
        />
      ) : null}

      {deleteOpen ? (
        <DeleteMedicineDialog
          open={deleteOpen}
          medicine={deleteMedicine}
          onClose={() => {
            setDeleteOpen(false);
            setDeleteMedicine(null);
          }}
          onSuccess={handleMedicineDeleted}
        />
      ) : null}

      {adjustStockOpen ? (
        <AdjustStockDialog
          open={adjustStockOpen}
          medicine={adjustStockMedicine}
          onClose={() => {
            setAdjustStockOpen(false);
            setAdjustStockMedicine(null);
          }}
          onSuccess={handleStockAdjusted}
        />
      ) : null}
    </SectionPage>
  );
}

function MedicineRow({
  medicine,
  canManage,
  onView,
  onEdit,
  onDelete,
  onAdjustStock,
}: {
  medicine: Medicine;
  canManage: boolean;
  onView: (medicine: Medicine) => void;
  onEdit: (medicine: Medicine) => void;
  onDelete: (medicine: Medicine) => void;
  onAdjustStock: (medicine: Medicine) => void;
}) {
  const { expiryStatus } = {
    expiryStatus: (expiryDate: string) => {
      const now = new Date();
      const expiry = new Date(expiryDate);
      const diffMs = expiry.getTime() - now.getTime();
      const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

      if (diffMs < 0) return { status: "expired", days: Math.abs(days) };
      if (days <= 90) return { status: "expiring", days };
      return { status: "valid", days };
    },
  };

  const expiry = expiryStatus(medicine.expiryDate);

  return (
    <div
      className="group flex items-center gap-4 rounded-lg border border-line bg-surface px-4 py-3 transition-all duration-150 hover:border-brand-300 hover:shadow-card"
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
          <AppIcon name="pharmacy" className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold text-ink">
            {medicine.name}
          </p>
          <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted">
            <span>{medicine.categoryLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{medicine.formLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{medicine.strength ?? "—"}</span>
            <span aria-hidden="true">·</span>
            <span>{medicine.unit}</span>
            {medicine.batchNumber && (
              <>
                <span aria-hidden="true">·</span>
                <span>Batch: {medicine.batchNumber}</span>
              </>
            )}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <div className="text-right hidden sm:block min-w-[80px]">
          <p className="text-[13px] font-semibold text-ink">
            {formatCurrency(medicine.price)}
          </p>
          <p className="mt-0.5 text-[11px] text-muted">per {medicine.unit}</p>
        </div>

        <div className="text-right hidden md:block min-w-[70px]">
          <p className="text-[13px] font-semibold text-ink">
            {medicine.stockQuantity}
          </p>
          <p className="mt-0.5 text-[11px] text-muted">{medicine.unit}</p>
        </div>

        <div className="text-right hidden lg:block min-w-[90px]">
          <p className="text-[13px] font-semibold text-ink">
            {formatCurrency(medicine.value)}
          </p>
          <p className="mt-0.5 text-[11px] text-muted">stock value</p>
        </div>

        <div className="text-right min-w-[100px]">
          <p className="text-[13px] font-medium text-ink">
            {formatShortDate(medicine.expiryDate)}
          </p>
          <span
            className={cn(
              "inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-medium mt-0.5",
              expiry.status === "expired" && "bg-red-100 text-red-700",
              expiry.status === "expiring" && "bg-amber-100 text-amber-700",
              expiry.status === "valid" && "bg-emerald-100 text-emerald-700",
            )}
          >
            {expiry.status === "expired"
              ? `Expired ${expiry.days}d ago`
              : expiry.status === "expiring"
                ? `Expires in ${expiry.days}d`
                : "Valid"}
          </span>
        </div>

        <Badge
          tone={stockStatusTone(medicine.stockStatus)}
          className="shrink-0 px-2 py-0.5 text-[9px]"
        >
          {medicine.stockStatusLabel}
        </Badge>

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onView(medicine)}
            className="h-8 px-2.5"
            aria-label={`View ${medicine.name}`}
          >
            <AppIcon name="eye" className="h-3.5 w-3.5" />
          </Button>
          {canManage && (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onAdjustStock(medicine)}
                className="h-8 px-2.5"
                aria-label={`Adjust stock for ${medicine.name}`}
              >
                <AppIcon name="archive" className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onEdit(medicine)}
                className="h-8 px-2.5"
                aria-label={`Edit ${medicine.name}`}
              >
                <AppIcon name="edit" className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onDelete(medicine)}
                className="h-8 px-2.5 text-danger hover:bg-danger-soft"
                aria-label={`Delete ${medicine.name}`}
              >
                <AppIcon name="trash" className="h-3.5 w-3.5" />
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Pagination({
  currentPage,
  total,
  pageSize,
  onPageChange,
}: {
  currentPage: number;
  total: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}) {
  const first = total === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const last = Math.min(currentPage * pageSize, total);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-[11.5px] text-subtle" aria-live="polite">
        Showing{" "}
        <span className="font-medium text-ink">
          {formatNumber(first)}–{formatNumber(last)}
        </span>{" "}
        of {formatNumber(total)}
      </p>

      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1}
          className="h-8"
        >
          <AppIcon name="arrowLeft" className="h-3.5 w-3.5" />
          Previous
        </Button>
        <span className="px-1 text-[11.5px] text-muted">
          Page {formatNumber(currentPage)} of {formatNumber(pageCount)}
        </span>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= pageCount}
          className="h-8"
        >
          Next
          <AppIcon name="arrowRight" className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

function InventorySkeleton() {
  return (
    <div aria-busy="true">
      <div className="flex flex-wrap items-center gap-2 border-b border-line pb-4">
        <Skeleton className="flex-1 min-w-[200px] max-w-[320px] h-10 rounded-lg" />
        <Skeleton className="h-10 w-32 rounded-lg" />
        <Skeleton className="h-10 w-32 rounded-lg" />
      </div>

      <div className="mt-4 space-y-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="flex items-center gap-4 rounded-lg border border-line bg-surface px-4 py-3"
          >
            <Skeleton className="h-10 w-10 rounded-lg" />
            <Skeleton className="flex-1 h-4 w-40" />
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-6 w-20 rounded" />
            <div className="flex gap-1">
              <Skeleton className="h-8 w-8 rounded" />
              <Skeleton className="h-8 w-8 rounded" />
              <Skeleton className="h-8 w-8 rounded" />
              <Skeleton className="h-8 w-8 rounded" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}