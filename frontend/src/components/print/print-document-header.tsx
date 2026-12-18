import type { ReactNode } from "react";
import { LogoMark } from "@/components/brand/logo";

type PrintDocumentHeaderProps = {
  /** Highlighted document or report name, e.g. "Patient report". */
  title: string;
  /** Small label above the title. */
  documentLabel?: string;
  description?: string;
  /** Short facts shown below the title, e.g. reporting period and generation time. */
  meta?: string[];
  /** Optional status badge rendered on the right of the title row. */
  badge?: ReactNode;
};

/**
 * Branded letterhead used only in print/PDF output. The on-screen page header
 * is hidden when this is supplied to SectionPage.
 */
export function PrintDocumentHeader({
  title,
  documentLabel = "Official report",
  description,
  meta = [],
  badge,
}: PrintDocumentHeaderProps) {
  return (
    <header className="print-document-header mb-5 border-b-2 border-brand-800 pb-4">
      <div className="flex items-start justify-between gap-6">
        <div className="flex items-center gap-3">
          <LogoMark className="print-exact h-11 w-11 rounded-[10px]" iconClassName="h-5 w-5" />
          <div>
            <p className="text-[19px] font-bold leading-none tracking-[-0.025em] text-ink">
              MediCore Hospital
            </p>
            <p className="mt-1.5 text-[8px] font-semibold uppercase leading-none tracking-[0.18em] text-muted">
              Hospital Management System
            </p>
          </div>
        </div>

        <div className="text-right">
          <p className="text-[9px] font-semibold uppercase leading-none tracking-[0.16em] text-brand-700">
            {documentLabel}
          </p>
          <p className="mt-1.5 text-[8.5px] leading-none text-subtle">
            Confidential · Internal use
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-end justify-between gap-4 border-l-[3px] border-brand-700 pl-3.5">
        <div className="min-w-0">
          <h1 className="text-[25px] font-semibold leading-tight tracking-[-0.03em] text-brand-900">
            {title}
          </h1>
          {description ? (
            <p className="mt-1 max-w-[155mm] text-[11px] leading-4 text-muted">
              {description}
            </p>
          ) : null}
          {meta.length > 0 ? (
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] leading-4 text-muted">
              {meta.map((item, index) => (
                <span key={`${item}-${index}`} className="inline-flex items-center gap-3">
                  {index > 0 ? (
                    <span
                      aria-hidden="true"
                      className="print-exact h-1 w-1 rounded-full bg-line-strong"
                    />
                  ) : null}
                  {item}
                </span>
              ))}
            </div>
          ) : null}
        </div>

        {badge ? <div className="print-exact shrink-0 pb-0.5">{badge}</div> : null}
      </div>
    </header>
  );
}
