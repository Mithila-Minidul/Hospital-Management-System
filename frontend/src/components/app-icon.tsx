import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type IconName =
  | "overview"
  | "patients"
  | "appointments"
  | "records"
  | "lab"
  | "pharmacy"
  | "billing"
  | "admissions"
  | "staff"
  | "reports"
  | "administration"
  | "menu"
  | "close"
  | "chevronDown"
  | "chevronRight"
  | "chevronLeft"
  | "user"
  | "inventory"
  | "archive"
  | "logout"
  | "lock"
  | "arrowLeft"
  | "arrowRight"
  | "help"
  | "shield"
  | "clock"
  | "alert"
  | "check"
  | "refresh"
  | "search"
  | "plus"
  | "edit"
  | "download"
  | "upload"
  | "file"
  | "trash"
  | "phone"
  | "doctor"
  | "building"
  | "calendar"
  | "eye"
  | "maximize"
  | "minimize";

const icons: Record<IconName, ReactNode> = {
  overview: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
    </>
  ),
  patients: (
    <>
      <circle cx="10" cy="8" r="3.2" />
      <path d="M4.2 19.5c.6-3.3 2.9-5.3 5.8-5.3s5.2 2 5.8 5.3" />
      <path d="M18.5 8v5M16 10.5h5" />
    </>
  ),
  appointments: (
    <>
      <rect x="3.5" y="5" width="17" height="15" rx="2" />
      <path d="M8 3.5v3M16 3.5v3M3.5 9.5h17" />
      <path d="M8 13h2.5M13.5 13H16M8 16.5h2.5" />
    </>
  ),
  records: (
    <>
      <path d="M6 3.5h7.5L18 8v12.5H6z" />
      <path d="M13.5 3.5V8H18" />
      <path d="M9 12h6M9 15.5h6" />
    </>
  ),
  lab: (
    <>
      <path d="M9 3.5h6M10 3.5v6l-4.7 7.9A1.9 1.9 0 0 0 6.9 20.5h10.2a1.9 1.9 0 0 0 1.6-3.1L14 9.5v-6" />
      <path d="M7.7 14.5h8.6" />
    </>
  ),
  pharmacy: (
    <>
      <path d="M8.5 3.5h7M9.5 3.5v3h5v-3M7 6.5h10v14H7z" />
      <path d="M12 10v6M9 13h6" />
    </>
  ),
  billing: (
    <>
      <path d="M6 3.5h12v17l-3-2-3 2-3-2-3 2z" />
      <path d="M9 8h6M9 11.5h6M9 15h3.5" />
    </>
  ),
  admissions: (
    <>
      <path d="M3 20V8M21 20v-4.5H3" />
      <path d="M3 15.5h18v-2a2 2 0 0 0-2-2H10a2 2 0 0 0-2 2v2" />
      <circle cx="6.5" cy="10.3" r="1.4" />
    </>
  ),
  staff: (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3.5 19c.6-3.1 2.8-5 5.5-5s4.9 1.9 5.5 5" />
      <path d="M15.5 5.7a2.7 2.7 0 0 1 0 5.2M17 14.1c2 .6 3.3 2.3 3.6 4.6" />
    </>
  ),
  reports: (
    <>
      <path d="M4 20V4M4 20h16" />
      <path d="M8 17v-4M12 17V8.5M16 17v-6.5" />
    </>
  ),
  administration: (
    <>
      <path d="M4 7h8M17 7h3M4 17h3M12 17h8" />
      <circle cx="14.5" cy="7" r="2.2" />
      <circle cx="9.5" cy="17" r="2.2" />
    </>
  ),
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  chevronDown: <path d="m6 9 6 6 6-6" />,
  chevronRight: <path d="m9 6 6 6-6 6" />,
  chevronLeft: <path d="m15 6-6 6 6 6" />,
  user: (
    <>
      <circle cx="12" cy="8" r="3.4" />
      <path d="M5 20c.8-3.4 3.4-5 7-5s6.2 1.6 7 5" />
    </>
  ),
  inventory: (
    <>
      <rect x="3.5" y="5" width="17" height="15" rx="1.5" />
      <path d="M3.5 10h17M3.5 15h17" />
      <path d="m8 7.5.8.8L10.2 7M13.5 7.5l.8.8 1.4-1.4M8 12.5l.8.8 1.4-1.4M13.5 12.5l.8.8 1.4-1.4M8 17.5l.8.8 1.4-1.4M13.5 17.5l.8.8 1.4-1.4" />
    </>
  ),
  archive: (
    <>
      <rect x="3.5" y="4.5" width="17" height="5" rx="1" />
      <path d="M5.5 9.5v9A1.5 1.5 0 0 0 7 20h10a1.5 1.5 0 0 0 1.5-1.5v-9" />
      <path d="M10 13h4" />
    </>
  ),
  logout: (
    <>
      <path d="M9.5 4.5H5.8A1.8 1.8 0 0 0 4 6.3v11.4a1.8 1.8 0 0 0 1.8 1.8h3.7" />
      <path d="m15 8 4 4-4 4M19 12H9" />
    </>
  ),
  lock: (
    <>
      <rect x="4.5" y="9" width="15" height="11" rx="2" />
      <path d="M8 9V6.8a4 4 0 0 1 8 0V9" />
    </>
  ),
  arrowLeft: <path d="M19.5 12h-15M10 6.5 4.5 12l5.5 5.5" />,
  arrowRight: <path d="M4.5 12h15M14 6.5l5.5 5.5-5.5 5.5" />,
  help: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M9.8 9.4a2.4 2.4 0 1 1 3.4 2.2c-.8.4-1.2 1-1.2 1.9" />
      <path d="M12 16.8v.2" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3.5 18.5 6v5c0 4.3-2.8 7.4-6.5 8.5C8.3 18.4 5.5 15.3 5.5 11V6z" />
      <path d="m9.5 11.5 1.8 1.8 3.4-3.6" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 1.8" />
    </>
  ),
  alert: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5v5.5M12 16.2v.3" />
    </>
  ),
  check: <path d="m5 12.5 4.2 4L19 7" />,
  refresh: (
    <>
      <path d="M20 11a8 8 0 0 0-14.8-4.4L3.5 9" />
      <path d="M3.5 4.5V9H8" />
      <path d="M4 13a8 8 0 0 0 14.8 4.4l1.7-2.4" />
      <path d="M20.5 19.5V15H16" />
    </>
  ),
  search: (
    <>
      <circle cx="10.8" cy="10.8" r="6.2" />
      <path d="m15.4 15.4 4.1 4.1" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  edit: (
    <>
      <path d="M4.5 19.5h4l10-10a2.1 2.1 0 0 0-3-3l-10 10z" />
      <path d="m13.5 7.5 3 3" />
    </>
  ),
  download: (
    <>
      <path d="M12 4v10M8 10.5l4 4 4-4" />
      <path d="M5 16.5v2.2c0 .7.6 1.3 1.3 1.3h11.4c.7 0 1.3-.6 1.3-1.3v-2.2" />
    </>
  ),
  upload: (
    <>
      <path d="M12 16V6M8 9.5l4-4 4 4" />
      <path d="M5 16.5v2.2c0 .7.6 1.3 1.3 1.3h11.4c.7 0 1.3-.6 1.3-1.3v-2.2" />
    </>
  ),
  file: (
    <>
      <path d="M6 3.5h7.5L18 8v12.5H6z" />
      <path d="M13.5 3.5V8H18" />
    </>
  ),
  trash: (
    <>
      <path d="M4.5 6.5h15" />
      <path d="M9 6.5V4h6v2.5" />
      <path d="M6.5 6.5l.8 14h9.4l.8-14" />
      <path d="M10 10.5v6M14 10.5v6" />
    </>
  ),
  phone: (
    <path d="M8 4.5H5.5A1.5 1.5 0 0 0 4 6.2c.4 7.4 6.4 13.4 13.8 13.8a1.5 1.5 0 0 0 1.7-1.5V16l-4-1.5-2 2a14 14 0 0 1-6.5-6.5l2-2z" />
  ),
  doctor: (
    <>
      <path d="M6 3.5v4.7a4 4 0 0 0 8 0V3.5" />
      <path d="M10 12.2v3.3a4.5 4.5 0 0 0 9 0v-2.4" />
      <circle cx="19" cy="11.2" r="1.7" />
    </>
  ),
  building: (
    <>
      <rect x="4.5" y="3.5" width="15" height="17" rx="1.5" />
      <path d="M8.5 7h2M13.5 7h2M8.5 11h2M13.5 11h2M8.5 15h2M13.5 15h2" />
      <path d="M10 20.5v-2.7h4v2.7" />
    </>
  ),
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15" rx="2" />
      <path d="M8 3.5v3M16 3.5v3M3.5 9.5h17" />
      <path d="M8 13h2.2M13.8 13H16M8 16.5h2.2M13.8 16.5H16" />
    </>
  ),
  eye: (
    <>
      <path d="M2.8 12S6 6.5 12 6.5 21.2 12 21.2 12 18 17.5 12 17.5 2.8 12 2.8 12Z" />
      <circle cx="12" cy="12" r="2.6" />
    </>
  ),
  maximize: (
    <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
  ),
  minimize: (
    <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
  ),
};

export function AppIcon({
  name,
  className,
}: {
  name: IconName;
  className?: string;
}) {
  const hasCustomSize = className
    ?.split(/\s+/)
    .some((token) => /^[hw]-/.test(token));

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn(
        "shrink-0",
        hasCustomSize ? undefined : "h-[18px] w-[18px]",
        className,
      )}
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {icons[name]}
    </svg>
  );
}
