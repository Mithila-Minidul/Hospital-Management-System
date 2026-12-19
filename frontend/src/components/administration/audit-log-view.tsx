"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AppIcon } from "@/components/app-icon";
import { SectionPage } from "@/components/section-page";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppSession } from "@/lib/app-session";
import { cn } from "@/lib/cn";
import {
  auditLogOverviewRequest,
  auditLogsRequest,
  type AuditLogEntry,
  type AuditLogListQuery,
  type AuditLogListResult,
  type AuditLogOverview,
} from "@/lib/api";
import { formatDate, formatNumber } from "@/lib/format";
import { hasAnyPermission } from "@/lib/permissions";
import { getRoleLabel } from "@/lib/user";
import {
  adminTabs,
  auditActionTone,
  formatAuditAction,
  formatAuditEntity,
} from "./administration-utils";
import {
  AdminErrorState,
  AdminPagination,
  AdminSelect,
  AdminSummaryCard,
  PermissionRequired,
} from "./admin-shared";

type Status = "loading" | "ready" | "error";

const PAGE_SIZE = 20;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function parseDateParam(value: string | null): string | undefined {
  return value && DATE_PATTERN.test(value) ? value : undefined;
}

function formatAuditTime(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

export function AuditLogView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const currentUser = useAppSession();
  const canRead = hasAnyPermission(currentUser.permissions, ["audit:read"]);
  const tabs = adminTabs(currentUser.permissions ?? []);

  const [result, setResult] = useState<AuditLogListResult | null>(null);
  const [overview, setOverview] = useState<AuditLogOverview | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [refreshError, setRefreshError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const searchParamsString = searchParams.toString();
  const query = useMemo<AuditLogListQuery>(() => {
    const params = new URLSearchParams(searchParamsString);
    return {
      page: Number(params.get("page")) || 1,
      pageSize: PAGE_SIZE,
      search: params.get("search") || undefined,
      action: params.get("action") || undefined,
      entity: params.get("entity") || undefined,
      from: parseDateParam(params.get("from")),
      to: parseDateParam(params.get("to")),
      sortOrder: params.get("sortOrder") === "asc" ? "asc" : "desc",
    };
  }, [searchParamsString]);

  const requestId = useRef(0);
  const resultRef = useRef<AuditLogListResult | null>(null);
  const paramsRef = useRef(searchParamsString);

  const [searchInput, setSearchInput] = useState(() => query.search ?? "");
  const appliedSearchRef = useRef(query.search ?? "");

  useEffect(() => {
    paramsRef.current = searchParamsString;
  });

  useEffect(() => {
    const urlSearch = query.search ?? "";
    if (urlSearch === appliedSearchRef.current) return;
    appliedSearchRef.current = urlSearch;
    setSearchInput(urlSearch);
  }, [query.search]);

  useEffect(() => {
    if (!canRead) return;

    const timer = window.setTimeout(() => {
      const next = searchInput.trim();
      if (appliedSearchRef.current === next) return;
      appliedSearchRef.current = next;
      const params = new URLSearchParams(paramsRef.current);
      if (next) params.set("search", next);
      else params.delete("search");
      params.set("page", "1");
      const qs = params.toString();
      router.push(
        qs ? `/administration/audit-logs?${qs}` : "/administration/audit-logs",
        { scroll: false },
      );
    }, 300);

    return () => window.clearTimeout(timer);
  }, [searchInput, router, canRead]);

  const load = useCallback(() => {
    const id = ++requestId.current;
    return Promise.allSettled([
      auditLogsRequest(query),
      auditLogOverviewRequest(),
    ]).then(([logsResult, overviewResult]) => {
      if (id !== requestId.current) return;
      setRefreshing(false);

      if (logsResult.status === "fulfilled") {
        resultRef.current = logsResult.value;
        setResult(logsResult.value);
        setStatus("ready");
        setRefreshError(false);
      } else if (!resultRef.current) {
        setStatus("error");
      } else {
        setRefreshError(true);
      }

      if (overviewResult.status === "fulfilled") {
        setOverview(overviewResult.value);
      } else if (resultRef.current) {
        setRefreshError(true);
      }
    });
  }, [query]);

  useEffect(() => {
    if (canRead) void load();
  }, [load, canRead]);

  const totalPages = result
    ? Math.max(1, Math.ceil(result.meta.total / result.meta.pageSize))
    : 1;
  const pageOutOfRange = Boolean(result && result.meta.page > totalPages);

  useEffect(() => {
    if (!pageOutOfRange) return;
    const params = new URLSearchParams(paramsRef.current);
    if (totalPages > 1) params.set("page", String(totalPages));
    else params.delete("page");
    const qs = params.toString();
    router.replace(
      qs ? `/administration/audit-logs?${qs}` : "/administration/audit-logs",
      { scroll: false },
    );
  }, [pageOutOfRange, totalPages, router]);

  function refresh() {
    setRefreshError(false);
    setRefreshing(true);
    void load();
  }

  function updateParams(mutator: (params: URLSearchParams) => void) {
    const params = new URLSearchParams(paramsRef.current);
    mutator(params);
    const qs = params.toString();
    router.push(
      qs ? `/administration/audit-logs?${qs}` : "/administration/audit-logs",
      { scroll: false },
    );
  }

  function setDateParam(key: "from" | "to", value: string) {
    updateParams((params) => {
      const otherKey = key === "from" ? "to" : "from";
      const other = params.get(otherKey);

      if (!value) {
        params.delete(key);
      } else {
        params.set(key, value);
        if (other && ((key === "from" && value > other) || (key === "to" && value < other))) {
          params.delete(otherKey);
        }
      }
      params.set("page", "1");
    });
  }

  function clearFilters() {
    setSearchInput("");
    appliedSearchRef.current = "";
    router.push("/administration/audit-logs", { scroll: false });
  }

  const hasFilters = Boolean(
    searchInput.trim() ||
      query.search ||
      query.action ||
      query.entity ||
      query.from ||
      query.to ||
      query.sortOrder === "asc",
  );

  const actionOptions = useMemo(() => {
    const set = new Set(overview?.actions ?? []);
    if (query.action) set.add(query.action);
    return [...set].sort();
  }, [overview, query.action]);

  const entityOptions = useMemo(() => {
    const set = new Set(overview?.entities ?? []);
    if (query.entity) set.add(query.entity);
    return [...set].sort();
  }, [overview, query.entity]);

  if (!canRead) {
    return (
      <SectionPage
        title="Administration"
        description="Manage user accounts, assign roles and permissions, and review the hospital audit trail."
        tabs={tabs}
      >
        <PermissionRequired
          title="Audit trail is restricted"
          description="Your role does not include permission to view the audit trail. Ask an administrator if you need access."
        />
      </SectionPage>
    );
  }

  const actions = (
    <>
      {result ? (
        <Badge tone="brand" className="h-9 px-3 text-[10px]">
          {formatNumber(result.meta.total)}{" "}
          {result.meta.total === 1 ? "event" : "events"}
        </Badge>
      ) : null}
      <Button
        variant="secondary"
        onClick={refresh}
        disabled={refreshing}
        aria-busy={refreshing}
        className="h-9 px-3.5"
      >
        <AppIcon
          name="refresh"
          className={cn("h-4 w-4", refreshing && "animate-spin")}
        />
        {refreshing ? "Refreshing…" : "Refresh"}
      </Button>
    </>
  );

  let content: ReactNode;

  if (status === "loading" || pageOutOfRange) {
    content = <AuditSkeleton />;
  } else if (status === "error" || !result) {
    content = (
      <AdminErrorState
        title="We couldn't load the audit trail"
        description="The administration service did not respond. Check that the backend is running, then try again."
        onRetry={() => {
          setStatus("loading");
          void load();
        }}
      />
    );
  } else {
    content = (
      <>
        {overview ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <AdminSummaryCard
              label="Total events"
              value={formatNumber(overview.total)}
              detail={
                overview.latestAt
                  ? `Latest ${formatDate(overview.latestAt)} · ${formatAuditTime(overview.latestAt)}`
                  : "No events recorded yet"
              }
            />
            <AdminSummaryCard
              label="Today"
              value={formatNumber(overview.today)}
              detail="Since midnight"
            />
            <AdminSummaryCard
              label="Last 7 days"
              value={formatNumber(overview.last7Days)}
              detail="Recent activity window"
            />
            <AdminSummaryCard
              label="Distinct actors"
              value={formatNumber(overview.distinctActors)}
              detail={`${formatNumber(overview.entities.length)} entity types tracked`}
            />
          </div>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center gap-2 border-b border-line pb-4">
          <div className="relative min-w-[200px] max-w-[320px] flex-1">
            <AppIcon
              name="search"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle"
            />
            <Input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search actions, records or users…"
              aria-label="Search audit trail"
              className="pl-9"
            />
          </div>

          <AdminSelect
            value={query.action ?? ""}
            ariaLabel="Filter by action"
            className="w-[190px]"
            onChange={(value) =>
              updateParams((params) => {
                if (value) params.set("action", value);
                else params.delete("action");
                params.set("page", "1");
              })
            }
          >
            <option value="">All actions</option>
            {actionOptions.map((action) => (
              <option key={action} value={action}>
                {formatAuditAction(action)}
              </option>
            ))}
          </AdminSelect>

          <AdminSelect
            value={query.entity ?? ""}
            ariaLabel="Filter by entity"
            className="w-[160px]"
            onChange={(value) =>
              updateParams((params) => {
                if (value) params.set("entity", value);
                else params.delete("entity");
                params.set("page", "1");
              })
            }
          >
            <option value="">All entities</option>
            {entityOptions.map((entity) => (
              <option key={entity} value={entity}>
                {formatAuditEntity(entity)}
              </option>
            ))}
          </AdminSelect>

          <div className="w-[148px]">
            <Input
              type="date"
              value={query.from ?? ""}
              onChange={(event) => setDateParam("from", event.target.value)}
              aria-label="From date"
              title="From date"
            />
          </div>
          <div className="w-[148px]">
            <Input
              type="date"
              value={query.to ?? ""}
              onChange={(event) => setDateParam("to", event.target.value)}
              aria-label="To date"
              title="To date"
            />
          </div>

          <Button
            variant="secondary"
            size="sm"
            className="h-10"
            onClick={() =>
              updateParams((params) => {
                if (query.sortOrder === "asc") params.delete("sortOrder");
                else params.set("sortOrder", "asc");
                params.set("page", "1");
              })
            }
          >
            <AppIcon name="clock" className="h-3.5 w-3.5" />
            {query.sortOrder === "asc" ? "Oldest first" : "Newest first"}
          </Button>

          {hasFilters ? (
            <Button
              variant="ghost"
              size="sm"
              className="h-10"
              onClick={clearFilters}
            >
              Clear filters
            </Button>
          ) : null}
        </div>

        {refreshError ? (
          <p
            role="status"
            className="mt-3 rounded-lg border border-amber-200 bg-warning-soft px-3 py-2 text-[12px] text-warning"
          >
            Could not refresh the audit trail — showing the last known state.
          </p>
        ) : null}

        {result.items.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              icon={<AppIcon name="shield" className="h-5 w-5" />}
              title={
                hasFilters
                  ? "No audit events match your filters"
                  : "No audit events yet"
              }
              description={
                hasFilters
                  ? "Try a different date range, action or search term."
                  : "Sign-ins, record changes and user management actions will appear here."
              }
              action={
                hasFilters ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={clearFilters}
                  >
                    Clear filters
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <ol className="mt-4 divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
            {result.items.map((entry: AuditLogEntry) => (
              <li
                key={entry.id}
                className="flex flex-col gap-2 px-4 py-3 transition-colors hover:bg-slate-50/60 sm:flex-row sm:items-center sm:gap-4"
              >
                <div className="flex shrink-0 items-center gap-2 text-[11.5px] text-muted sm:w-[148px] sm:flex-col sm:items-start sm:gap-0.5">
                  <span className="font-medium text-ink">
                    {formatDate(entry.timestamp)}
                  </span>
                  <span className="tabular-nums">
                    {formatAuditTime(entry.timestamp)}
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <Badge tone={auditActionTone(entry.action)}>
                    {formatAuditAction(entry.action)}
                  </Badge>
                  <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11.5px] text-muted">
                    <span className="font-mono text-[10.5px] text-subtle">
                      {entry.action}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatAuditEntity(entry.entity)}</span>
                    {entry.entityId ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="break-all font-mono text-[10.5px] text-subtle">
                          {entry.entityId}
                        </span>
                      </>
                    ) : null}
                  </p>
                </div>

                <div className="flex min-w-0 items-center gap-2.5 sm:w-[240px]">
                  <Avatar
                    name={entry.user.fullName}
                    src={entry.user.avatarUrl}
                    size="xs"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-medium text-ink">
                      {entry.user.fullName}
                    </p>
                    <p className="truncate text-[11.5px] text-subtle">
                      {getRoleLabel(entry.user.role)} · {entry.user.email}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        )}

        <AdminPagination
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
      title="Administration"
      description="Manage user accounts, assign roles and permissions, and review the hospital audit trail."
      actions={actions}
      tabs={tabs}
    >
      {content}
    </SectionPage>
  );
}

function AuditSkeleton() {
  return (
    <div aria-busy="true">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-[86px] rounded-xl" />
        ))}
      </div>
      <div className="mt-5 flex flex-wrap gap-2 border-b border-line pb-4">
        <Skeleton className="h-10 w-[300px] max-w-full rounded-md" />
        <Skeleton className="h-10 w-[190px] rounded-md" />
        <Skeleton className="h-10 w-[160px] rounded-md" />
        <Skeleton className="h-10 w-[148px] rounded-md" />
        <Skeleton className="h-10 w-[148px] rounded-md" />
      </div>
      <div className="mt-4 divide-y divide-line overflow-hidden rounded-lg border border-line">
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className="h-[68px] rounded-none" />
        ))}
      </div>
    </div>
  );
}
