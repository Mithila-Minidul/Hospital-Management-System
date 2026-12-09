import Link from "next/link";
import type { DashboardData } from "@/lib/api";
import { AppIcon } from "@/components/app-icon";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { formatTime } from "@/lib/format";
import { getInitialsFromName } from "@/lib/user";
import { DashboardPanel } from "./dashboard-panel";

type Appointments = NonNullable<DashboardData["appointments"]>;

const statusTones: Record<string, BadgeTone> = {
  SCHEDULED: "brand",
  COMPLETED: "success",
  CANCELLED: "neutral",
  NO_SHOW: "warning",
};

export function TodayScheduleCard({
  appointments,
  dateLabel,
  className,
}: {
  appointments: Appointments;
  dateLabel: string;
  className?: string;
}) {
  return (
    <DashboardPanel
      title="Today's schedule"
      description={`${dateLabel} · ${appointments.today} booked`}
      className={className}
      action={
        <Link
          href="/appointments"
          className="inline-flex items-center gap-1 text-[12px] font-medium text-brand-700 transition-colors hover:text-brand-800"
        >
          View appointments
          <AppIcon name="arrowRight" className="h-3.5 w-3.5" />
        </Link>
      }
      contentClassName="border-t border-line"
    >
      {appointments.schedule.length > 0 ? (
        <ul className="divide-y divide-line">
          {appointments.schedule.map((appointment) => (
            <li
              key={appointment.id}
              className="flex items-center gap-3 px-5 py-3.5 sm:px-6"
            >
              <span className="w-[62px] shrink-0 text-[12px] font-semibold tabular-nums text-ink">
                {formatTime(appointment.time)}
              </span>
              <span className="h-8 w-px shrink-0 bg-line" aria-hidden="true" />
              <span
                className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-[10px] font-semibold text-brand-800 ring-1 ring-inset ring-brand-100 sm:flex"
                aria-hidden="true"
              >
                {getInitialsFromName(appointment.patientName)}
              </span>
              <div className="min-w-0 flex-1">
                <p
                  className="truncate text-[13px] font-semibold text-ink"
                  title={appointment.patientName}
                >
                  {appointment.patientName}
                </p>
                <p className="mt-0.5 truncate text-[11.5px] text-muted">
                  {appointment.doctorName} · {appointment.department}
                </p>
              </div>
              <Badge
                tone={statusTones[appointment.status] ?? "neutral"}
                className="shrink-0 text-[9.5px]"
              >
                {appointment.statusLabel}
              </Badge>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex min-h-[250px] flex-col items-center justify-center px-6 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <AppIcon name="appointments" className="h-[18px] w-[18px]" />
          </span>
          <p className="mt-3 text-[13px] font-semibold text-ink">
            No appointments today
          </p>
          <p className="mt-1 max-w-[250px] text-[12px] leading-5 text-muted">
            Today&apos;s clinic list will appear here when appointments are
            booked.
          </p>
        </div>
      )}
    </DashboardPanel>
  );
}
