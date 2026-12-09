import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Card } from "@/components/ui/card";

export function DashboardPanel({
  title,
  description,
  action,
  children,
  className,
  contentClassName,
  headingId,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  headingId?: string;
}) {
  return (
    <Card
      className={cn(
        "flex h-full flex-col overflow-hidden rounded-2xl border-line/80 shadow-card",
        className,
      )}
    >
      <div className="flex flex-col gap-3 px-5 pb-4 pt-5 sm:flex-row sm:items-start sm:justify-between sm:px-6 sm:pt-6">
        <div className="min-w-0">
          <h2
            id={headingId}
            className="text-[16px] font-semibold tracking-[-0.02em] text-ink"
          >
            {title}
          </h2>
          {description ? (
            <p className="mt-1 text-[12.5px] leading-5 text-muted">
              {description}
            </p>
          ) : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>

      <div className={cn("flex-1", contentClassName)}>{children}</div>
    </Card>
  );
}
