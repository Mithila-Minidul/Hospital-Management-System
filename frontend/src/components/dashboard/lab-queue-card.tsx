import Link from "next/link";
import type { DashboardData } from "@/lib/api";
import { AppIcon } from "@/components/app-icon";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { PatientAvatar } from "@/components/patients/patient-avatar";
import { formatShortDate, formatTime } from "@/lib/format";
import { DashboardPanel } from "./dashboard-panel";

type Laboratory = NonNullable<DashboardData["laboratory"]>;

const statusTones: Record<string, BadgeTone> = {
  REQUESTED: "neutral",
  COLLECTED: "brand",
  IN_PROGRESS: "warning",
};

function requestedLabel(iso: string) {
  const date = new Date(iso);
  const today = new Date();

  if (
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate()
  ) {
    return `Today · ${formatTime(iso)}`;
  }

  return formatShortDate(iso);
}

export function LabQueueCard({
  laboratory,
  className,
}: {
  laboratory: Laboratory;
  className?: string;
}) {
  return (
    <DashboardPanel
      title="Laboratory queue"
      description={`${laboratory.pending} tests open · oldest requests first`}
      className={className}
      action={
        <Link
          href="/laboratory"
          className="inline-flex items-center gap-1 text-[12px] font-medium text-brand-700 transition-colors hover:text-brand-800"
        >
          Open laboratory
          <AppIcon name="arrowRight" className="h-3.5 w-3.5" />
        </Link>
      }
      contentClassName="border-t border-line"
    >
      {laboratory.queue.length > 0 ? (
        <ul className="divide-y divide-line">
          {laboratory.queue.map((test) => (
            <li key={test.id}>
              <Link
                href={`/laboratory/${test.id}`}
                className="flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-brand-50/40 sm:px-6"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                  <AppIcon name="lab" className="h-4 w-4" />
                </span>
                <PatientAvatar
                  name={test.patientName}
                  src={test.patientPhotoUrl}
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <p
                    className="truncate text-[13px] font-semibold text-ink"
                    title={test.testName}
                  >
                    {test.testName}
                  </p>
                  <p className="mt-0.5 truncate text-[11.5px] text-muted">
                    {test.patientName} · Requested{" "}
                    {requestedLabel(test.requestedAt)}
                  </p>
                </div>
                <Badge
                  tone={statusTones[test.status] ?? "neutral"}
                  className="shrink-0 text-[9.5px]"
                >
                  {test.statusLabel}
                </Badge>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex min-h-[220px] flex-col items-center justify-center px-6 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <AppIcon name="lab" className="h-[18px] w-[18px]" />
          </span>
          <p className="mt-3 text-[13px] font-semibold text-ink">
            The laboratory queue is clear
          </p>
          <p className="mt-1 max-w-[240px] text-[12px] leading-5 text-muted">
            New test requests will appear here for sample collection and
            results.
          </p>
        </div>
      )}
    </DashboardPanel>
  );
}
