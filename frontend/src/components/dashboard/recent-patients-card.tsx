import Link from "next/link";
import type { DashboardData } from "@/lib/api";
import { AppIcon } from "@/components/app-icon";
import { formatShortDate } from "@/lib/format";
import { getInitialsFromName } from "@/lib/user";
import { DashboardPanel } from "./dashboard-panel";

type Patients = NonNullable<DashboardData["patients"]>;

export function RecentPatientsCard({
  patients,
  className,
}: {
  patients: Patients;
  className?: string;
}) {
  return (
    <DashboardPanel
      title="Recent registrations"
      description="The newest patient records"
      className={className}
      action={
        <Link
          href="/patients"
          className="inline-flex items-center gap-1 text-[12px] font-medium text-brand-700 transition-colors hover:text-brand-800"
        >
          Open patients
          <AppIcon name="arrowRight" className="h-3.5 w-3.5" />
        </Link>
      }
      contentClassName="border-t border-line"
    >
      {patients.recent.length > 0 ? (
        <ul className="divide-y divide-line">
          {patients.recent.map((patient) => (
            <li key={patient.id}>
              <Link
                href={`/patients/${patient.id}`}
                className="flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-brand-50/40 sm:px-6"
              >
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-semibold text-slate-600 ring-1 ring-inset ring-slate-200"
                  aria-hidden="true"
                >
                  {getInitialsFromName(patient.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold text-ink">
                    {patient.name}
                  </p>
                  <p className="mt-0.5 truncate text-[11.5px] text-muted">
                    {patient.phone} · {patient.gender}
                  </p>
                </div>
                <span className="shrink-0 text-[11px] text-subtle">
                  {formatShortDate(patient.registeredAt)}
                </span>
                <AppIcon
                  name="chevronRight"
                  className="h-3.5 w-3.5 shrink-0 text-subtle"
                />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex min-h-[220px] flex-col items-center justify-center px-6 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <AppIcon name="patients" className="h-[18px] w-[18px]" />
          </span>
          <p className="mt-3 text-[13px] font-semibold text-ink">
            No patients registered yet
          </p>
          <p className="mt-1 max-w-[240px] text-[12px] leading-5 text-muted">
            New patient registrations will appear here.
          </p>
        </div>
      )}
    </DashboardPanel>
  );
}
