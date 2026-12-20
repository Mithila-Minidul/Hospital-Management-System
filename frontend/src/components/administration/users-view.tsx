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
import { Skeleton } from "@/components/ui/skeleton";
import { useAppSession } from "@/lib/app-session";
import { cn } from "@/lib/cn";
import {
  adminRolesRequest,
  adminUsersRequest,
  adminUserSummaryRequest,
  type AdminRole,
  type AdminUser,
  type AdminUserListQuery,
  type AdminUserListResult,
  type AdminUserStatus,
  type AdminUserSummary,
} from "@/lib/api";
import { formatDate, formatNumber, formatPercent } from "@/lib/format";
import { hasAnyPermission } from "@/lib/permissions";
import { getRoleLabel } from "@/lib/user";
import {
  adminTabs,
  USER_STATUS_OPTIONS,
  userStatusTone,
} from "./administration-utils";
import {
  AdminErrorState,
  AdminPagination,
  AdminSelect,
  AdminSummaryCard,
  PermissionRequired,
} from "./admin-shared";
import {
  ChangeUserStatusDialog,
  CreateUserDialog,
  DeleteUserDialog,
  EditUserDialog,
  ResetPasswordDialog,
} from "./user-dialogs";

type Status = "loading" | "ready" | "error";

const PAGE_SIZE = 20;

function parseStatus(value: string | null): AdminUserStatus | undefined {
  return value === "PENDING" || value === "ACTIVE" || value === "SUSPENDED"
    ? value
    : undefined;
}

export function UsersView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const currentUser = useAppSession();
  const canManage = hasAnyPermission(currentUser.permissions, ["users:manage"]);
  const tabs = adminTabs(currentUser.permissions ?? []);

  const [result, setResult] = useState<AdminUserListResult | null>(null);
  const [summary, setSummary] = useState<AdminUserSummary | null>(null);
  const [roles, setRoles] = useState<AdminRole[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [refreshError, setRefreshError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [editUser, setEditUser] = useState<AdminUser | null>(null);
  const [resetUser, setResetUser] = useState<AdminUser | null>(null);
  const [deleteUser, setDeleteUser] = useState<AdminUser | null>(null);
  const [statusChange, setStatusChange] = useState<{
    user: AdminUser;
    nextStatus: "ACTIVE" | "SUSPENDED";
  } | null>(null);

  const searchParamsString = searchParams.toString();
  const query = useMemo<AdminUserListQuery>(() => {
    const params = new URLSearchParams(searchParamsString);
    return {
      page: Number(params.get("page")) || 1,
      pageSize: PAGE_SIZE,
      search: params.get("search") || undefined,
      role: params.get("role") || undefined,
      status: parseStatus(params.get("status")),
      sortOrder: "desc",
    };
  }, [searchParamsString]);

  const requestId = useRef(0);
  const resultRef = useRef<AdminUserListResult | null>(null);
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
    if (!canManage) return;

    const timer = window.setTimeout(() => {
      const next = searchInput.trim();
      if (appliedSearchRef.current === next) return;
      appliedSearchRef.current = next;
      const params = new URLSearchParams(paramsRef.current);
      if (next) params.set("search", next);
      else params.delete("search");
      params.set("page", "1");
      const qs = params.toString();
      router.push(qs ? `/administration?${qs}` : "/administration", {
        scroll: false,
      });
    }, 300);

    return () => window.clearTimeout(timer);
  }, [searchInput, router, canManage]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const load = useCallback(() => {
    const id = ++requestId.current;
    return Promise.allSettled([
      adminUsersRequest(query),
      adminUserSummaryRequest(),
      adminRolesRequest(),
    ]).then(([usersResult, summaryResult, rolesResult]) => {
      if (id !== requestId.current) return;
      setRefreshing(false);

      if (usersResult.status === "fulfilled") {
        resultRef.current = usersResult.value;
        setResult(usersResult.value);
        setStatus("ready");
        setRefreshError(false);
      } else if (!resultRef.current) {
        setStatus("error");
      } else {
        setRefreshError(true);
      }

      if (summaryResult.status === "fulfilled") {
        setSummary(summaryResult.value);
      } else if (resultRef.current) {
        setRefreshError(true);
      }
      if (rolesResult.status === "fulfilled") {
        setRoles(rolesResult.value.items);
      } else if (rolesResult.status === "rejected" && resultRef.current) {
        setRefreshError(true);
      }
    });
  }, [query]);

  useEffect(() => {
    if (canManage) void load();
  }, [load, canManage]);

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
    router.replace(qs ? `/administration?${qs}` : "/administration", {
      scroll: false,
    });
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
    router.push(qs ? `/administration?${qs}` : "/administration", {
      scroll: false,
    });
  }

  function clearFilters() {
    setSearchInput("");
    appliedSearchRef.current = "";
    router.push("/administration", { scroll: false });
  }

  const hasFilters = Boolean(
    searchInput.trim() || query.search || query.role || query.status,
  );

  if (!canManage) {
    return (
      <SectionPage
        title="Administration"
        description="Manage user accounts, assign roles and permissions, and review the hospital audit trail."
        tabs={tabs}
      >
        <PermissionRequired
          title="User management is restricted"
          description="Your role does not include permission to manage user accounts. Ask an administrator if you need access."
        />
      </SectionPage>
    );
  }

  const actions = (
    <>
      {result ? (
        <Badge tone="brand" className="h-9 px-3 text-[10px]">
          {formatNumber(result.meta.total)}{" "}
          {result.meta.total === 1 ? "user" : "users"}
        </Badge>
      ) : null}
      <Button
        variant="secondary"
        onClick={refresh}
        disabled={refreshing || status !== "ready"}
        aria-busy={refreshing}
        className="h-9 px-3.5"
      >
        <AppIcon
          name="refresh"
          className={cn("h-4 w-4", refreshing && "animate-spin")}
        />
        {refreshing ? "Refreshing…" : "Refresh"}
      </Button>
      <Button
        onClick={() => setCreateOpen(true)}
        disabled={status !== "ready" || roles.length === 0}
        className="h-9 px-3.5"
      >
        <AppIcon name="plus" className="h-4 w-4" />
        Add user
      </Button>
    </>
  );

  let content: ReactNode;

  if (status === "loading" || pageOutOfRange) {
    content = <UsersSkeleton />;
  } else if (status === "error" || !result) {
    content = (
      <AdminErrorState
        title="We couldn't load users"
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
        {summary ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <AdminSummaryCard
              label="Total accounts"
              value={formatNumber(summary.total)}
              detail={`${formatNumber(summary.roles)} roles configured`}
            />
            <AdminSummaryCard
              label="Active"
              value={formatNumber(summary.active)}
              detail={`${formatPercent(summary.active, summary.total)} of accounts`}
            />
            <AdminSummaryCard
              label="Pending approval"
              value={formatNumber(summary.pending)}
              detail={
                summary.pending
                  ? "Awaiting role assignment or approval"
                  : "No requests waiting"
              }
            />
            <AdminSummaryCard
              label="Suspended"
              value={formatNumber(summary.suspended)}
              detail={
                summary.suspended
                  ? "Sign-in blocked"
                  : "No suspended accounts"
              }
            />
          </div>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center gap-2 border-b border-line pb-4">
          <div className="relative min-w-[200px] max-w-[320px] flex-1">
            <AppIcon
              name="search"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search name or email…"
              aria-label="Search users"
              className="h-10 w-full rounded-md border border-line-strong bg-surface pl-9 pr-4 text-sm text-ink placeholder:text-subtle focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>

          <AdminSelect
            value={query.status ?? ""}
            ariaLabel="Filter by status"
            className="w-[172px]"
            onChange={(value) =>
              updateParams((params) => {
                if (value) params.set("status", value);
                else params.delete("status");
                params.set("page", "1");
              })
            }
          >
            <option value="">All statuses</option>
            {USER_STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </AdminSelect>

          <AdminSelect
            value={query.role ?? ""}
            ariaLabel="Filter by role"
            className="w-[172px]"
            onChange={(value) =>
              updateParams((params) => {
                if (value) params.set("role", value);
                else params.delete("role");
                params.set("page", "1");
              })
            }
          >
            <option value="">All roles</option>
            {roles.map((role) => (
              <option key={role.id} value={role.name}>
                {getRoleLabel(role.name)}
              </option>
            ))}
          </AdminSelect>

          {hasFilters ? (
            <Button
              variant="ghost"
              size="sm"
              className="h-9"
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
            Could not refresh the list — showing the last known state.
          </p>
        ) : null}

        {notice ? (
          <div
            role="status"
            className="mt-3 flex items-start justify-between gap-3 rounded-lg border border-green-200 bg-success-soft px-3.5 py-2.5 text-[12.5px] text-success"
          >
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss notification"
              className="mt-0.5 shrink-0 rounded p-0.5 transition-colors hover:bg-green-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <AppIcon name="close" className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}

        {result.items.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              icon={<AppIcon name="user" className="h-5 w-5" />}
              title={
                hasFilters
                  ? "No users match your filters"
                  : "No users yet"
              }
              description={
                hasFilters
                  ? "Try adjusting your search or filters."
                  : "Add the first staff account and assign its role."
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
                ) : (
                  <Button
                    onClick={() => setCreateOpen(true)}
                    disabled={roles.length === 0}
                    className="h-9"
                  >
                    <AppIcon name="plus" className="h-4 w-4" />
                    Add user
                  </Button>
                )
              }
            />
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {result.items.map((account) => {
              const isSelf = account.id === currentUser.id;
              const needsRole =
                account.status === "PENDING" &&
                account.role.name === "UNASSIGNED";

              return (
                <div
                  key={account.id}
                  className="rounded-lg border border-line bg-surface px-4 py-3 transition-colors hover:border-line-strong"
                >
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                    <Avatar
                      name={account.fullName}
                      src={account.avatarUrl}
                      size="sm"
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-[13.5px] font-semibold text-ink">
                          {account.fullName}
                        </p>
                        {isSelf ? (
                          <Badge tone="neutral">You</Badge>
                        ) : null}
                        <Badge tone={userStatusTone(account.status)}>
                          {account.statusLabel}
                        </Badge>
                        <Badge tone="brand">
                          {getRoleLabel(account.role.name)}
                        </Badge>
                      </div>
                      <p className="mt-0.5 truncate text-[12px] text-muted">
                        {account.email}
                      </p>
                      <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-subtle">
                        {account.isDoctor ? (
                          <>
                            <span>Doctor profile linked</span>
                            <span aria-hidden="true">·</span>
                          </>
                        ) : null}
                        {account.isEmployee ? (
                          <>
                            <span>Employee profile linked</span>
                            <span aria-hidden="true">·</span>
                          </>
                        ) : null}
                        <span>Added {formatDate(account.createdAt)}</span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {!isSelf && needsRole ? (
                        <Button
                          size="sm"
                          className="h-8"
                          onClick={() => setEditUser(account)}
                        >
                          <AppIcon name="shield" className="h-3.5 w-3.5" />
                          Assign role
                        </Button>
                      ) : null}

                      {!isSelf &&
                      !needsRole &&
                      account.status === "PENDING" ? (
                        <Button
                          size="sm"
                          className="h-8"
                          onClick={() =>
                            setStatusChange({
                              user: account,
                              nextStatus: "ACTIVE",
                            })
                          }
                        >
                          <AppIcon name="check" className="h-3.5 w-3.5" />
                          Approve
                        </Button>
                      ) : null}

                      {!isSelf && account.status === "PENDING" ? (
                        <Button
                          variant="danger"
                          size="sm"
                          className="h-8"
                          onClick={() => setDeleteUser(account)}
                        >
                          <AppIcon name="trash" className="h-3.5 w-3.5" />
                          Delete
                        </Button>
                      ) : null}

                      {!isSelf && account.status === "ACTIVE" ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          className="h-8"
                          onClick={() =>
                            setStatusChange({
                              user: account,
                              nextStatus: "SUSPENDED",
                            })
                          }
                        >
                          <AppIcon name="alert" className="h-3.5 w-3.5" />
                          Suspend
                        </Button>
                      ) : null}

                      {!isSelf && account.status === "SUSPENDED" ? (
                        <>
                          <Button
                            variant="secondary"
                            size="sm"
                            className="h-8"
                            onClick={() =>
                              setStatusChange({
                                user: account,
                                nextStatus: "ACTIVE",
                              })
                            }
                          >
                            <AppIcon name="refresh" className="h-3.5 w-3.5" />
                            Reactivate
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            className="h-8"
                            onClick={() => setDeleteUser(account)}
                          >
                            <AppIcon name="trash" className="h-3.5 w-3.5" />
                            Delete
                          </Button>
                        </>
                      ) : null}

                      <Button
                        variant="secondary"
                        size="sm"
                        className="h-8"
                        onClick={() => setEditUser(account)}
                      >
                        <AppIcon name="edit" className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8"
                        onClick={() => setResetUser(account)}
                      >
                        <AppIcon name="lock" className="h-3.5 w-3.5" />
                        Reset password
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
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

      {createOpen ? (
        <CreateUserDialog
          open
          onClose={() => setCreateOpen(false)}
          roles={roles}
          onCreated={(created) => {
            setCreateOpen(false);
            setNotice(`Account created for ${created.email}.`);
            void load();
          }}
        />
      ) : null}

      {editUser ? (
        <EditUserDialog
          key={editUser.id}
          open
          user={editUser}
          roles={roles}
          onClose={() => setEditUser(null)}
          onUpdated={(updated) => {
            setEditUser(null);
            setNotice(`${updated.fullName}'s profile was updated.`);
            void load();
          }}
        />
      ) : null}

      {resetUser ? (
        <ResetPasswordDialog
          key={resetUser.id}
          open
          user={resetUser}
          onClose={() => setResetUser(null)}
          onSuccess={(message) => {
            setResetUser(null);
            setNotice(message);
          }}
        />
      ) : null}

      {deleteUser ? (
        <DeleteUserDialog
          key={deleteUser.id}
          open
          user={deleteUser}
          onClose={() => setDeleteUser(null)}
          onDeleted={(deleted, message) => {
            setDeleteUser(null);
            setNotice(`${deleted.fullName}'s account was deleted. ${message}`);
            void load();
          }}
        />
      ) : null}

      {statusChange ? (
        <ChangeUserStatusDialog
          key={`${statusChange.user.id}:${statusChange.nextStatus}`}
          open
          user={statusChange.user}
          nextStatus={statusChange.nextStatus}
          onClose={() => setStatusChange(null)}
          onUpdated={(updated) => {
            setStatusChange(null);
            setNotice(
              `${updated.fullName} is now ${updated.statusLabel.toLowerCase()}.`,
            );
            void load();
          }}
        />
      ) : null}
    </SectionPage>
  );
}

function UsersSkeleton() {
  return (
    <div aria-busy="true">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-[86px] rounded-xl" />
        ))}
      </div>
      <div className="mt-5 flex flex-wrap gap-2 border-b border-line pb-4">
        <Skeleton className="h-10 w-[320px] max-w-full rounded-md" />
        <Skeleton className="h-10 w-[172px] rounded-md" />
        <Skeleton className="h-10 w-[172px] rounded-md" />
      </div>
      <div className="mt-4 space-y-3">
        {Array.from({ length: 5 }).map((_, index) => (
          <Skeleton key={index} className="h-[72px] rounded-lg" />
        ))}
      </div>
    </div>
  );
}
