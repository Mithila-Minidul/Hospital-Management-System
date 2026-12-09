"use client";

import { useState } from "react";
import Link from "next/link";
import type { DashboardData } from "@/lib/api";
import { AppIcon } from "@/components/app-icon";
import { formatCompactCurrency, formatCurrency } from "@/lib/format";
import { DashboardPanel } from "./dashboard-panel";

const WIDTH = 620;
const HEIGHT = 205;
const PADDING = { top: 18, right: 8, bottom: 30, left: 58 };

type Revenue = NonNullable<DashboardData["revenue"]>;
type Point = Revenue["trend"][number];

function niceMaximum(value: number) {
  if (value <= 0) return 4_000;
  const roughStep = value / 4;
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

export function RevenueCard({
  revenue,
  className,
}: {
  revenue: Revenue;
  className?: string;
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const highest = Math.max(
    0,
    ...revenue.trend.map((point) => Math.max(point.collected, point.billed)),
  );
  const yMax = niceMaximum(highest);
  const chartWidth = WIDTH - PADDING.left - PADDING.right;
  const chartHeight = HEIGHT - PADDING.top - PADDING.bottom;
  const bottom = PADDING.top + chartHeight;
  const groupWidth =
    revenue.trend.length > 0 ? chartWidth / revenue.trend.length : 0;
  const barWidth = Math.min(10, Math.max(4, groupWidth * 0.3));

  const y = (value: number) =>
    PADDING.top + chartHeight - (value / yMax) * chartHeight;

  const labelIndexes = [0, 3, 6, 9, revenue.trend.length - 1].filter(
    (value, index, list) =>
      value >= 0 &&
      value < revenue.trend.length &&
      list.indexOf(value) === index,
  );

  const totalCollected = revenue.trend.reduce(
    (sum, point) => sum + point.collected,
    0,
  );
  const totalBilled = revenue.trend.reduce(
    (sum, point) => sum + point.billed,
    0,
  );
  const hasActivity = totalCollected + totalBilled > 0;

  const active: Point | null =
    activeIndex === null ? null : (revenue.trend[activeIndex] ?? null);
  const tooltipWidth = 164;
  const activeX =
    activeIndex === null
      ? 0
      : PADDING.left + groupWidth * activeIndex + groupWidth / 2;
  const tooltipX = Math.min(
    Math.max(activeX - tooltipWidth / 2, 4),
    WIDTH - tooltipWidth - 4,
  );

  return (
    <DashboardPanel
      title="Revenue"
      description="Payments collected and invoices raised, last 14 days"
      className={className}
      action={
        <Link
          href="/billing"
          className="inline-flex items-center gap-1 text-[12px] font-medium text-brand-700 transition-colors hover:text-brand-800"
        >
          Open billing
          <AppIcon name="arrowRight" className="h-3.5 w-3.5" />
        </Link>
      }
      contentClassName="flex flex-col"
    >
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 border-b border-line px-5 pb-4 sm:px-6">
        <div>
          <p className="text-[11.5px] font-medium text-subtle">
            Collected this month
          </p>
          <p className="mt-1 text-[27px] font-semibold leading-none tracking-[-0.04em] text-ink">
            {formatCompactCurrency(revenue.month)}
          </p>
        </div>
        <div className="flex items-end gap-6">
          <div>
            <p className="text-[11px] text-subtle">Today</p>
            <p className="mt-1 text-[13.5px] font-semibold tabular-nums text-ink">
              {formatCurrency(revenue.today)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-subtle">Outstanding</p>
            <p className="mt-1 text-[13.5px] font-semibold tabular-nums text-ink">
              {formatCompactCurrency(revenue.outstanding)}
            </p>
          </div>
        </div>
      </div>

      {hasActivity ? (
        <div className="relative px-2 pb-3 pt-4 sm:px-4">
          <svg
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            className="h-auto w-full"
            role="img"
            aria-label={`Revenue for the last 14 days: ${formatCurrency(totalCollected)} collected across ${formatCurrency(totalBilled)} billed.`}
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
                    {formatCompactCurrency(value)}
                  </text>
                </g>
              );
            })}

            {revenue.trend.map((point, index) => {
              const center = PADDING.left + groupWidth * index + groupWidth / 2;
              const billedHeight = Math.max(0, bottom - y(point.billed));
              const collectedHeight = Math.max(0, bottom - y(point.collected));

              return (
                <g key={point.date}>
                  {point.billed > 0 ? (
                    <rect
                      className="chart-bar"
                      x={center - barWidth - 1.5}
                      y={y(point.billed)}
                      width={barWidth}
                      height={billedHeight}
                      rx="3"
                      fill="#dcebf6"
                      style={{ animationDelay: `${index * 24}ms` }}
                    />
                  ) : null}
                  {point.collected > 0 ? (
                    <rect
                      className="chart-bar"
                      x={center + 1.5}
                      y={y(point.collected)}
                      width={barWidth}
                      height={collectedHeight}
                      rx="3"
                      fill="#17669f"
                      style={{ animationDelay: `${index * 24 + 80}ms` }}
                    />
                  ) : null}
                  <rect
                    x={center - groupWidth / 2}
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
                key={revenue.trend[index]?.date ?? index}
                x={PADDING.left + groupWidth * index + groupWidth / 2}
                y={HEIGHT - 9}
                textAnchor="middle"
                fill="#7b8794"
                fontSize="10"
              >
                {revenue.trend[index]?.label}
              </text>
            ))}

            {activeIndex !== null && active ? (
              <g pointerEvents="none">
                <line
                  x1={activeX}
                  x2={activeX}
                  y1={PADDING.top}
                  y2={bottom}
                  stroke="#9fb3c4"
                  strokeWidth="1"
                  strokeDasharray="3 4"
                />
                <rect
                  x={tooltipX}
                  y="8"
                  width={tooltipWidth}
                  height="56"
                  rx="8"
                  fill="#071f36"
                  opacity="0.96"
                />
                <text
                  x={tooltipX + 12}
                  y="28"
                  fill="#ffffff"
                  fontSize="10.5"
                  fontWeight="600"
                >
                  {active.label}
                </text>
                <text x={tooltipX + 12} y="44" fill="#cfe0ee" fontSize="10">
                  Collected {formatCurrency(active.collected)}
                </text>
                <text x={tooltipX + 12} y="57" fill="#cfe0ee" fontSize="10">
                  Billed {formatCurrency(active.billed)}
                </text>
              </g>
            ) : null}
          </svg>
        </div>
      ) : (
        <div className="flex min-h-[180px] flex-1 flex-col items-center justify-center px-6 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <AppIcon name="billing" className="h-[18px] w-[18px]" />
          </span>
          <p className="mt-3 text-[13px] font-semibold text-ink">
            No revenue recorded
          </p>
          <p className="mt-1 max-w-[240px] text-[12px] leading-5 text-muted">
            Payments and invoices from the last 14 days will be summarised here.
          </p>
        </div>
      )}
    </DashboardPanel>
  );
}
