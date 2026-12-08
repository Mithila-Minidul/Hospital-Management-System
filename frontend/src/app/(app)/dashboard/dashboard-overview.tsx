"use client";

import { useState } from "react";
import Link from "next/link";
import { AppIcon } from "@/components/app-icon";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { useAppSession } from "@/lib/app-session";
import { HOSPITAL_MODULES } from "@/lib/modules";
import { hasAnyPermission } from "@/lib/permissions";
import {
  formatWorkspaceDate,
  getGreeting,
  getInitials,
  getRoleLabel,
} from "@/lib/user";

export function DashboardOverview() {
  const user = useAppSession();
  const [today] = useState(() => new Date());
  const role = getRoleLabel(user.role);

  const modules = HOSPITAL_MODULES.filter((module) =>
    hasAnyPermission(user.permissions, module.permissions),
  );

  return (
    <div className="mx-auto w-full max-w-[1400px]">
      <header className="enter flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-brand-700">
            {formatWorkspaceDate(today)}
          </p>
          <h1 className="mt-2 text-[28px] font-semibold leading-tight tracking-[-0.03em] text-ink sm:text-[30px]">
            {getGreeting(today)}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[12.5px] text-muted">
            <span>
              Signed in as{" "}
              <span className="font-medium text-ink">{user.email}</span>
            </span>
            <Badge tone="brand">{role}</Badge>
          </div>
        </div>
      </header>

      <Card className="enter-1 mt-6 overflow-hidden">
        <dl className="grid sm:grid-cols-3 sm:divide-x sm:divide-line">
          <div className="border-b border-line px-5 py-4 sm:border-b-0">
            <dt className="text-[9px] font-semibold uppercase tracking-[0.12em] text-subtle">
              Your role
            </dt>
            <dd className="mt-1 text-[15px] font-semibold tracking-[-0.01em] text-ink">
              {role}
            </dd>
          </div>
          <div className="border-b border-line px-5 py-4 sm:border-b-0">
            <dt className="text-[9px] font-semibold uppercase tracking-[0.12em] text-subtle">
              Modules available
            </dt>
            <dd className="mt-1 text-[15px] font-semibold tracking-[-0.01em] text-ink">
              {modules.length}{" "}
              <span className="text-[11px] font-normal text-subtle">
                of {HOSPITAL_MODULES.length}
              </span>
            </dd>
          </div>
          <div className="px-5 py-4">
            <dt className="text-[9px] font-semibold uppercase tracking-[0.12em] text-subtle">
              Inactivity limit
            </dt>
            <dd className="mt-1 text-[15px] font-semibold tracking-[-0.01em] text-ink">
              30 minutes
            </dd>
          </div>
        </dl>
      </Card>

      <div className="mt-7 grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section aria-labelledby="modules-heading" className="enter-2">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2
                id="modules-heading"
                className="text-[17px] font-semibold tracking-[-0.02em] text-ink"
              >
                Your modules
              </h2>
              <p className="mt-1 text-[12px] text-muted">
                The areas available to your role.
              </p>
            </div>
            <span className="hidden text-[10px] font-medium uppercase tracking-[0.1em] text-subtle sm:block">
              {modules.length} available
            </span>
          </div>

          {modules.length > 0 ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {modules.map((module) => (
                <Link
                  key={module.key}
                  href={module.href}
                  className="group flex items-start gap-3 rounded-xl border border-line bg-surface p-4 shadow-card transition-[border-color,background-color] duration-150 hover:border-brand-200 hover:bg-brand-50/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-brand-100 bg-brand-50 text-brand-700">
                    <AppIcon name={module.icon} className="h-[18px] w-[18px]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-[12.5px] font-semibold text-ink">
                        {module.name}
                      </span>
                      <AppIcon
                        name="chevronRight"
                        className="h-3.5 w-3.5 text-subtle transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-brand-700"
                      />
                    </span>
                    <span className="mt-1 block text-[11px] leading-5 text-muted">
                      {module.description}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <Card className="mt-4 p-6">
              <p className="text-[13px] font-semibold text-ink">
                No modules are assigned yet
              </p>
              <p className="mt-1.5 max-w-[420px] text-[12px] leading-5 text-muted">
                Hospital administration manages staff access. Contact them if
                you need access to a module.
              </p>
            </Card>
          )}
        </section>

        <aside className="enter-3 grid gap-4 md:grid-cols-3 xl:block xl:space-y-4">
          <Card className="overflow-hidden">
            <div className="border-b border-line px-5 py-4">
              <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-subtle">
                Signed in as
              </p>
              <div className="mt-2.5 flex items-center gap-3">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-[10px] font-semibold uppercase tracking-[0.02em] text-brand-800 ring-1 ring-inset ring-brand-200"
                  aria-hidden="true"
                >
                  {getInitials(user.email)}
                </span>
                <div className="min-w-0">
                  <p className="break-all text-[11.5px] font-medium leading-5 text-ink">
                    {user.email}
                  </p>
                  <p className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-subtle">
                    {role}
                  </p>
                </div>
              </div>
            </div>

            <div className="px-5 py-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-muted">Account status</span>
                <Badge tone="success">
                  {user.status === "ACTIVE" ? "Active" : user.status}
                </Badge>
              </div>
              <Link
                href="/account/password"
                className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3 text-[11.5px] font-medium text-slate-600 transition-colors hover:text-ink"
              >
                Change password
                <AppIcon name="chevronRight" className="h-3.5 w-3.5" />
              </Link>
            </div>
          </Card>

          <Card className="p-5">
            <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-subtle">
              Access
            </p>
            <h2 className="mt-2 text-[13px] font-semibold text-ink">
              Your access follows your role.
            </h2>
            <p className="mt-1.5 text-[11.5px] leading-5 text-muted">
              Only the modules your role needs are shown. Hospital
              administration manages staff access.
            </p>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                <AppIcon name="help" className="h-4 w-4" />
              </span>
              <p className="text-[12px] font-semibold text-ink">
                IT service desk
              </p>
            </div>
            <p className="mt-2 text-[11.5px] leading-5 text-muted">
              For sign-in, access or password issues.
            </p>
            <a
              href="mailto:support@medicore.test"
              className="mt-2 inline-flex text-[11.5px] font-medium text-brand-700 transition-colors hover:text-brand-800"
            >
              support@medicore.test
            </a>
          </Card>
        </aside>
      </div>
    </div>
  );
}
