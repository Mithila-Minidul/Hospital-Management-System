import Link from "next/link";
import type { DashboardData } from "@/lib/api";
import { AppIcon } from "@/components/app-icon";
import { formatNumber, formatPercent } from "@/lib/format";
import { DashboardPanel } from "./dashboard-panel";

const STATUS_COLORS: Record<string, string> = {
  COMPLETED: "#17669f",
  SCHEDULED: "#0f766e",
  CANCELLED: "#d97706",
  NO_SHOW: "#b42318",
};

type AppointmentMix = NonNullable<DashboardData["appointments"]>;

export function AppointmentMixCard({
  appointments,
  className,
}: {
  appointments: AppointmentMix;
  className?: string;
}) {
  const total = appointments.breakdown.reduce(
    (sum, entry) => sum + entry.count,
    0,
  );
  const radius = 62;
  const circumference = 2 * Math.PI * radius;

  const segments = appointments.breakdown.map((entry, index) => {
    const length = (entry.count / total) * circumference;
    const preceding = appointments.breakdown
      .slice(0, index)
      .reduce((sum, previous) => sum + previous.count, 0);

    return {
      ...entry,
      length,
      offset: (preceding / total) * circumference,
      color: STATUS_COLORS[entry.status] ?? "#7b8794",
    };
  });

  return (
    <DashboardPanel
      title="Appointment mix"
      description="Bookings over the last 30 days and the week ahead"
      className={className}
      action={
        <Link
          href="/appointments"
          className="inline-flex items-center gap-1 text-[12px] font-medium text-brand-700 transition-colors hover:text-brand-800"
        >
          View all
          <AppIcon name="arrowRight" className="h-3.5 w-3.5" />
        </Link>
      }
      contentClassName="px-5 pb-5 sm:px-6 sm:pb-6"
    >
      {total > 0 ? (
        <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
          <div className="relative h-[158px] w-[158px] shrink-0">
            <svg
              viewBox="0 0 160 160"
              className="h-full w-full"
              role="img"
              aria-label={`${formatNumber(total)} appointments. ${appointments.breakdown
                .map(
                  (entry) =>
                    `${entry.label}: ${formatNumber(entry.count)} (${formatPercent(entry.count, total)})`,
                )
                .join(", ")}.`}
            >
              <circle
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke="#edf2f6"
                strokeWidth="18"
              />
              <g transform="rotate(-90 80 80)">
                {segments.map((segment) => {
                  const visible = Math.max(segment.length - 4, 0);
                  return (
                    <circle
                      key={segment.status}
                      cx="80"
                      cy="80"
                      r={radius}
                      fill="none"
                      stroke={segment.color}
                      strokeWidth="18"
                      strokeDasharray={`${visible} ${circumference - visible}`}
                      strokeDashoffset={-segment.offset}
                    >
                      <title>
                        {segment.label}: {segment.count}
                      </title>
                    </circle>
                  );
                })}
              </g>
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[26px] font-semibold leading-none tracking-[-0.04em] text-ink">
                {formatNumber(total)}
              </span>
              <span className="mt-1 text-[10.5px] font-medium uppercase tracking-[0.1em] text-subtle">
                appointments
              </span>
            </div>
          </div>

          <ul className="w-full space-y-3">
            {appointments.breakdown.map((entry) => (
              <li
                key={entry.status}
                className="flex items-center justify-between gap-3"
              >
                <span className="flex min-w-0 items-center gap-2 text-[12.5px] text-muted">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{
                      backgroundColor: STATUS_COLORS[entry.status] ?? "#7b8794",
                    }}
                  />
                  <span className="truncate">{entry.label}</span>
                </span>
                <span className="shrink-0 text-[12px] tabular-nums text-subtle">
                  <span className="font-semibold text-ink">
                    {formatNumber(entry.count)}
                  </span>{" "}
                  · {formatPercent(entry.count, total)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="flex min-h-[200px] flex-col items-center justify-center rounded-xl border border-dashed border-line bg-surface-muted/40 px-6 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <AppIcon name="appointments" className="h-[18px] w-[18px]" />
          </span>
          <p className="mt-3 text-[13px] font-semibold text-ink">
            No appointments booked
          </p>
          <p className="mt-1 max-w-[240px] text-[12px] leading-5 text-muted">
            The appointment mix will appear once bookings are created.
          </p>
        </div>
      )}
    </DashboardPanel>
  );
}
