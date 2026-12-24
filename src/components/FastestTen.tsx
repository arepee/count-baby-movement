"use client";

import { keyDayNum, median, niceTicks, sparseLabelIndices, useWidth } from "@/client/charts";
import { keyShort, round1 } from "@/client/insights";
import type { FastestTen as FastestTenDay } from "@/client/types";

type Props = {
  /** Newest first, as returned by the API. */
  days: FastestTenDay[];
  todayKey: string;
};

const LEFT = 38;
const RIGHT = 8;
const TOP = 18; // room for labels on clipped (off-scale) bars
const BOTTOM = 20;
const PLOT_H = 120;
const HOURS_FROM = 120; // axis in hours once the largest value reaches 2 h

/** "4.5 min" / "1 h 20 min" */
export function formatFastest(min: number): string {
  if (min < 60) return `${round1(min)} min`;
  const total = Math.round(min);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/**
 * Bars of the shortest time to 10 tapped movements per day (oldest left, only
 * days with a value), with her median as a dashed line and today highlighted.
 */
export default function FastestTen({ days, todayKey }: Props) {
  const { ref, width } = useWidth<HTMLDivElement>();
  const vals = [...days]
    .reverse()
    .filter((d): d is FastestTenDay & { minutes: number } => d.minutes !== null);

  if (vals.length === 0) {
    return (
      <div ref={ref}>
        <p className="muted">Needs a day with at least 10 tapped movements.</p>
      </div>
    );
  }

  const n = vals.length;
  const med = median(vals.map((d) => d.minutes));
  const rawMax = Math.max(...vals.map((d) => d.minutes), med ?? 0);
  // One spread-out day (e.g. 8 h) would flatten every normal bar, so cap the scale at
  // 4x her median (at least 30 min) and draw longer days clipped, with their value on top.
  const cap = med !== null ? Math.max(med * 4, 30) : rawMax;
  const maxMin = Math.min(rawMax, cap);
  const inHours = maxMin >= HOURS_FROM;
  const unit = inHours ? 60 : 1;
  const ticks = niceTicks(maxMin / unit, 3);
  const top = ticks[ticks.length - 1] * unit;
  const plotW = Math.max(60, width - LEFT - RIGHT);
  const slot = plotW / n;
  const barW = Math.max(3, Math.min(24, slot * 0.7));
  const xOf = (i: number) => LEFT + slot * (i + 0.5);
  const yOf = (min: number) => TOP + PLOT_H - (min / top) * PLOT_H;
  const height = TOP + PLOT_H + BOTTOM;
  const labelIdx = sparseLabelIndices(n, slot, 28);
  const today = vals.find((d) => d.key === todayKey);
  const tickLabel = (v: number) => (inHours ? `${round1(v)} h` : `${round1(v)}m`);

  const aria =
    `Fastest 10 movements on ${n} day${n === 1 ? "" : "s"}. ` +
    (med !== null ? `Median ${formatFastest(med)}. ` : "") +
    (today ? `Today ${formatFastest(today.minutes)}. ` : "Today: fewer than 10 taps so far. ") +
    `Range ${formatFastest(Math.min(...vals.map((d) => d.minutes)))} to ${formatFastest(Math.max(...vals.map((d) => d.minutes)))}. ` +
    `Latest days: ${vals
      .slice(-5)
      .map((d) => `${keyShort(d.key)} ${formatFastest(d.minutes)}`)
      .join("; ")}.`;

  return (
    <div ref={ref} className="chart-wrap">
      <svg
        className="chart-svg"
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={aria}
      >
        <rect
          className="ch-well"
          x={LEFT}
          y={TOP}
          width={Math.max(0, width - LEFT - RIGHT)}
          height={PLOT_H}
          rx={6}
        />
        {ticks.map((v) => (
          <g key={v}>
            <line
              className={v === 0 ? "ch-baseline" : "ch-grid"}
              x1={LEFT}
              x2={width - RIGHT}
              y1={yOf(v * unit)}
              y2={yOf(v * unit)}
            />
            <text className="chart-text" x={LEFT - 5} y={yOf(v * unit) + 3.5} textAnchor="end">
              {tickLabel(v)}
            </text>
          </g>
        ))}
        {vals.map((d, i) => {
          const clipped = d.minutes > top;
          const y = clipped ? TOP : yOf(d.minutes);
          const isToday = d.key === todayKey;
          return (
            <g key={d.key}>
              <rect
                className={`ft-bar${isToday ? " ft-today" : ""}${clipped ? " ft-clipped" : ""}`}
                x={xOf(i) - barW / 2}
                y={y}
                width={barW}
                height={Math.max(1.5, TOP + PLOT_H - y)}
                rx={1.5}
              />
              {clipped && (
                <text className="chart-text ft-clip-label" x={xOf(i)} y={TOP - 4} textAnchor="middle">
                  {d.minutes >= 60 ? `${Math.round(d.minutes / 6) / 10}h` : `${Math.round(d.minutes)}m`}
                </text>
              )}
            </g>
          );
        })}
        {med !== null && (
          <g>
            <line
              className="ft-median"
              x1={LEFT}
              x2={width - RIGHT}
              y1={yOf(med)}
              y2={yOf(med)}
            />
          </g>
        )}
        {labelIdx.map((i) => (
          <text
            key={vals[i].key}
            className={vals[i].key === todayKey ? "chart-text ft-today-label" : "chart-text"}
            x={xOf(i)}
            y={height - 5}
            textAnchor="middle"
          >
            {keyDayNum(vals[i].key)}
          </text>
        ))}
      </svg>
      <div className="chart-legend ft-legend">
        <span>
          {today && <i className="sw ft-today-sw" aria-hidden="true" />}
          {today ? (
            <>
              Today <b className="tabular">{formatFastest(today.minutes)}</b>
            </>
          ) : (
            "Today: fewer than 10 taps so far"
          )}
        </span>
        {med !== null && (
          <span>
            <svg className="ft-key" width="16" height="8" viewBox="0 0 16 8" aria-hidden="true">
              <line className="ft-median" x1="0" x2="16" y1="4" y2="4" />
            </svg>
            Her median <b className="tabular">{formatFastest(med)}</b>
          </span>
        )}
      </div>
    </div>
  );
}
