"use client";

import { niceDomain, useWidth } from "@/client/charts";
import { keyShort } from "@/client/insights";
import type { InsightsResponse } from "@/client/types";

type Week = InsightsResponse["weeks"][number];

const PAD_X = 22; // room for the first/last value and week labels
const TOP = 22; // room for value labels above the points
const PLOT_H = 56;
const BOTTOM = 20; // week labels

/** "Week 31" → "Wk 31" so five labels fit at 320px; date labels stay as they are. */
function shortLabel(label: string): string {
  return label.replace(/^Week\s+/i, "Wk ");
}

/**
 * Average movements per fully logged day, one point per week (oldest left), on a scale
 * zoomed to the data. Weeks with no logged day are gaps in the line.
 */
export default function WeeklyChart({ weeks: newestFirst }: { weeks: Week[] }) {
  const { ref, width } = useWidth<HTMLDivElement>();
  const weeks = [...newestFirst].reverse();
  const logged = weeks.filter((w) => w.days > 0);

  if (logged.length === 0) {
    return (
      <div ref={ref}>
        <p className="muted">Weekly averages appear once you&apos;ve logged a few days.</p>
      </div>
    );
  }

  const vals = logged.map((w) => w.avgPerDay);
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const pad = Math.max(2, (hi - lo) * 0.25);
  const ticks = niceDomain(lo - pad, hi + pad, 2);
  const yMin = ticks[0];
  const yMax = ticks[ticks.length - 1];
  const n = weeks.length;
  const plotW = Math.max(60, width - PAD_X * 2);
  const xOf = (i: number) => (n > 1 ? PAD_X + (i * plotW) / (n - 1) : PAD_X + plotW / 2);
  const yOf = (v: number) => TOP + PLOT_H - ((v - yMin) / (yMax - yMin)) * PLOT_H;
  const height = TOP + PLOT_H + BOTTOM;

  // Line segments only between neighbouring logged weeks (a 0-day week breaks the line).
  const segs: [number, number][] = [];
  for (let i = 1; i < n; i++) {
    if (weeks[i - 1].days > 0 && weeks[i].days > 0) segs.push([i - 1, i]);
  }

  const aria =
    `Average movements per fully logged day, by week: ` +
    weeks
      .map((w) =>
        w.days > 0
          ? `${w.label} ${Math.round(w.avgPerDay)} a day (${w.days} day${w.days === 1 ? "" : "s"})`
          : `${w.label} not logged`,
      )
      .join("; ") +
    ".";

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
        {ticks.map((v) => (
          <line
            key={v}
            className={v === yMin ? "ch-baseline" : "ch-grid"}
            x1={PAD_X - 14}
            x2={width - PAD_X + 14}
            y1={yOf(v)}
            y2={yOf(v)}
          />
        ))}
        {segs.map(([a, b]) => (
          <line
            key={a}
            className="nr-line"
            x1={xOf(a)}
            x2={xOf(b)}
            y1={yOf(weeks[a].avgPerDay)}
            y2={yOf(weeks[b].avgPerDay)}
          />
        ))}
        {weeks.map((w, i) => (
          <g key={w.startKey}>
            {w.days > 0 ? (
              <>
                <circle className="nr-pt wk-pt" cx={xOf(i)} cy={yOf(w.avgPerDay)} r={4} />
                <text className="wk-val" x={xOf(i)} y={yOf(w.avgPerDay) - 9} textAnchor="middle">
                  {Math.round(w.avgPerDay)}
                </text>
              </>
            ) : (
              <text className="chart-text" x={xOf(i)} y={TOP + PLOT_H - 6} textAnchor="middle">
                –
              </text>
            )}
            <text className="chart-text" x={xOf(i)} y={height - 5} textAnchor="middle">
              <title>{`${keyShort(w.startKey)} – ${keyShort(w.endKey)}`}</title>
              {shortLabel(w.label)}
            </text>
          </g>
        ))}
      </svg>
      <div className="chart-legend" aria-hidden="true">
        <span>
          <svg width="16" height="10" viewBox="0 0 16 10">
            <line className="nr-line" x1="1" x2="15" y1="5" y2="5" />
            <circle className="nr-pt" cx="8" cy="5" r="3" />
          </svg>
          Average per logged day
        </span>
      </div>
      <p className="ch-sentence">
        {logged.length === 1
          ? `${Math.round(lo)} a day so far.`
          : `Between ${Math.round(lo)} and ${Math.round(hi)} a day over ${logged.length} weeks.`}
      </p>
    </div>
  );
}
