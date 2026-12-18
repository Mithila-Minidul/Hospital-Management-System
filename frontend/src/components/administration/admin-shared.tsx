"use client";

import type { ReactNode } from "react";
import { AppIcon } from "@/components/app-icon";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";

export function AdminSelect({
  id,
  value,
  onChange,
  disabled,
  ariaLabel,
  className,
  children,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("relative", className)}>
      <select
        id={id}
        aria-label={ariaLabel}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 w-full appearance-none rounded-md border border-line-strong bg-surface pl-3 pr-9 text-sm text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-muted"
      >
        {children}
      </select>
      <AppIcon
        name="chevronDown"
        className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle"
      />
    </div>
  );
}

export function AdminSummaryCard({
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
      <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-subtle">
        {label}
      </p>
      <p className="mt-1.5 text-[18px] font-semibold tracking-[-0.02em] text-ink">
        {value}
      </p>
      {detail ? (
        <p className="mt-0.5 text-[11.5px] text-muted">{detail}</p>
      ) : null}
    </Card>
  );
}

export function AdminPagination({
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

export function PermissionRequired({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <Card className="p-5 sm:p-6">
      <EmptyState
        icon={<AppIcon name="lock" className="h-5 w-5" />}
        title={title}
        description={description}
      />
    </Card>
  );
}

export function AdminErrorState({
  title,
  description,
  onRetry,
}: {
  title: string;
  description: string;
  onRetry: () => void;
}) {
  return (
    <Card className="p-5 sm:p-6">
      <EmptyState
        icon={<AppIcon name="alert" className="h-5 w-5" />}
        title={title}
        description={description}
        action={
          <Button variant="secondary" onClick={onRetry}>
            <AppIcon name="refresh" className="h-4 w-4" />
            Try again
          </Button>
        }
      />
    </Card>
  );
}
