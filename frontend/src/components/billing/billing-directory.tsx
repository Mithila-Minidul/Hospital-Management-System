"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AppIcon } from "@/components/app-icon";
import { PatientAvatar } from "@/components/patients/patient-avatar";
import { CreateInvoiceDialog } from "@/components/billing/billing-dialogs";
import {
  INVOICE_STATUS_OPTIONS,
  invoiceStatusTone,
} from "@/components/billing/billing-utils";
import { SectionPage } from "@/components/section-page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppSession } from "@/lib/app-session";
import {
  billingSummaryRequest,
  invoicesRequest,
  type BillingSummary,
  type InvoiceListQuery,
  type InvoiceListResult,
  type InvoiceStatus,
} from "@/lib/api";
import { formatCurrency, formatDate, formatNumber } from "@/lib/format";
import { hasAnyPermission } from "@/lib/permissions";

type Status = "loading" | "ready" | "error";

export function BillingDirectoryView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const user = useAppSession();
  const canManage = hasAnyPermission(user.permissions, ["billing:manage"]);

  const [result, setResult] = useState<InvoiceListResult | null>(null);
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [refreshError, setRefreshError] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  const searchParamsString = searchParams.toString();
  const query = useMemo<InvoiceListQuery>(() => {
    const params = new URLSearchParams(searchParamsString);
    return {
      page: Number(params.get("page")) || 1,
      pageSize: 20,
      search: params.get("search") || undefined,
      status: (params.get("status") as InvoiceStatus) || undefined,
      sortOrder: "desc",
    };
  }, [searchParamsString]);

  const requestId = useRef(0);

  // Search text lives locally and is synced to the URL after a pause, so
  // typing never remounts the input (which would drop focus mid-word).
  const [searchInput, setSearchInput] = useState(() => query.search ?? "");
  const appliedSearchRef = useRef(query.search ?? "");
  const paramsRef = useRef(searchParamsString);

  useEffect(() => {
    paramsRef.current = searchParamsString;
  });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = searchInput.trim();
      if (appliedSearchRef.current === next) return;
      appliedSearchRef.current = next;
      const params = new URLSearchParams(paramsRef.current);
      if (next) params.set("search", next);
      else params.delete("search");
      params.set("page", "1");
      router.push(`/billing?${params.toString()}`, { scroll: false });
    }, 300);

    return () => window.clearTimeout(timer);
  }, [searchInput, router]);

  const load = useCallback(() => {
    const id = ++requestId.current;
    return Promise.allSettled([
      invoicesRequest(query),
      billingSummaryRequest(),
    ])
      .then(([invoices, sum]) => {
        if (id !== requestId.current) return;
        if (invoices.status === "fulfilled") {
          setResult(invoices.value);
          setStatus("ready");
          setRefreshError(false);
        } else if (!result) {
          setStatus("error");
        } else {
          setRefreshError(true);
        }
        if (sum.status === "fulfilled") setSummary(sum.value);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  useEffect(() => {
    void load();
  }, [load]);

  function updateParams(mutator: (params: URLSearchParams) => void) {
    const params = new URLSearchParams(paramsRef.current);
    mutator(params);
    params.set("page", params.get("page") ?? "1");
    const qs = params.toString();
    router.push(qs ? `/billing?${qs}` : "/billing", { scroll: false });
  }

  const actions = (
    <>
      {result ? (
        <Badge tone="brand" className="h-9 px-3 text-[10px]">
          {formatNumber(result.meta.total)} invoices
        </Badge>
      ) : null}
      {canManage ? (
        <Button onClick={() => setCreateOpen(true)} className="h-9 px-3.5">
          <AppIcon name="plus" className="h-4 w-4" />
          Create invoice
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
    content = <DirectorySkeleton />;
  } else if (status === "error" || !result) {
    content = (
      <Card className="p-5 sm:p-6">
        <EmptyState
          icon={<AppIcon name="alert" className="h-5 w-5" />}
          title="We couldn't load invoices"
          description="The billing service did not respond. Check that the backend is running, then try again."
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
        {summary ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryCard label="Total invoiced" value={formatCurrency(summary.totalInvoiced)} />
            <SummaryCard label="Collected" value={formatCurrency(summary.totalCollected)} />
            <SummaryCard label="Outstanding" value={formatCurrency(summary.outstandingAmount)} />
            <SummaryCard
              label="Open invoices"
              value={formatNumber(summary.unpaidCount)}
              detail={`${formatNumber(summary.paidCount)} fully paid`}
            />
          </div>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center gap-2 border-b border-line pb-4">
          <div className="relative min-w-[200px] flex-1 max-w-[320px]">
            <AppIcon
              name="search"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search invoice number or patient…"
              className="w-full rounded-lg border border-line bg-surface py-2 pl-9 pr-4 text-[13px] focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              aria-label="Search invoices"
            />
          </div>

          <div className="relative">
            <select
              defaultValue={query.status ?? ""}
              aria-label="Filter by status"
              onChange={(e) =>
                updateParams((params) => {
                  if (e.target.value) params.set("status", e.target.value);
                  else params.delete("status");
                  params.set("page", "1");
                })
              }
              className="appearance-none rounded-lg border border-line bg-surface py-2 pl-3 pr-8 text-[13px] focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            >
              <option value="">All statuses</option>
              {INVOICE_STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
            <AppIcon
              name="chevronDown"
              className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-subtle"
            />
          </div>

        </div>

        {refreshError ? (
          <p role="status" className="mt-3 rounded-lg border border-amber-200 bg-warning-soft px-3 py-2 text-[12px] text-warning">
            Could not refresh the list — showing the last known state.
          </p>
        ) : null}

        {result.items.length === 0 ? (
          <Card className="mt-4 p-5 sm:p-6">
            <EmptyState
              icon={<AppIcon name="billing" className="h-5 w-5" />}
              title={query.search || query.status ? "No invoices match your filters" : "No invoices yet"}
              description={
                query.search || query.status
                  ? "Try adjusting your search or filters."
                  : "Create the first invoice from a patient's completed care or manual charge lines."
              }
              action={
                canManage ? (
                  <Button onClick={() => setCreateOpen(true)} className="h-9">
                    <AppIcon name="plus" className="h-4 w-4" />
                    Create invoice
                  </Button>
                ) : null
              }
            />
          </Card>
        ) : (
          <div className="mt-4 space-y-3">
            {result.items.map((invoice) => (
              <Link
                key={invoice.id}
                href={`/billing/${invoice.id}`}
                className="group flex items-center gap-4 rounded-lg border border-line bg-surface px-4 py-3 transition-all duration-150 hover:border-brand-300 hover:shadow-card"
              >
                <PatientAvatar
                  name={invoice.patient.fullName}
                  src={invoice.patient.photoUrl}
                  size="md"
                />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 truncate text-[13px] font-semibold text-ink">
                    <span>{invoice.invoiceNumber}</span>
                    <span aria-hidden="true" className="text-subtle">·</span>
                    <span className="truncate">{invoice.patient.fullName}</span>
                  </p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted">
                    <span>{formatDate(invoice.createdAt)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{invoice.itemCount} item(s)</span>
                  </p>
                </div>
                <div className="hidden shrink-0 text-right sm:block">
                  <p className="text-[13px] font-semibold text-ink">
                    {formatCurrency(invoice.totalAmount)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted">
                    {invoice.status === "CANCELLED"
                      ? "Cancelled"
                      : `Balance ${formatCurrency(invoice.balanceDue)}`}
                  </p>
                </div>
                <Badge tone={invoiceStatusTone(invoice.status)} className="shrink-0">
                  {invoice.statusLabel}
                </Badge>
                <AppIcon name="chevronRight" className="h-4 w-4 shrink-0 text-subtle transition-transform group-hover:translate-x-0.5" />
              </Link>
            ))}
          </div>
        )}

        <Pagination
          currentPage={result.meta.page}
          total={result.meta.total}
          pageSize={result.meta.pageSize}
          onPageChange={(page) =>
            updateParams((params) => params.set("page", String(page)))
          }
        />
      </>
    );
  }

  return (
    <SectionPage
      title="Billing"
      description="Invoices, payments and outstanding balances. Bill consultations, laboratory tests, dispensed medicines and ward stays, then record payments against each invoice."
      actions={actions}
    >
      {content}

      {createOpen ? (
        <CreateInvoiceDialog
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          onSuccess={(id) => {
            setCreateOpen(false);
            router.push(`/billing/${id}`);
          }}
        />
      ) : null}
    </SectionPage>
  );
}

function SummaryCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail?: string;
}) {
  return (
    <Card className="p-4">
      <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-subtle">{label}</p>
      <p className="mt-1.5 text-[18px] font-semibold tracking-[-0.02em] text-ink">{value}</p>
      {detail ? <p className="mt-0.5 text-[11.5px] text-muted">{detail}</p> : null}
    </Card>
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
        <Button variant="secondary" size="sm" onClick={() => onPageChange(currentPage - 1)} disabled={currentPage <= 1} className="h-8">
          <AppIcon name="arrowLeft" className="h-3.5 w-3.5" />
          Previous
        </Button>
        <span className="px-1 text-[11.5px] text-muted">
          Page {formatNumber(currentPage)} of {formatNumber(pageCount)}
        </span>
        <Button variant="secondary" size="sm" onClick={() => onPageChange(currentPage + 1)} disabled={currentPage >= pageCount} className="h-8">
          Next
          <AppIcon name="arrowRight" className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

function DirectorySkeleton() {
  return (
    <div aria-busy="true">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-[86px] rounded-xl" />
        ))}
      </div>
      <div className="mt-5 flex flex-wrap gap-2 border-b border-line pb-4">
        <Skeleton className="h-10 w-[320px] max-w-full rounded-lg" />
        <Skeleton className="h-10 w-36 rounded-lg" />
      </div>
      <div className="mt-4 space-y-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-[64px] rounded-lg" />
        ))}
      </div>
    </div>
  );
}
