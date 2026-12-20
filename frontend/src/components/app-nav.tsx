"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { AuthUser } from "@/lib/api";
import { HOSPITAL_MODULES, MODULE_GROUPS } from "@/lib/modules";
import type { IconName } from "@/components/app-icon";
import { hasAnyPermission } from "@/lib/permissions";
import { cn } from "@/lib/cn";
import { AppIcon } from "./app-icon";

type NavItemProps = {
  href: string;
  name: string;
  icon: IconName;
  active: boolean;
  onNavigate?: () => void;
};

function NavItem({ href, name, icon, active, onNavigate }: NavItemProps) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      onClick={onNavigate}
      className={cn(
        "group relative flex items-center gap-2.5 rounded-md py-2 pl-3 pr-2.5 text-[12.5px] font-medium transition-colors duration-150",
        active
          ? "bg-brand-50 text-brand-800"
          : "text-slate-600 hover:bg-slate-50 hover:text-ink",
      )}
    >
      {active ? (
        <span
          className="absolute left-0 top-1/2 h-4 w-[2.5px] -translate-y-1/2 rounded-r-full bg-brand-600"
          aria-hidden="true"
        />
      ) : null}
      <AppIcon
        name={icon}
        className={cn(
          "h-[17px] w-[17px]",
          active
            ? "text-brand-700"
            : "text-slate-400 group-hover:text-slate-600",
        )}
      />
      <span className="truncate">{name}</span>
    </Link>
  );
}

export function AppNav({
  user,
  onNavigate,
}: {
  user: AuthUser;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const modules = HOSPITAL_MODULES.filter((module) =>
    hasAnyPermission(user.permissions, module.permissions),
  );

  return (
    <nav aria-label="Workspace" className="flex flex-col gap-5">
      <div>
        <p className="px-2.5 pb-1.5 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-subtle">
          Workspace
        </p>
        <ul className="space-y-0.5">
          {hasAnyPermission(user.permissions, ["dashboard:read"]) && (
            <li>
              <NavItem
                href="/dashboard"
                name="Overview"
                icon="overview"
                active={pathname === "/dashboard"}
                onNavigate={onNavigate}
              />
            </li>
          )}
        </ul>
      </div>

      {MODULE_GROUPS.map((group) => {
        const items = modules.filter((module) => module.group === group.id);

        if (items.length === 0) return null;

        return (
          <div key={group.id}>
            <p className="px-2.5 pb-1.5 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-subtle">
              {group.label}
            </p>
            <ul className="space-y-0.5">
              {items.map((module) => (
                <li key={module.key}>
                  <NavItem
                    href={module.href}
                    name={module.name}
                    icon={module.icon}
                    active={
                      pathname === module.href ||
                      pathname.startsWith(`${module.href}/`)
                    }
                    onNavigate={onNavigate}
                  />
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}
