import Link from "next/link";
import type { DashboardData } from "@/lib/api";
import { AppIcon } from "@/components/app-icon";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { formatShortDate } from "@/lib/format";
import { DashboardPanel } from "./dashboard-panel";

type Pharmacy = NonNullable<DashboardData["pharmacy"]>;

const severityTones: Record<string, BadgeTone> = {
  expired: "danger",
  "out-of-stock": "danger",
  critical: "warning",
  expiring: "warning",
  low: "neutral",
};

export function PharmacyAlertsCard({
  pharmacy,
  className,
}: {
  pharmacy: Pharmacy;
  className?: string;
}) {
  return (
    <DashboardPanel
      title="Pharmacy alerts"
      description={`${pharmacy.alertCount} items need attention`}
      className={className}
      action={
        <Link
          href="/pharmacy"
          className="inline-flex items-center gap-1 text-[12px] font-medium text-brand-700 transition-colors hover:text-brand-800"
        >
          Open pharmacy
          <AppIcon name="arrowRight" className="h-3.5 w-3.5" />
        </Link>
      }
      contentClassName="border-t border-line"
    >
      {pharmacy.items.length > 0 ? (
        <ul className="divide-y divide-line">
          {pharmacy.items.map((medicine) => {
            const expired = medicine.severity === "expired";
            return (
              <li
                key={medicine.id}
                className="flex items-center gap-3 px-5 py-3.5 sm:px-6"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                  <AppIcon name="pharmacy" className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p
                    className="truncate text-[13px] font-semibold text-ink"
                    title={medicine.name}
                  >
                    {medicine.name}
                  </p>
                  <p className="mt-0.5 truncate text-[11.5px] text-muted">
                    Stock {medicine.stock}
                    {" · "}
                    {expired ? "Expired" : "Expires"}{" "}
                    {formatShortDate(medicine.expiryDate)}
                  </p>
                </div>
                <Badge
                  tone={severityTones[medicine.severity] ?? "neutral"}
                  className="shrink-0 text-[9.5px]"
                >
                  {medicine.severityLabel}
                </Badge>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="flex min-h-[220px] flex-col items-center justify-center px-6 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
            <AppIcon name="check" className="h-[18px] w-[18px]" />
          </span>
          <p className="mt-3 text-[13px] font-semibold text-ink">
            Inventory is within safe limits
          </p>
          <p className="mt-1 max-w-[240px] text-[12px] leading-5 text-muted">
            Low stock and expiring medicines will be flagged here.
          </p>
        </div>
      )}
    </DashboardPanel>
  );
}
