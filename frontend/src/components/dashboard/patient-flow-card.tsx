"use client";

import { useState } from "react";
import type { DashboardChartPoint } from "@/lib/api";
import { AppIcon } from "@/components/app-icon";
import { formatNumber } from "@/lib/format";
import { DashboardPanel } from "./dashboard-panel";

const WIDTH = 760;
const HEIGHT = 250;
const PADDING = { top: 22, right: 14, bottom: 32, left: 38 };

type Point = { x: number; y: number };

function smoothPath(points: Point[]) {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

  let path = `M ${points[0].x} ${points[0].y}`;

  for (let index = 0; index < points.length - 1; index += 1) {
    const previous = points[index - 1] ?? points[index];
    const current = points[index];
    const next = points[index + 1];
    const after = points[index + 2] ?? next;

    const controlOneX = current.x + (next.x - previous.x) / 6;
    const controlOneY = current.y + (next.y - previous.y) / 6;
    const controlTwoX = next.x - (after.x - current.x) / 6;
    const controlTwoY = next.y - (after.y - current.y) / 6;

    path += ` C ${controlOneX} ${controlOneY}, ${controlTwoX} ${controlTwoY}, ${next.x} ${next.y}`;
  }

  return path;
}

export function PatientFlowCard({
  registrations,
  visits,
  className,
}: {
  registrations: DashboardChartPoint[];
  visits?: DashboardChartPoint[];
  className?: string;
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const hasVisits = Boolean(visits?.length);
  const scores = [
    ...registrations.map((point) => point.value),
    ...(visits?.map((point) => point.value) ?? []),
  ];
  const highest = Math.max(4, ...scores);
  const yMax = Math.ceil(highest / 4) * 4;

  const chartWidth = WIDTH - PADDING.left - PADDING.right;
  const chartHeight = HEIGHT - PADDING.top - PADDING.bottom;
  const bottom = PADDING.top + chartHeight;
  const step =
    registrations.length > 1 ? chartWidth / (registrations.length - 1) : 0;

  const x = (index: number) => PADDING.left + index * step;
  const y = (value: number) =>
    PADDING.top + chartHeight - (value / yMax) * chartHeight;

  const registrationPoints = registrations.map((point, index) => ({
    x: x(index),
    y: y(point.value),
  }));
  const visitPoints =
    visits?.map((point, index) => ({ x: x(index), y: y(point.value) })) ?? [];

  const visitPath = smoothPath(visitPoints);
  const registrationPath = smoothPath(registrationPoints);
  const areaPath =
    visitPoints.length > 0
      ? `${visitPath} L ${visitPoints[visitPoints.length - 1].x} ${bottom} L ${visitPoints[0].x} ${bottom} Z`
      : "";

  const labelIndexes = [0, 3, 6, 9, registrations.length - 1].filter(
    (value, index, list) =>
      value >= 0 &&
      value < registrations.length &&
      list.indexOf(value) === index,
  );

  const totalVisits = visits?.reduce((sum, point) => sum + point.value, 0) ?? 0;
  const totalRegistrations = registrations.reduce(
    (sum, point) => sum + point.value,
    0,
  );
  const hasActivity = totalVisits + totalRegistrations > 0;

  const active = activeIndex === null ? null : registrations[activeIndex];
  const activeVisit =
    activeIndex === null ? null : (visits?.[activeIndex] ?? null);
  const tooltipWidth = 158;
  const tooltipX =
    activeIndex === null
      ? 0
      : Math.min(
          Math.max(x(activeIndex) - tooltipWidth / 2, 4),
          WIDTH - tooltipWidth - 4,
        );

  return (
    <DashboardPanel
      title="Patient flow"
      description="Registrations and clinic visits over the last 14 days"
      className={className}
      action={
        <div className="flex flex-wrap items-center gap-4 text-[11.5px] font-medium text-muted">
          {hasVisits ? (
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-brand-600" />
              Visits
            </span>
          ) : null}
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-teal-600" />
            Registrations
          </span>
        </div>
      }
      contentClassName="px-3 pb-4 sm:px-5 sm:pb-5"
    >
      {hasActivity ? (
        <div className="relative">
          <svg
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            className="h-auto w-full"
            role="img"
            aria-label={`Patient flow over the last 14 days: ${formatNumber(totalVisits)} clinic visits and ${formatNumber(totalRegistrations)} new registrations.`}
            onPointerLeave={() => setActiveIndex(null)}
          >
            <defs>
              <linearGradient
                id="patient-flow-fill"
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor="#2b7fba" stopOpacity="0.2" />
                <stop offset="100%" stopColor="#2b7fba" stopOpacity="0" />
              </linearGradient>
            </defs>

            {[0, 1, 2, 3, 4].map((tick) => {
              const gridY = PADDING.top + (chartHeight / 4) * tick;
              const value = Math.round((yMax / 4) * (4 - tick));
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
                    fontSize="10.5"
                  >
                    {value}
                  </text>
                </g>
              );
            })}

            {hasVisits ? (
              <path d={areaPath} fill="url(#patient-flow-fill)" />
            ) : null}

            {hasVisits ? (
              <path
                d={visitPath}
                fill="none"
                stroke="#17669f"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : null}

            <path
              d={registrationPath}
              fill="none"
              stroke="#0f766e"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="5 4"
            />

            {labelIndexes.map((index) => (
              <text
                key={registrations[index]?.date ?? index}
                x={x(index)}
                y={HEIGHT - 9}
                textAnchor={
                  index === 0
                    ? "start"
                    : index === registrations.length - 1
                      ? "end"
                      : "middle"
                }
                fill="#7b8794"
                fontSize="10.5"
              >
                {registrations[index]?.label}
              </text>
            ))}

            {registrations.map((point, index) => (
              <rect
                key={point.date}
                x={x(index) - step / 2}
                y={PADDING.top}
                width={Math.max(step, 20)}
                height={chartHeight}
                fill="transparent"
                onPointerEnter={() => setActiveIndex(index)}
                onPointerMove={() => setActiveIndex(index)}
              />
            ))}

            {activeIndex !== null && active ? (
              <g pointerEvents="none">
                <line
                  x1={x(activeIndex)}
                  x2={x(activeIndex)}
                  y1={PADDING.top}
                  y2={bottom}
                  stroke="#9fb3c4"
                  strokeWidth="1"
                  strokeDasharray="3 4"
                />
                {activeVisit ? (
                  <circle
                    cx={x(activeIndex)}
                    cy={y(activeVisit.value)}
                    r="4"
                    fill="#17669f"
                    stroke="#ffffff"
                    strokeWidth="2"
                  />
                ) : null}
                <circle
                  cx={x(activeIndex)}
                  cy={y(active.value)}
                  r="4"
                  fill="#0f766e"
                  stroke="#ffffff"
                  strokeWidth="2"
                />

                <rect
                  x={tooltipX}
                  y="10"
                  width={tooltipWidth}
                  height="56"
                  rx="8"
                  fill="#071f36"
                  opacity="0.96"
                />
                <text
                  x={tooltipX + 12}
                  y="30"
                  fill="#ffffff"
                  fontSize="10.5"
                  fontWeight="600"
                >
                  {active.label}
                </text>
                {activeVisit ? (
                  <text x={tooltipX + 12} y="46" fill="#cfe0ee" fontSize="10.5">
                    Visits {formatNumber(activeVisit.value)}
                    {"  ·  "}
                    Registrations {formatNumber(active.value)}
                  </text>
                ) : (
                  <text x={tooltipX + 12} y="46" fill="#cfe0ee" fontSize="10.5">
                    Registrations {formatNumber(active.value)}
                  </text>
                )}
              </g>
            ) : null}
          </svg>
        </div>
      ) : (
        <div className="flex min-h-[220px] flex-col items-center justify-center rounded-xl border border-dashed border-line bg-surface-muted/40 px-6 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <AppIcon name="reports" className="h-[18px] w-[18px]" />
          </span>
          <p className="mt-3 text-[13px] font-semibold text-ink">
            No patient activity yet
          </p>
          <p className="mt-1 max-w-[280px] text-[12px] leading-5 text-muted">
            Registrations and clinic visits will appear here as the hospital
            starts using the system.
          </p>
        </div>
      )}
    </DashboardPanel>
  );
}
