"use client";

import Link from "next/link";
import { AppIcon } from "@/components/app-icon";
import { Badge } from "@/components/ui/badge";
import { buttonClassName } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAppSession } from "@/lib/app-session";
import { getModule, getModuleGroupLabel, type ModuleKey } from "@/lib/modules";
import { hasAnyPermission } from "@/lib/permissions";
import { getRoleLabel } from "@/lib/user";

export function ModuleWorkspace({ moduleKey }: { moduleKey: ModuleKey }) {
  const user = useAppSession();
  const hospitalModule = getModule(moduleKey);
  const role = getRoleLabel(user.role);

  if (!hospitalModule) return null;

  const allowed = hasAnyPermission(
    user.permissions,
    hospitalModule.permissions,
  );
  const groupLabel = getModuleGroupLabel(hospitalModule.group);

  return (
    <div className="enter mx-auto w-full max-w-[1080px]">
      <Link
        href="/dashboard"
        className="group inline-flex items-center gap-1.5 text-[11px] font-medium text-muted transition-colors hover:text-ink"
      >
        <AppIcon
          name="arrowLeft"
          className="h-3.5 w-3.5 transition-transform duration-150 group-hover:-translate-x-0.5"
        />
        Overview
      </Link>

      <header className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-brand-100 bg-brand-50 text-brand-700">
            <AppIcon name={hospitalModule.icon} className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-brand-700">
              {groupLabel}
            </p>
            <h1 className="mt-1 text-[26px] font-semibold tracking-[-0.03em] text-ink sm:text-[28px]">
              {hospitalModule.name}
            </h1>
            <p className="mt-1 max-w-[560px] text-[12.5px] leading-6 text-muted">
              {hospitalModule.description}
            </p>
          </div>
        </div>
      </header>

      {allowed ? (
        <div className="mt-7 grid gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
          <Card className="p-6 sm:p-7">
            <Badge tone="warning">In preparation</Badge>

            <h2 className="mt-5 text-[20px] font-semibold tracking-[-0.02em] text-ink">
              This workspace is being prepared.
            </h2>
            <p className="mt-2 max-w-[580px] text-[12.5px] leading-6 text-muted">
              {hospitalModule.name} will be available here for your role.
              Records and actions for this module are not open yet.
            </p>

            <div className="mt-6 border-t border-line pt-5">
              <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-subtle">
                What will be here
              </p>
              <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
                {hospitalModule.capabilities.map((capability) => (
                  <li
                    key={capability}
                    className="flex items-start gap-2 text-[12px] leading-5 text-muted"
                  >
                    <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
                      <AppIcon name="check" className="h-2.5 w-2.5" />
                    </span>
                    {capability}
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6 flex flex-wrap gap-2">
              <Link
                href="/dashboard"
                className={buttonClassName({
                  variant: "secondary",
                  className: "h-9",
                })}
              >
                <AppIcon name="arrowLeft" className="h-4 w-4" />
                Back to overview
              </Link>
            </div>
          </Card>

          <aside className="space-y-4">
            <Card className="p-5">
              <div className="flex items-start gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
                  <AppIcon name="shield" className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-[12px] font-semibold text-ink">
                    Access granted
                  </p>
                  <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">
                    {role}
                  </p>
                </div>
              </div>
              <p className="mt-3 text-[11.5px] leading-5 text-muted">
                This module is included in your role&apos;s access.
              </p>
            </Card>

            <Card className="p-5">
              <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-subtle">
                Need help?
              </p>
              <p className="mt-2 text-[11.5px] leading-5 text-muted">
                For access or sign-in questions, contact the IT service desk.
              </p>
              <a
                href="mailto:support@medicore.test"
                className="mt-2 inline-flex text-[11.5px] font-medium text-brand-700 hover:text-brand-800"
              >
                support@medicore.test
              </a>
            </Card>
          </aside>
        </div>
      ) : (
        <Card className="mt-7 max-w-[680px] p-6 sm:p-7">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-danger-soft text-danger">
            <AppIcon name="lock" className="h-5 w-5" />
          </span>
          <Badge tone="danger" className="mt-4">
            Access restricted
          </Badge>
          <h2 className="mt-4 text-[20px] font-semibold tracking-[-0.02em] text-ink">
            This module is not part of your role.
          </h2>
          <p className="mt-2 text-[12.5px] leading-6 text-muted">
            The {role} role does not include the{" "}
            {hospitalModule.name.toLowerCase()}. Hospital administration manages
            staff access.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link
              href="/dashboard"
              className={buttonClassName({
                variant: "secondary",
                className: "h-9",
              })}
            >
              <AppIcon name="arrowLeft" className="h-4 w-4" />
              Back to overview
            </Link>
            <a
              href="mailto:support@medicore.test"
              className={buttonClassName({
                variant: "ghost",
                className: "h-9",
              })}
            >
              Contact IT service desk
            </a>
          </div>
        </Card>
      )}
    </div>
  );
}
