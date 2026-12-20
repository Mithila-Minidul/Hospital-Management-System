"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AppIcon } from "@/components/app-icon";
import {
  PERIOD_PRESETS,
  REPORT_TABS,
  detectPreset,
  downloadReportCsv,
  formatReportValue,
  presetRange,
  reportTabs,
  type PeriodPreset,
} from "@/components/reports/reports-utils";
import { hasAnyPermission } from "@/lib/permissions";
import { PrintDocumentHeader } from "@/components/print/print-document-header";
import { SectionPage } from "@/components/section-page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppSession } from "@/lib/app-session";
import {
  ApiError,
  reportRequest,
  reportsOverviewRequest,
  type ReportKind,
  type ReportPayload,
  type ReportsOverview,
} from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDate, formatTime } from "@/lib/format";

type Status = "loading" | "ready" | "error";

// Inline SVG fills print reliably even when the browser's "background
// graphics" option is off, unlike CSS background-color bars.
const SERIES_COLORS = ["#0f5283", "#059669", "#d97706", "#7c3aed"];

function usePeriodParams(basePath: string) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const paramsString = searchParams.toString();
  const paramsRef = useRef(paramsString);

  useEffect(() => {
    paramsRef.current = paramsString;
  });

  const query = useMemo(() => {
    const params = new URLSearchParams(paramsString);
    return {
      from: params.get("from") || undefined,
      to: params.get("to") || undefined,
    };
  }, [paramsString]);

  const pushRange = useCallback(
    (from: string, to: string) => {
      const params = new URLSearchParams(paramsRef.current);
      params.set("from", from);
      params.set("to", to);
      router.push(`${basePath}?${params.toString()}`, { scroll: false });
    },
    [basePath, router],
  );

  const preset = detectPreset(query.from, query.to);

  const applyPreset = useCallback(
    (next: PeriodPreset) => {
      if (next === "custom") {
        const current = query.from && query.to
          ? { from: query.from, to: query.to }
          : presetRange("30d");
        pushRange(current.from, current.to);
        return;
      }
      const range = presetRange(next);
      pushRange(range.from, range.to);
    },
    [pushRange, query.from, query.to],
  );

  return { query, preset, applyPreset, pushRange };
}

function PeriodControls({
  preset,
  from,
  to,
  onPreset,
  onCustom,
}: {
  preset: PeriodPreset;
  from: string;
  to: string;
  onPreset: (preset: PeriodPreset) => void;
  onCustom: (from: string, to: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative">
        <select
          aria-label="Period"
          value={preset}
          onChange={(event) => onPreset(event.target.value as PeriodPreset)}
          className="h-9 appearance-none rounded-md border border-line-strong bg-surface pl-3 pr-9 text-[13px] font-medium text-ink focus:outline-none focus:ring-2 focus:ring-brand-500"
        >
          {PERIOD_PRESETS.map((option) => (
            <option key={option.key} value={option.key}>
              {option.label}
            </option>
          ))}
        </select>
        <AppIcon
          name="chevronDown"
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
        />
      </div>
      <input
        type="date"
        aria-label="From date"
        value={from}
        max={to || undefined}
        onChange={(event) => {
          if (event.target.value) onCustom(event.target.value, to);
        }}
        className="h-9 rounded-md border border-line-strong bg-surface px-3 text-[13px] text-ink focus:outline-none focus:ring-2 focus:ring-brand-500"
      />
      <span className="text-[13px] text-muted">to</span>
      <input
        type="date"
        aria-label="To date"
        value={to}
        min={from || undefined}
        onChange={(event) => {
          if (event.target.value) onCustom(from, event.target.value);
        }}
        className="h-9 rounded-md border border-line-strong bg-surface px-3 text-[13px] text-ink focus:outline-none focus:ring-2 focus:ring-brand-500"
      />
    </div>
  );
}

function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <Card>
      <CardContent>
        <EmptyState
          icon={<AppIcon name="alert" className="h-5 w-5" />}
          title="Report unavailable"
          description={message}
          action={
            <Button variant="secondary" size="sm" onClick={onRetry}>
              <AppIcon name="refresh" className="h-4 w-4" />
              Try again
            </Button>
          }
        />
      </CardContent>
    </Card>
  );
}

function LoadingState() {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 xl:grid-cols-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-[92px]" />
        ))}
      </div>
      <Skeleton className="h-64" />
      <Skeleton className="h-48" />
    </div>
  );
}

function SeriesChart({ report }: { report: ReportPayload }) {
  const series = report.series;
  if (!series || series.points.length === 0) return null;

  const max = Math.max(
    1,
    ...series.points.flatMap((point) =>
      series.metrics.map((metric) => point.values[metric.key] ?? 0),
    ),
  );
  const labelEvery = Math.max(1, Math.ceil(series.points.length / 12));

  const width = 1000;
  const height = 160;
  const topPadding = 8;
  const baseline = height - 1;
  const groupWidth = width / series.points.length;
  const barWidth = Math.max(
    1,
    Math.min(12, (groupWidth * 0.62) / series.metrics.length),
  );
  const barsWidth = barWidth * series.metrics.length;

  return (
    <Card className="report-card">
      <CardHeader>
        <CardTitle>{series.title}</CardTitle>
        <CardDescription>
          {formatDate(`${report.period.from}T00:00:00`)} –{" "}
          {formatDate(`${report.period.to}T00:00:00`)} · {report.period.days} days
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="report-chart mb-4 flex flex-wrap gap-4">
          {series.metrics.map((metric, i) => (
            <span key={metric.key} className="flex items-center gap-1.5 text-[12px] text-muted">
              <span
                className="h-2.5 w-2.5 rounded-sm"
                style={{
                  backgroundColor: SERIES_COLORS[i % SERIES_COLORS.length],
                }}
              />
              {metric.label}
            </span>
          ))}
        </div>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={series.title}
          className="report-chart h-44 w-full"
        >
          <line
            x1={0}
            y1={baseline}
            x2={width}
            y2={baseline}
            stroke="#c2cfda"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
          {series.points.map((point, pointIndex) => {
            const groupStart =
              pointIndex * groupWidth + (groupWidth - barsWidth) / 2;

            return series.metrics.map((metric, metricIndex) => {
              const value = point.values[metric.key] ?? 0;
              const barHeight =
                value > 0
                  ? Math.max(2, (value / max) * (baseline - topPadding))
                  : 0;

              if (barHeight <= 0) return null;

              return (
                <rect
                  key={`${point.date}-${metric.key}`}
                  x={groupStart + metricIndex * barWidth + 0.5}
                  y={baseline - barHeight}
                  width={Math.max(1, barWidth - 1)}
                  height={barHeight}
                  rx={1.5}
                  fill={SERIES_COLORS[metricIndex % SERIES_COLORS.length]}
                >
                  <title>
                    {`${point.label}: ${metric.label} ${formatReportValue(value, metric.format)}`}
                  </title>
                </rect>
              );
            });
          })}
        </svg>
        <div className="mt-2 flex gap-[3px]">
          {series.points.map((point, index) => (
            <div key={point.date} className="min-w-0 flex-1 text-center text-[10px] text-subtle">
              {index % labelEvery === 0 ? point.label : ""}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function ReportKindView({ kind }: { kind: ReportKind }) {
  const user = useAppSession();
  const tab = REPORT_TABS.find((t) => t.kind === kind);
  const canViewReport = tab
    ? hasAnyPermission(user.permissions ?? [], tab.permissions)
    : false;

  const basePath = `/reports/${kind}`;
  const { query, preset, applyPreset, pushRange } = usePeriodParams(basePath);
  const [report, setReport] = useState<ReportPayload | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState(
    "This report could not be loaded. Please try again.",
  );
  const requestId = useRef(0);

  const fromValue = query.from ?? presetRange("30d").from;
  const toValue = query.to ?? presetRange("30d").to;
  const requestedKey = `${fromValue}|${toValue}`;
  const isStale = loadedKey !== requestedKey;

  const load = useCallback(() => {
    if (!canViewReport) return;
    const id = ++requestId.current;
    const key = `${query.from ?? presetRange("30d").from}|${query.to ?? presetRange("30d").to}`;
    return reportRequest(kind, query).then(
      (data) => {
        if (id !== requestId.current) return;
        setReport(data);
        setLoadedKey(key);
        setStatus("ready");
      },
      (error: unknown) => {
        if (id !== requestId.current) return;
        setErrorMessage(
          error instanceof ApiError
            ? error.message
            : "This report could not be loaded. Please try again.",
        );
        setLoadedKey(key);
        setStatus("error");
      },
    );
  }, [canViewReport, kind, query]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!canViewReport) {
    return (
      <SectionPage title="Reports" description="Access restricted">
        <Card className="p-5 sm:p-6">
          <EmptyState
            icon={<AppIcon name="lock" className="h-5 w-5" />}
            title="This report is not part of your role"
            description="Hospital administration manages report access."
          />
        </Card>
      </SectionPage>
    );
  }

  const actions = (
    <>
      {kind === "staff" ? (
        <Badge tone="neutral">Current snapshot</Badge>
      ) : (
        <PeriodControls
          preset={preset}
          from={fromValue}
          to={toValue}
          onPreset={applyPreset}
          onCustom={pushRange}
        />
      )}
      {status === "ready" && report ? (
        <>
          <Button
            variant="secondary"
            className="h-9 px-3.5"
            onClick={() => downloadReportCsv(report)}
          >
            <AppIcon name="download" className="h-4 w-4" />
            Export CSV
          </Button>
          <Button
            variant="secondary"
            className="h-9 px-3.5"
            onClick={() => window.print()}
          >
            <AppIcon name="file" className="h-4 w-4" />
            Print
          </Button>
        </>
      ) : null}
    </>
  );

  return (
    <SectionPage
      title="Reports"
      description="Operational, clinical and financial reporting for MediCore Hospital."
      actions={actions}
      tabs={reportTabs(user.permissions ?? [])}
      printHeader={
        status === "ready" && report && !isStale ? (
          <PrintDocumentHeader
            documentLabel="Official report"
            title={report.title}
            description={report.description}
            meta={[
              report.kind === "staff"
                ? "Current snapshot"
                : `Reporting period: ${formatDate(`${report.period.from}T00:00:00`)} – ${formatDate(`${report.period.to}T00:00:00`)} (${report.period.days} days)`,
              `Generated: ${formatDate(report.generatedAt)}, ${formatTime(report.generatedAt)}`,
            ]}
          />
        ) : undefined
      }
    >
      {status === "loading" || isStale ? (
        <LoadingState />
      ) : status === "error" || !report ? (
        <ErrorState
          message={errorMessage}
          onRetry={() => {
            setStatus("loading");
            void load();
          }}
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <Badge tone="brand">{report.title}</Badge>
            <span className="text-[12.5px] text-muted">
              {report.description} Generated {formatDate(report.generatedAt)}.
            </span>
          </div>

          <div
            className="report-summary-grid grid grid-cols-2 gap-3 print:grid-cols-3 print:gap-2 lg:grid-cols-3 xl:grid-cols-6"
            data-count={report.summary.length}
          >
            {report.summary.map((item) => (
              <Card key={item.key} className="report-card report-summary-card">
                <CardContent className="py-4">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                    {item.label}
                  </p>
                  <p className="mt-1.5 text-[22px] font-semibold leading-none tracking-[-0.02em] text-ink">
                    {formatReportValue(item.value, item.format)}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>

          <SeriesChart report={report} />

          <div
            className="report-breakdowns grid gap-4 xl:grid-cols-2"
            data-layout={
              report.breakdowns.every((breakdown) => breakdown.columns.length <= 3)
                ? "compact"
                : "stacked"
            }
          >
            {report.breakdowns.map((breakdown) => (
              <Card key={breakdown.title} className="report-card">
                <CardHeader>
                  <CardTitle>{breakdown.title}</CardTitle>
                  {breakdown.subtitle ? (
                    <CardDescription>{breakdown.subtitle}</CardDescription>
                  ) : null}
                </CardHeader>
                <CardContent className="px-0 py-0">
                  {breakdown.rows.length === 0 ? (
                    <p className="px-5 py-6 text-[13px] text-muted">
                      No data for this period.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-[13px]">
                        <thead>
                          <tr className="border-b border-line text-[11px] uppercase tracking-wide text-muted">
                            {breakdown.columns.map((column) => (
                              <th
                                key={column.key}
                                className={cn(
                                  "px-5 py-2.5 font-medium",
                                  column.align === "right" && "text-right",
                                )}
                              >
                                {column.label}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {breakdown.rows.map((row, rowIndex) => (
                            <tr
                              key={rowIndex}
                              className="border-b border-line last:border-0"
                            >
                              {breakdown.columns.map((column) => {
                                const raw = row[column.key] ?? "";
                                const text =
                                  column.format === "text"
                                    ? String(raw)
                                    : typeof raw === "number"
                                      ? formatReportValue(raw, column.format)
                                      : String(raw);
                                return (
                                  <td
                                    key={column.key}
                                    className={cn(
                                      "px-5 py-2.5 text-ink",
                                      column.align === "right" && "text-right tabular-nums",
                                    )}
                                  >
                                    {text}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </SectionPage>
  );
}

export function ReportsOverviewView() {
  const user = useAppSession();
  const { query, preset, applyPreset, pushRange } = usePeriodParams("/reports");
  const [overview, setOverview] = useState<ReportsOverview | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState(
    "Reports could not be loaded. Please try again.",
  );
  const requestId = useRef(0);

  const fromValue = query.from ?? presetRange("30d").from;
  const toValue = query.to ?? presetRange("30d").to;
  const requestedKey = `${fromValue}|${toValue}`;
  const isStale = loadedKey !== requestedKey;
  const rangeParams = new URLSearchParams();
  if (query.from) rangeParams.set("from", query.from);
  if (query.to) rangeParams.set("to", query.to);
  const rangeSuffix = rangeParams.toString() ? `?${rangeParams.toString()}` : "";

  const load = useCallback(() => {
    const id = ++requestId.current;
    const key = `${query.from ?? presetRange("30d").from}|${query.to ?? presetRange("30d").to}`;
    return reportsOverviewRequest(query).then(
      (data) => {
        if (id !== requestId.current) return;
        setOverview(data);
        setLoadedKey(key);
        setStatus("ready");
      },
      (error: unknown) => {
        if (id !== requestId.current) return;
        setErrorMessage(
          error instanceof ApiError
            ? error.message
            : "Reports could not be loaded. Please try again.",
        );
        setLoadedKey(key);
        setStatus("error");
      },
    );
  }, [query]);

  useEffect(() => {
    void load();
  }, [load]);

  const actions = (
    <PeriodControls
      preset={preset}
      from={fromValue}
      to={toValue}
      onPreset={applyPreset}
      onCustom={pushRange}
    />
  );

  return (
    <SectionPage
      title="Reports"
      description="Operational, clinical and financial reporting for MediCore Hospital. Pick a report to drill in."
      actions={actions}
      tabs={reportTabs(user.permissions ?? [])}
      printHeader={
        overview ? (
          <PrintDocumentHeader
            documentLabel="Reports overview"
            title="Reports overview"
            description="Operational, clinical and financial reporting for MediCore Hospital."
            meta={[
              `Reporting period: ${formatDate(`${overview.period.from}T00:00:00`)} – ${formatDate(`${overview.period.to}T00:00:00`)} (${overview.period.days} days)`,
              `Generated: ${formatDate(overview.generatedAt)}, ${formatTime(overview.generatedAt)}`,
            ]}
          />
        ) : undefined
      }
    >
      {status === "loading" || isStale ? (
        <LoadingState />
      ) : status === "error" || !overview ? (
        <ErrorState
          message={errorMessage}
          onRetry={() => {
            setStatus("loading");
            void load();
          }}
        />
      ) : overview.sections.length === 0 ? (
        <Card>
          <CardContent>
            <EmptyState
              icon={<AppIcon name="reports" className="h-5 w-5" />}
              title="No reports available"
              description="Your role does not include any report permissions. Ask an administrator if you need access."
            />
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {overview.sections.map((section) => (
            <Link
              key={section.kind}
              href={`${section.href}${section.kind === "staff" ? "" : rangeSuffix}`}
              className="group block"
            >
              <Card className="report-card h-full transition-colors group-hover:border-line-strong">
                <CardHeader>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <CardTitle>{section.title}</CardTitle>
                      <CardDescription>{section.description}</CardDescription>
                    </div>
                    <AppIcon
                      name="arrowRight"
                      className="mt-0.5 h-4 w-4 shrink-0 text-subtle transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-brand-700"
                    />
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-3 gap-3">
                    {section.headline.map((item) => (
                      <div key={item.key} className="min-w-0">
                        <p className="truncate text-[10.5px] font-medium uppercase tracking-wide text-muted">
                          {item.label}
                        </p>
                        <p className="mt-1 truncate text-[17px] font-semibold leading-none text-ink">
                          {formatReportValue(item.value, item.format)}
                        </p>
                      </div>
                    ))}
                  </div>
                  <p className="mt-4 text-[11px] text-subtle">
                    {section.kind === "staff"
                      ? "Current snapshot"
                      : `${formatDate(`${overview.period.from}T00:00:00`)} – ${formatDate(`${overview.period.to}T00:00:00`)}`}
                  </p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </SectionPage>
  );
}
