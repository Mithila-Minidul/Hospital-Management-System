"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ApiError, logoutRequest, meRequest, type AuthUser } from "@/lib/api";
import { clearToken } from "@/lib/auth";
import { AppSessionProvider } from "@/lib/app-session";
import { getUserFullName, getRoleLabel } from "@/lib/user";
import { getModuleByPath } from "@/lib/modules";
import { hasAnyPermission } from "@/lib/permissions";
import { IT_SERVICE_DESK_URL } from "@/lib/site-links";
import { useIdleTimeout } from "@/hooks/use-idle-timeout";
import { Logo } from "./brand/logo";
import { AppIcon } from "./app-icon";
import { AppNav } from "./app-nav";
import { UserMenu } from "./user-menu";
import { IdleWarning } from "./idle-warning";
import { Avatar } from "./ui/avatar";
import { Button, buttonClassName } from "./ui/button";
import { Card } from "./ui/card";

type ShellStatus = "loading" | "ready" | "error";

function subscribeFullscreen(onChange: () => void) {
  document.addEventListener("fullscreenchange", onChange);
  return () => document.removeEventListener("fullscreenchange", onChange);
}

function getFullscreenSnapshot() {
  return Boolean(document.fullscreenElement);
}

function getFullscreenServerSnapshot() {
  return false;
}

function ModuleAccessRestricted({
  moduleName,
  role,
}: {
  moduleName: string;
  role: string;
}) {
  return (
    <div className="enter mx-auto w-full max-w-[680px]">
      <Card className="p-6 sm:p-7">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-danger-soft text-danger">
          <AppIcon name="lock" className="h-5 w-5" />
        </span>
        <p className="mt-4 text-[10px] font-semibold uppercase tracking-[0.12em] text-danger">
          Access restricted
        </p>
        <h1 className="mt-2 text-[22px] font-semibold tracking-[-0.03em] text-ink">
          This module is not part of your role
        </h1>
        <p className="mt-2 max-w-[560px] text-[12.5px] leading-6 text-muted">
          The {role} role does not include access to {moduleName}. Hospital
          administration manages staff access.
        </p>
        <Link
          href="/dashboard"
          className={buttonClassName({
            variant: "secondary",
            className: "mt-5 h-9",
          })}
        >
          <AppIcon name="arrowLeft" className="h-4 w-4" />
          Back to overview
        </Link>
      </Card>
    </div>
  );
}

function WorkspaceLoading() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="flex h-16 shrink-0 items-center border-b border-line bg-surface px-5 sm:px-8">
        <Logo href="/dashboard" />
      </header>
      <main
        className="flex flex-1 items-center justify-center px-6 py-12"
        role="status"
        aria-live="polite"
      >
        <div className="text-center">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg border border-brand-100 bg-brand-50">
            <span
              className="h-4 w-4 animate-spin rounded-full border-2 border-brand-200 border-t-brand-700"
              aria-hidden="true"
            />
          </div>
          <p className="mt-4 text-[13px] font-medium text-ink">
            Opening your workspace…
          </p>
          <p className="mt-1 text-[11px] text-subtle">
            Checking your staff access.
          </p>
        </div>
      </main>
    </div>
  );
}

function WorkspaceError({
  signingOut,
  onRetry,
  onSignOut,
}: {
  signingOut: boolean;
  onRetry: () => void;
  onSignOut: () => void;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="flex h-16 shrink-0 items-center border-b border-line bg-surface px-5 sm:px-8">
        <Logo href="/dashboard" />
      </header>
      <main className="flex flex-1 items-center justify-center px-5 py-12">
        <Card className="enter w-full max-w-[420px] p-6 sm:p-7">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-warning-soft text-warning">
            <AppIcon name="alert" className="h-5 w-5" />
          </span>
          <h1 className="mt-4 text-[21px] font-semibold tracking-[-0.02em] text-ink">
            We couldn’t open your workspace
          </h1>
          <p className="mt-2 text-[12.5px] leading-6 text-muted" role="alert">
            Check your connection and try again. If the problem continues,
            contact the IT service desk.
          </p>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <Button onClick={onRetry} className="h-10 sm:flex-1">
              Try again
            </Button>
            <Button
              variant="secondary"
              onClick={onSignOut}
              disabled={signingOut}
              className="h-10 sm:flex-1"
            >
              {signingOut ? "Signing out…" : "Sign out"}
            </Button>
          </div>
          <p className="mt-4 text-[10.5px] text-subtle">
            IT service desk ·{" "}
            <a
              href="mailto:support@medicore.test"
              className="font-medium text-brand-700 hover:text-brand-800"
            >
              support@medicore.test
            </a>
          </p>
        </Card>
      </main>
    </div>
  );
}

function SidebarFooter() {
  return (
    <div className="shrink-0 border-t border-line px-3 py-3">
      <p className="px-2.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-subtle">
        MediCore Hospital
      </p>
      <a
        href={IT_SERVICE_DESK_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-1 flex items-center gap-2 rounded-md px-2.5 py-2 text-[11.5px] font-medium text-muted transition-colors hover:bg-slate-50 hover:text-ink"
      >
        <AppIcon name="help" className="h-4 w-4 text-subtle" />
        IT service desk
      </a>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<ShellStatus>("loading");
  const [reloadKey, setReloadKey] = useState(0);
  const [signingOut, setSigningOut] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const isFullscreen = useSyncExternalStore(
    subscribeFullscreen,
    getFullscreenSnapshot,
    getFullscreenServerSnapshot,
  );
  const fullscreenSupported =
    typeof document !== "undefined" &&
    typeof document.documentElement.requestFullscreen === "function";

  const drawerRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const restoreFocusRef = useRef(true);
  const endingRef = useRef(false);

  useEffect(() => {
    let cancelled = false;

    meRequest()
      .then((profile) => {
        if (cancelled) return;
        setUser(profile);
        endingRef.current = false;
        setSigningOut(false);
        setStatus("ready");
      })
      .catch((error: unknown) => {
        if (cancelled) return;

        if (error instanceof ApiError && error.status === 401) {
          clearToken();
          router.replace("/login");
          return;
        }

        setStatus("error");
      });

    return () => {
      cancelled = true;
    };
  }, [router, reloadKey]);

  useEffect(() => {
    const refresh = () => setReloadKey((key) => key + 1);
    window.addEventListener("hms:session-updated", refresh);

    return () => {
      window.removeEventListener("hms:session-updated", refresh);
    };
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // The browser may reject the request (e.g. permissions or gestures).
    }
  }, []);

  const endSession = useCallback(
    async (redirectTo: string) => {
      if (endingRef.current) return;
      endingRef.current = true;
      setSigningOut(true);
      clearToken();

      await Promise.race([
        logoutRequest().catch(() => undefined),
        new Promise<void>((resolve) => {
          window.setTimeout(resolve, 1500);
        }),
      ]);

      router.replace(redirectTo);
    },
    [router],
  );

  const { secondsLeft, stayLoggedIn } = useIdleTimeout({
    enabled: status === "ready" && !signingOut,
    onTimeout: () => {
      void endSession("/login?timeout=1");
    },
  });

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const onChange = () => {
      if (media.matches) {
        restoreFocusRef.current = false;
        setMobileOpen(false);
      }
    };

    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;

    document.body.style.overflow = "hidden";
    const menuButton = menuButtonRef.current;

    const focusTimer = window.setTimeout(() => {
      document.getElementById("mobile-nav-close")?.focus();
    }, 20);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
        return;
      }

      if (event.key !== "Tab") return;

      const focusables = drawerRef.current?.querySelectorAll<HTMLElement>(
        "a[href], button:not([disabled])",
      );

      if (!focusables || focusables.length === 0) return;

      const first = focusables[0];
      const last = focusables[focusables.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKeyDown);
      window.clearTimeout(focusTimer);

      if (restoreFocusRef.current) {
        menuButton?.focus();
      }
    };
  }, [mobileOpen]);

  if (status === "loading") {
    return <WorkspaceLoading />;
  }

  if (status === "error" || !user) {
    return (
      <WorkspaceError
        signingOut={signingOut}
        onRetry={() => {
          setStatus("loading");
          setReloadKey((key) => key + 1);
        }}
        onSignOut={() => {
          void endSession("/login");
        }}
      />
    );
  }

  const currentModule = getModuleByPath(pathname);
  const isDashboard = pathname === "/dashboard";

  const writeGuards: { matches: boolean; permissions: string[] }[] = [
    {
      matches:
        pathname === "/patients/new" ||
        /\/patients\/[^/]+\/edit$/.test(pathname),
      permissions: ["patients:write"],
    },
    {
      matches: pathname === "/medical-records/new",
      permissions: ["records:write"],
    },
    {
      matches:
        pathname === "/staff/doctors/new" ||
        /\/staff\/doctors\/[^/]+\/edit$/.test(pathname),
      permissions: ["doctors:write"],
    },
    {
      matches: pathname === "/admissions/wards",
      permissions: ["admissions:configure"],
    },
    {
      matches: pathname === "/laboratory/catalog",
      permissions: ["lab:configure"],
    },
  ];

  const writeGuard = writeGuards.find((entry) => entry.matches);
  const requiredPermissions = isDashboard
    ? ["dashboard:read"]
    : writeGuard
      ? writeGuard.permissions
      : currentModule
        ? currentModule.key === "staff" &&
          (pathname.startsWith("/staff/employees") ||
            pathname.startsWith("/staff/attendance") ||
            pathname.startsWith("/staff/leaves"))
          ? ["staff:read"]
          : currentModule.key === "staff" &&
              (pathname.startsWith("/staff/doctors") ||
                pathname.startsWith("/staff/departments") ||
                pathname.startsWith("/staff/schedules"))
            ? ["doctors:read"]
            : currentModule.permissions
        : [];

  const restrictedName = hasAnyPermission(user.permissions, requiredPermissions)
    ? null
    : isDashboard
      ? "Overview"
      : currentModule && currentModule.key !== "administration"
        ? currentModule.name
        : null;
  const sectionLabel =
    pathname === "/dashboard"
      ? "Overview"
      : (currentModule?.name ?? "Workspace");
  const closeDrawer = () => {
    restoreFocusRef.current = true;
    setMobileOpen(false);
  };

  return (
    <AppSessionProvider user={user}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-surface focus:px-4 focus:py-2 focus:text-[12px] focus:font-semibold focus:text-brand-800 focus:shadow-overlay"
      >
        Skip to content
      </a>

      <div className="min-h-screen bg-canvas" inert={mobileOpen || signingOut}>
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] flex-col border-r border-line bg-surface lg:flex print:hidden">
          <div className="flex h-16 shrink-0 items-center border-b border-line px-5">
            <Logo href="/dashboard" />
          </div>
          <div className="scroll-slim flex-1 overflow-y-auto px-3 py-4">
            <AppNav user={user} />
          </div>
          <SidebarFooter />
        </aside>

        <div className="lg:pl-[264px] workspace-canvas min-h-screen print:pl-0">
          <header className="sticky top-0 z-20 border-b border-line bg-surface/95 backdrop-blur supports-[backdrop-filter]:bg-surface/85 print:hidden">
            <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
              <button
                ref={menuButtonRef}
                type="button"
                onClick={() => {
                  restoreFocusRef.current = true;
                  setMobileOpen(true);
                }}
                aria-label="Open workspace navigation"
                aria-expanded={mobileOpen}
                aria-controls="mobile-navigation"
                className="flex h-9 w-9 items-center justify-center rounded-md text-muted transition-colors hover:bg-slate-100 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 lg:hidden"
              >
                <AppIcon name="menu" className="h-5 w-5" />
              </button>

              <div className="lg:hidden">
                <Logo href="/dashboard" showHms={false} />
              </div>

              <div className="hidden min-w-0 lg:block">
                <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-subtle">
                  MediCore Hospital
                </p>
                <p className="mt-0.5 truncate text-[13px] font-semibold text-ink">
                  {sectionLabel}
                </p>
              </div>

              <div className="ml-auto flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void toggleFullscreen();
                  }}
                  disabled={!fullscreenSupported}
                  aria-label={
                    isFullscreen ? "Exit full screen" : "Enter full screen"
                  }
                  aria-pressed={isFullscreen}
                  title={
                    fullscreenSupported
                      ? isFullscreen
                        ? "Exit full screen"
                        : "Enter full screen"
                      : "Full screen is not supported by this browser"
                  }
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-transparent text-muted transition-colors hover:border-line hover:bg-slate-50 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:border-transparent disabled:hover:bg-transparent disabled:hover:text-muted"
                >
                  <AppIcon
                    name={isFullscreen ? "minimize" : "maximize"}
                    className="h-4 w-4"
                  />
                </button>
                <UserMenu
                  user={user}
                  signingOut={signingOut}
                  onSignOut={() => {
                    void endSession("/login");
                  }}
                />
              </div>
            </div>
          </header>

          <main
            id="main-content"
            tabIndex={-1}
            className="mx-auto w-full max-w-[1400px] px-4 py-6 focus:outline-none sm:px-6 lg:px-8 lg:py-8 print:max-w-none print:px-0 print:py-0"
          >
            {restrictedName ? (
              <ModuleAccessRestricted
                moduleName={restrictedName}
                role={getRoleLabel(user.role)}
              />
            ) : (
              children
            )}
          </main>
        </div>
      </div>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-navy-deep/45 backdrop-blur-[2px]"
            onClick={closeDrawer}
            aria-hidden="true"
          />

          <div
            ref={drawerRef}
            id="mobile-navigation"
            role="dialog"
            aria-modal="true"
            aria-label="Workspace navigation"
            className="drawer-in absolute inset-y-0 left-0 flex w-[292px] max-w-[85vw] flex-col border-r border-line bg-surface shadow-overlay"
          >
            <div className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-line px-4">
              <Logo href="/dashboard" onClick={closeDrawer} />
              <button
                id="mobile-nav-close"
                type="button"
                onClick={closeDrawer}
                aria-label="Close workspace navigation"
                className="flex h-9 w-9 items-center justify-center rounded-md text-muted transition-colors hover:bg-slate-100 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                <AppIcon name="close" className="h-5 w-5" />
              </button>
            </div>

            <div className="scroll-slim flex-1 overflow-y-auto px-3 py-4">
              <AppNav
                user={user}
                onNavigate={() => {
                  setMobileOpen(false);
                }}
              />
            </div>

            <div className="shrink-0 border-t border-line p-3">
              <div className="flex items-center gap-2.5 px-2 py-1.5">
                <Avatar
                  name={getUserFullName(user)}
                  src={user.avatarUrl}
                  size="nav"
                />
                <div className="min-w-0">
                  <p className="truncate text-[11.5px] font-medium text-ink">
                    {getUserFullName(user)}
                  </p>
                  <p className="mt-0.5 truncate text-[10px] text-subtle">
                    {user.email}
                  </p>
                  <p className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-subtle">
                    {getRoleLabel(user.role)}
                  </p>
                </div>
              </div>

              <Link
                href="/profile"
                onClick={() => setMobileOpen(false)}
                className="mt-1 flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[12px] font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-ink"
              >
                <AppIcon name="staff" className="h-4 w-4 text-subtle" />
                My profile
              </Link>

              <Link
                href="/account/password"
                onClick={() => setMobileOpen(false)}
                className="mt-1 flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[12px] font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-ink"
              >
                <AppIcon name="lock" className="h-4 w-4 text-subtle" />
                Change password
              </Link>

              <button
                type="button"
                onClick={() => {
                  restoreFocusRef.current = false;
                  setMobileOpen(false);
                  void endSession("/login");
                }}
                className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[12px] font-medium text-slate-600 transition-colors hover:bg-danger-soft hover:text-danger"
              >
                <AppIcon name="logout" className="h-4 w-4 text-subtle" />
                Sign out
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {secondsLeft !== null ? (
        <IdleWarning
          secondsLeft={secondsLeft}
          onStay={stayLoggedIn}
          onSignOut={() => {
            void endSession("/login");
          }}
        />
      ) : null}

      {signingOut ? (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-canvas/80 backdrop-blur-sm"
          role="status"
          aria-live="polite"
        >
          <div className="flex items-center gap-3 rounded-xl border border-line bg-surface px-5 py-4 shadow-overlay">
            <span
              className="h-4 w-4 animate-spin rounded-full border-2 border-brand-200 border-t-brand-700"
              aria-hidden="true"
            />
            <p className="text-[12.5px] font-medium text-ink">
              Signing you out…
            </p>
          </div>
        </div>
      ) : null}
    </AppSessionProvider>
  );
}
