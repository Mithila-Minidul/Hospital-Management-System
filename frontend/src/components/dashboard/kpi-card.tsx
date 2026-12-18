import type { IconName } from "@/components/app-icon";
import { AppIcon } from "@/components/app-icon";
import { cn } from "@/lib/cn";
import { Card } from "@/components/ui/card";

export type KpiTone = "brand" | "teal" | "amber" | "rose";

const toneClasses: Record<KpiTone, string> = {
  brand: "bg-brand-50 text-brand-700 ring-brand-100",
  teal: "bg-teal-50 text-teal-700 ring-teal-100",
  amber: "bg-amber-50 text-amber-700 ring-amber-100",
  rose: "bg-rose-50 text-rose-700 ring-rose-100",
};

const accentClasses: Record<KpiTone, string> = {
  brand: "from-brand-400/60",
  teal: "from-teal-400/60",
  amber: "from-amber-400/60",
  rose: "from-rose-400/60",
};

export function KpiCard({
  label,
  value,
  detail,
  icon,
  tone = "brand",
  className,
}: {
  label: string;
  value: string;
  detail: string;
  icon: IconName;
  tone?: KpiTone;
  className?: string;
}) {
  return (
    <Card
      className={cn(
        "group relative overflow-hidden rounded-2xl border-line/80 p-5 shadow-card transition-shadow duration-200 hover:shadow-[0_20px_44px_-30px_rgba(7,31,54,0.3)]",
        className,
      )}
    >
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100",
          accentClasses[tone],
        )}
      />

      <div className="flex items-start justify-between gap-3">
        <p className="text-[12.5px] font-medium text-muted">{label}</p>
        <span
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset",
            toneClasses[tone],
          )}
        >
          <AppIcon name={icon} className="h-[18px] w-[18px]" />
        </span>
      </div>

      <p className="mt-4 text-[30px] font-semibold leading-none tracking-[-0.045em] text-ink">
        {value}
      </p>
      <p className="mt-2.5 text-[12px] leading-5 text-subtle">{detail}</p>
    </Card>
  );
}
