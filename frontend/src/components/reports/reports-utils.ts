import type { SectionTab } from "@/components/section-page";
import {
  type ReportPayload,
  type ReportValueFormat,
  type ReportKind,
} from "@/lib/api";
import { formatCurrency, formatNumber } from "@/lib/format";
import { hasAnyPermission } from "@/lib/permissions";

export const REPORT_TABS: {
  kind: ReportKind | "overview";
  label: string;
  href: string;
  icon: SectionTab["icon"];
  permissions: string[];
}[] = [
  {
    kind: "overview",
    label: "Overview",
    href: "/reports",
    icon: "reports",
    permissions: [
      "reports:all",
      "reports:clinical",
      "reports:lab",
      "reports:pharmacy",
      "reports:revenue",
    ],
  },
  {
    kind: "patients",
    label: "Patients",
    href: "/reports/patients",
    icon: "patients",
    permissions: ["reports:all", "reports:clinical"],
  },
  {
    kind: "appointments",
    label: "Appointments",
    href: "/reports/appointments",
    icon: "appointments",
    permissions: ["reports:all", "reports:clinical"],
  },
  {
    kind: "revenue",
    label: "Revenue",
    href: "/reports/revenue",
    icon: "billing",
    permissions: ["reports:all", "reports:revenue"],
  },
  {
    kind: "laboratory",
    label: "Laboratory",
    href: "/reports/laboratory",
    icon: "lab",
    permissions: ["reports:all", "reports:lab"],
  },
  {
    kind: "pharmacy",
    label: "Pharmacy",
    href: "/reports/pharmacy",
    icon: "pharmacy",
    permissions: ["reports:all", "reports:pharmacy"],
  },
  {
    kind: "staff",
    label: "Staff",
    href: "/reports/staff",
    icon: "staff",
    permissions: ["reports:all"],
  },
];

export function reportTabs(permissions: string[]): SectionTab[] {
  return REPORT_TABS.filter((tab) =>
    hasAnyPermission(permissions, tab.permissions),
  ).map((tab) => ({ href: tab.href, label: tab.label, icon: tab.icon }));
}

export type PeriodPreset = "7d" | "30d" | "90d" | "month" | "custom";

export const PERIOD_PRESETS: { key: PeriodPreset; label: string }[] = [
  { key: "7d", label: "Last 7 days" },
  { key: "30d", label: "Last 30 days" },
  { key: "90d", label: "Last 90 days" },
  { key: "month", label: "This month" },
  { key: "custom", label: "Custom range" },
];

export function dateValue(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function presetRange(preset: Exclude<PeriodPreset, "custom">): {
  from: string;
  to: string;
} {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const to = dateValue(today);
  if (preset === "month") {
    return { from: dateValue(new Date(today.getFullYear(), today.getMonth(), 1)), to };
  }
  const days = preset === "7d" ? 7 : preset === "90d" ? 90 : 30;
  const fromDate = new Date(today);
  fromDate.setDate(fromDate.getDate() - (days - 1));
  return { from: dateValue(fromDate), to };
}

export function detectPreset(from?: string, to?: string): PeriodPreset {
  if (!from && !to) return "30d";
  for (const preset of ["7d", "30d", "90d", "month"] as const) {
    const range = presetRange(preset);
    if (range.from === from && range.to === to) return preset;
  }
  return "custom";
}

export function formatReportValue(value: number, format: ReportValueFormat) {
  switch (format) {
    case "currency":
      return formatCurrency(value);
    case "percent":
      return `${value}%`;
    case "hours":
      return `${value} hrs`;
    default:
      return formatNumber(value);
  }
}

function csvCell(value: string | number | null | undefined): string {
  const text = String(value ?? "");
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

// Excel turns ISO dates into real dates and shows #### when its default
// column is too narrow. The weekday suffix keeps the value as text while
// staying readable and sortable by the leading ISO date.
function csvDate(dateKey: string): string {
  const date = new Date(`${dateKey}T00:00:00`);
  const weekday = new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
  }).format(date);
  return `${dateKey} (${weekday})`;
}

function csvRow(values: (string | number | null | undefined)[]): string {
  return values.map(csvCell).join(",");
}

export function reportToCsv(report: ReportPayload): string {
  const lines: string[] = [];
  lines.push(csvRow([report.title]));
  lines.push(
    csvRow([
      "Period",
      `${report.period.from} to ${report.period.to}`,
      `${report.period.days} days`,
    ]),
  );
  lines.push(
    csvRow([
      "Generated",
      new Intl.DateTimeFormat("en-GB", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(report.generatedAt)),
    ]),
  );
  lines.push("");
  lines.push("Summary");
  lines.push(csvRow(["Metric", "Value"]));
  for (const item of report.summary) {
    lines.push(
      csvRow([item.label, formatReportValue(item.value, item.format)]),
    );
  }

  if (report.series) {
    lines.push("");
    lines.push(report.series.title);
    lines.push(
      csvRow(["Date", ...report.series.metrics.map((m) => m.label)]),
    );
    for (const point of report.series.points) {
      lines.push(
        csvRow([
          csvDate(point.date),
          ...report.series.metrics.map((metric) =>
            formatReportValue(
              point.values[metric.key] ?? 0,
              metric.format,
            ),
          ),
        ]),
      );
    }
  }

  for (const breakdown of report.breakdowns) {
    lines.push("");
    lines.push(breakdown.title);
    lines.push(csvRow(breakdown.columns.map((column) => column.label)));
    for (const row of breakdown.rows) {
      lines.push(
        csvRow(
          breakdown.columns.map((column) => {
            const raw = row[column.key] ?? "";
            if (column.format === "text") return String(raw);
            return formatReportValue(Number(raw), column.format);
          }),
        ),
      );
    }
  }

  // BOM + CRLF makes Excel open the file as UTF-8 without garbled characters.
  return `\uFEFF${lines.join("\r\n")}`;
}

export function downloadReportCsv(report: ReportPayload) {
  const blob = new Blob([reportToCsv(report)], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `report-${report.kind}-${report.period.from}-to-${report.period.to}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
