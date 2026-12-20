"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import type { IconName } from "@/components/app-icon";
import { AppIcon } from "@/components/app-icon";
import { formatNumber, formatPercent } from "@/lib/format";
import { cn } from "@/lib/cn";
import { DashboardPanel } from "./dashboard-panel";

const WIDTH = 720;
const HEIGHT = 250;
const PADDING = { top: 24, right: 14, bottom: 32, left: 46 };

export type TrendSeries = {
  key: string;
  label: string;
  color: string;
  values: number[];
};

export type TrendPoint = {
  date: string;
  label: string;
};

function niceMaximum(value: number, minimum = 4) {
  if (value <= 0) return minimum;
  const roughStep = Math.max(value, minimum) / 4;
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const residual = roughStep / magnitude;
  const step =
    (residual <= 1
      ? 1
      : residual <= 2
        ? 2
        : residual <= 2.5
          ? 2.5
          : residual <= 5
            ? 5
            : 10) * magnitude;

  return step * 4;
}

export function SeriesBarCard({
  title,
  description,
  action,
  points,
  series,
  formatValue = formatNumber,
  ariaLabel,
  emptyIcon = "reports",
  emptyTitle,
  emptyDescription,
  className,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  points: TrendPoint[];
  series: TrendSeries[];
  formatValue?: (value: number) => string;
  ariaLabel: string;
  emptyIcon?: IconName;
  emptyTitle: string;
  emptyDescription: string;
  className?: string;
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const highest = Math.max(
    0,
    ...series.flatMap((entry) => entry.values.map((value) => value || 0)),
  );
  const yMax = niceMaximum(highest);
  const chartWidth = WIDTH - PADDING.left - PADDING.right;
  const chartHeight = HEIGHT - PADDING.top - PADDING.bottom;
  const bottom = PADDING.top + chartHeight;
  const groupWidth = points.length > 0 ? chartWidth / points.length : 0;
  const gap = series.length > 1 ? 3 : 0;
  const barWidth = Math.min(
    series.length > 1 ? 14 : 24,
    Math.max(
      5,
      (groupWidth * 0.62 - gap * (series.length - 1)) / series.length,
    ),
  );
  const groupBarsWidth =
    barWidth * series.length + gap * (series.length - 1);

  const y = (value: number) =>
    PADDING.top + chartHeight - (value / yMax) * chartHeight;

  const labelIndexes = [0, 3, 6, 9, points.length - 1].filter(
    (value, index, list) =>
      value >= 0 && value < points.length && list.indexOf(value) === index,
  );

  const hasActivity = highest > 0;
  const active = activeIndex === null ? null : points[activeIndex];
  const tooltipWidth = 190;
  const tooltipHeight = 34 + series.length * 17;
  const activeCenter =
    activeIndex === null
      ? 0
      : PADDING.left + groupWidth * activeIndex + groupWidth / 2;
  const tooltipX =
    activeIndex === null
      ? 0
      : Math.min(
          Math.max(activeCenter - tooltipWidth / 2, 4),
          WIDTH - tooltipWidth - 4,
        );

  return (
    <DashboardPanel
      title={title}
      description={description}
      action={action}
      className={className}
      contentClassName="flex flex-col"
    >
      {hasActivity ? (
        <>
          <div className="flex flex-wrap items-center gap-4 px-5 pb-1 text-[11.5px] font-medium text-muted sm:px-6">
            {series.map((entry) => (
              <span key={entry.key} className="flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: entry.color }}
                />
                {entry.label}
              </span>
            ))}
          </div>
          <div className="relative px-2 pb-3 pt-2 sm:px-4">
            <svg
              viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
              className="h-auto w-full"
              role="img"
              aria-label={ariaLabel}
              onPointerLeave={() => setActiveIndex(null)}
            >
              {[0, 1, 2, 3, 4].map((tick) => {
                const gridY = PADDING.top + (chartHeight / 4) * tick;
                const value = (yMax / 4) * (4 - tick);
                return (
                  <g key={tick}>
                    <line
                      x1={PADDING.left}
                      x2={WIDTH - PADDING.right}
                      y1={gridY}
                      y2={gridY}
                      stroke="#e7edf2"
                      strokeWidth="1"
                    />
                    <text
                      x={PADDING.left - 9}
                      y={gridY}
                      textAnchor="end"
                      dominantBaseline="middle"
                      fill="#7b8794"
                      fontSize="10"
                    >
                      {formatValue(value)}
                    </text>
                  </g>
                );
              })}

              {points.map((point, index) => {
                const groupStart = PADDING.left + groupWidth * index;
                const center = groupStart + groupWidth / 2;
                const barsStart = center - groupBarsWidth / 2;

                return (
                  <g key={point.date}>
                    {activeIndex === index ? (
                      <rect
                        x={groupStart + 1}
                        y={PADDING.top}
                        width={Math.max(groupWidth - 2, 1)}
                        height={chartHeight}
                        rx="4"
                        fill="#f2f7fb"
                      />
                    ) : null}

                    {series.map((entry, seriesIndex) => {
                      const value = entry.values[index] ?? 0;
                      if (value <= 0) return null;
                      const barX = barsStart + seriesIndex * (barWidth + gap);
                      return (
                        <rect
                          key={entry.key}
                          className="chart-bar"
                          x={barX}
                          y={y(value)}
                          width={barWidth}
                          height={Math.max(0, bottom - y(value))}
                          rx={Math.min(3, barWidth / 2)}
                          fill={entry.color}
                          style={{
                            animationDelay: `${index * 24 + seriesIndex * 60}ms`,
                          }}
                        />
                      );
                    })}

                    <rect
                      x={groupStart}
                      y={PADDING.top}
                      width={groupWidth}
                      height={chartHeight}
                      fill="transparent"
                      onPointerEnter={() => setActiveIndex(index)}
                      onPointerMove={() => setActiveIndex(index)}
                    />
                  </g>
                );
              })}

              {labelIndexes.map((index) => (
                <text
                  key={points[index]?.date ?? index}
                  x={PADDING.left + groupWidth * index + groupWidth / 2}
                  y={HEIGHT - 9}
                  textAnchor="middle"
                  fill="#7b8794"
                  fontSize="10"
                >
                  {points[index]?.label}
                </text>
              ))}

              {activeIndex !== null && active ? (
                <g pointerEvents="none">
                  <line
                    x1={activeCenter}
                    x2={activeCenter}
                    y1={PADDING.top}
                    y2={bottom}
                    stroke="#9fb3c4"
                    strokeWidth="1"
                    strokeDasharray="3 4"
                  />
                  <rect
                    x={tooltipX}
                    y="6"
                    width={tooltipWidth}
                    height={tooltipHeight}
                    rx="8"
                    fill="#071f36"
                    opacity="0.96"
                  />
                  <text
                    x={tooltipX + 12}
                    y="24"
                    fill="#ffffff"
                    fontSize="10.5"
                    fontWeight="600"
                  >
                    {active.label}
                  </text>
                  {series.map((entry, seriesIndex) => (
                    <text
                      key={entry.key}
                      x={tooltipX + 12}
                      y={41 + seriesIndex * 17}
                      fill="#cfe0ee"
                      fontSize="10"
                    >
                      <tspan fill={entry.color}>● </tspan>
                      {entry.label} {formatValue(entry.values[activeIndex] ?? 0)}
                    </text>
                  ))}
                </g>
              ) : null}
            </svg>
          </div>
        </>
      ) : (
        <EmptyPanel
          icon={emptyIcon}
          title={emptyTitle}
          description={emptyDescription}
        />
      )}
    </DashboardPanel>
  );
}

export type DonutSlice = {
  key: string;
  label: string;
  value: number;
  color: string;
  meta?: string;
};

export function BreakdownDonutCard({
  title,
  description,
  action,
  slices,
  centerLabel,
  formatValue = formatNumber,
  emptyIcon = "reports",
  emptyTitle,
  emptyDescription,
  className,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  slices: DonutSlice[];
  centerLabel: string;
  formatValue?: (value: number) => string;
  emptyIcon?: IconName;
  emptyTitle: string;
  emptyDescription: string;
  className?: string;
}) {
  const visible = slices.filter((slice) => slice.value > 0);
  const total = visible.reduce((sum, slice) => sum + slice.value, 0);
  const radius = 62;
  const circumference = 2 * Math.PI * radius;

  const segments = visible.map((slice, index) => {
    const length = (slice.value / total) * circumference;
    const preceding = visible
      .slice(0, index)
      .reduce((sum, previous) => sum + previous.value, 0);

    return {
      ...slice,
      length,
      offset: (preceding / total) * circumference,
    };
  });

  return (
    <DashboardPanel
      title={title}
      description={description}
      action={action}
      className={className}
      contentClassName="px-5 pb-5 sm:px-6 sm:pb-6"
    >
      {total > 0 ? (
        <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
          <div className="relative h-[158px] w-[158px] shrink-0">
            <svg
              viewBox="0 0 160 160"
              className="h-full w-full"
              role="img"
              aria-label={`${title}: ${visible
                .map(
                  (slice) =>
                    `${slice.label} ${formatValue(slice.value)} (${formatPercent(slice.value, total)})`,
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
                  const visibleLength = Math.max(segment.length - 3, 0);
                  return (
                    <circle
                      key={segment.key}
                      cx="80"
                      cy="80"
                      r={radius}
                      fill="none"
                      stroke={segment.color}
                      strokeWidth="18"
                      strokeDasharray={`${visibleLength} ${circumference - visibleLength}`}
                      strokeDashoffset={-segment.offset}
                    >
                      <title>
                        {segment.label}: {formatValue(segment.value)}
                      </title>
                    </circle>
                  );
                })}
              </g>
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
              <span className="text-[22px] font-semibold leading-none tracking-[-0.04em] text-ink">
                {formatValue(total)}
              </span>
              <span className="mt-1 text-[10px] font-medium uppercase tracking-[0.1em] text-subtle">
                {centerLabel}
              </span>
            </div>
          </div>

          <ul className="w-full space-y-2.5">
            {visible.map((slice) => (
              <li
                key={slice.key}
                className="flex items-center justify-between gap-3"
              >
                <span className="flex min-w-0 items-center gap-2 text-[12.5px] text-muted">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: slice.color }}
                  />
                  <span className="truncate">{slice.label}</span>
                </span>
                <span className="shrink-0 text-[12px] tabular-nums text-subtle">
                  <span className="font-semibold text-ink">
                    {formatValue(slice.value)}
                  </span>{" "}
                  ·{" "}
                  {slice.meta ?? formatPercent(slice.value, total)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <EmptyPanel
          icon={emptyIcon}
          title={emptyTitle}
          description={emptyDescription}
        />
      )}
    </DashboardPanel>
  );
}

export type BarItem = {
  key: string;
  label: string;
  value: number;
};

const BAR_COLORS = [
  "#17669f",
  "#0f766e",
  "#d97706",
  "#b42318",
  "#2b7fba",
  "#7b8794",
];

export function HorizontalBarsCard({
  title,
  description,
  action,
  items,
  formatValue = formatNumber,
  emptyIcon = "reports",
  emptyTitle,
  emptyDescription,
  className,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  items: BarItem[];
  formatValue?: (value: number) => string;
  emptyIcon?: IconName;
  emptyTitle: string;
  emptyDescription: string;
  className?: string;
}) {
  const visible = items.filter((item) => item.value > 0);
  const total = visible.reduce((sum, item) => sum + item.value, 0);
  const max = Math.max(1, ...visible.map((item) => item.value));

  return (
    <DashboardPanel
      title={title}
      description={description}
      action={action}
      className={className}
      contentClassName="flex flex-col justify-center px-5 pb-5 sm:px-6 sm:pb-6"
    >
      {visible.length > 0 ? (
        <ul className="space-y-4">
          {visible.map((item, index) => (
            <li key={item.key}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2 text-[12.5px] font-medium text-ink">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{
                      backgroundColor: BAR_COLORS[index % BAR_COLORS.length],
                    }}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                <span className="shrink-0 text-[12px] tabular-nums text-subtle">
                  <span className="font-semibold text-ink">
                    {formatValue(item.value)}
                  </span>{" "}
                  · {formatPercent(item.value, total)}
                </span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-muted">
                <div
                  className="h-full rounded-full transition-[width] duration-500"
                  style={{
                    width: `${Math.max((item.value / max) * 100, 2)}%`,
                    backgroundColor: BAR_COLORS[index % BAR_COLORS.length],
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyPanel
          icon={emptyIcon}
          title={emptyTitle}
          description={emptyDescription}
        />
      )}
    </DashboardPanel>
  );
}

export function QuickLinksCard({
  title,
  description,
  links,
  className,
}: {
  title: string;
  description: string;
  links: {
    href: string;
    label: string;
    detail: string;
    icon: IconName;
    color: string;
  }[];
  className?: string;
}) {
  return (
    <DashboardPanel
      title={title}
      description={description}
      className={className}
      contentClassName="border-t border-line"
    >
      <ul className="divide-y divide-line">
        {links.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className="group flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-brand-50/40 sm:px-6"
            >
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                style={{
                  backgroundColor: `${link.color}16`,
                  color: link.color,
                }}
              >
                <AppIcon name={link.icon} className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold text-ink">
                  {link.label}
                </span>
                <span className="mt-0.5 block truncate text-[11.5px] text-muted">
                  {link.detail}
                </span>
              </span>
              <AppIcon
                name="chevronRight"
                className="h-4 w-4 shrink-0 text-subtle transition-transform group-hover:translate-x-0.5"
              />
            </Link>
          </li>
        ))}
      </ul>
    </DashboardPanel>
  );
}

function EmptyPanel({
  icon,
  title,
  description,
}: {
  icon: IconName;
  title: string;
  description: string;
}) {
  return (
    <div
      className={cn(
        "flex min-h-[220px] flex-1 flex-col items-center justify-center px-6 text-center",
      )}
    >
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-brand-700">
        <AppIcon name={icon} className="h-[18px] w-[18px]" />
      </span>
      <p className="mt-3 text-[13px] font-semibold text-ink">{title}</p>
      <p className="mt-1 max-w-[250px] text-[12px] leading-5 text-muted">
        {description}
      </p>
    </div>
  );
}
