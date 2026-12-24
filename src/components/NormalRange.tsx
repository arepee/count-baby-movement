"use client";

import { niceDomain, niceTicks, sparseLabelIndices, useWidth } from "@/client/charts";
import { keyDayMonth, keyShort, round1 } from "@/client/insights";
import type { RangeDay } from "@/client/types";

type Props = {
  /** Newest first, as returned by the API. */
  range: RangeDay[];
  /**
   * Doctor summary: y axis from 0 (absolute scale), the full four-item legend and more
   * date labels. The Insights tab zooms the axis to the data and keeps a two-item legend.
   */
  detailed?: boolean;
};

const LEFT = 30; // y-axis labels
const RIGHT = 8;
const TOP = 8;
const BOTTOM = 22; // x labels
const PLOT_H = 140;

export const BUILDING_TEXT = "Building her usual range — needs 5 well-logged days.";

/** Consecutive runs of indices where `ok(i)` holds (gaps split runs). */
function runs(n: number, ok: (i: number) => boolean): number[][] {
  const out: number[][] = [];
  let cur: number[] = [];
  for (let i = 0; i < n; i++) {
    if (ok(i)) cur.push(i);
    else if (cur.length) {
      out.push(cur);
      cur = [];
    }
  }
  if (cur.length) out.push(cur);
  return out;
}

/**
 * Daily totals (oldest left) over her usual range: shaded 10th–90th percentile
 * band, thin median line, hollow darker points on days below the band. Missing
 * totals are gaps, never zero.
 */
export default function NormalRange({ range, detailed = false }: Props) {
  const { ref, width } = useWidth<HTMLDivElement>();
  const days = [...range].reverse();
  const n = days.length;
  const hasBand = days.some((d) => d.low !== null && d.high !== null);
  const totals = days.filter((d) => d.total !== null);

  if (n === 0 || (totals.length === 0 && !hasBand)) {
    return (
      <div ref={ref}>
        <p className="muted">{BUILDING_TEXT}</p>
      </div>
    );
  }

  const maxV = Math.max(
    1,
    ...days.flatMap((d) => [d.total ?? 0, d.high ?? 0]),
  );
  let ticks: number[];
  if (detailed) {
    ticks = niceTicks(maxV, 3);
  } else {
    // Zoom to the data: lowest total/band edge to the highest, with a little padding.
    const vals = days.flatMap((d) =>
      [d.total, d.low, d.high].filter((v): v is number => v !== null),
    );
    const lo = Math.min(...vals);
    const hi = Math.max(...vals);
    const pad = Math.max(2, (hi - lo) * 0.12);
    ticks = niceDomain(lo - pad, hi + pad, 4);
  }
  const bottom = ticks[0];
  const top = ticks[ticks.length - 1];
  const plotW = Math.max(60, width - LEFT - RIGHT);
  const step = n > 1 ? plotW / (n - 1) : 0;
  const xOf = (i: number) => (n > 1 ? LEFT + i * step : LEFT + plotW / 2);
  const yOf = (v: number) => TOP + PLOT_H - ((v - bottom) / (top - bottom)) * PLOT_H;
  const height = TOP + PLOT_H + BOTTOM;

  const bandRuns = runs(n, (i) => days[i].low !== null && days[i].high !== null);
  const medRuns = runs(n, (i) => days[i].median !== null);
  const totalRuns = runs(n, (i) => days[i].total !== null);
  const pts = (idx: number[], f: (d: RangeDay) => number) =>
    idx.map((i) => `${xOf(i).toFixed(1)},${yOf(f(days[i])).toFixed(1)}`).join(" ");

  const below = days.filter((d) => d.below);
  const latest = [...days].reverse().find((d) => d.total !== null);
  // Tab: first and last date only. Summary: a date every ~48px.
  const labelIdx = detailed
    ? sparseLabelIndices(n, step, 56).filter(
        (i) => i === n - 1 || xOf(i) < width - RIGHT - 60,
      )
    : n > 1
      ? [0, n - 1]
      : [0];
  const belowText = below.length
    ? `${below.length} day${below.length === 1 ? "" : "s"} below her usual range: ${below.map((d) => keyDayMonth(d.key)).join(", ")}.`
    : "No days below her usual range.";

  const aria =
    `Daily movement totals for ${totals.length} well-logged day${totals.length === 1 ? "" : "s"} out of the last ${n}. ` +
    (latest
      ? `Latest: ${latest.total} on ${keyShort(latest.key)}` +
        (latest.low !== null && latest.high !== null
          ? `, usual range ${round1(latest.low)} to ${round1(latest.high)}${latest.median !== null ? `, median ${round1(latest.median)}` : ""}. `
          : ". ")
      : "") +
    (hasBand ? belowText : BUILDING_TEXT);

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
          y={TOP - 4}
          width={Math.max(0, width - LEFT - RIGHT)}
          height={PLOT_H + 4}
          rx={6}
        />
        {ticks.map((v) => (
          <g key={v}>
            <line
              className={v === bottom ? "ch-baseline" : "ch-grid"}
              x1={LEFT}
              x2={width - RIGHT}
              y1={yOf(v)}
              y2={yOf(v)}
            />
            <text className="chart-text" x={LEFT - 5} y={yOf(v) + 3.5} textAnchor="end">
              {round1(v)}
            </text>
          </g>
        ))}
        {bandRuns.map((r) =>
          r.length === 1 ? (
            <rect
              key={`b${r[0]}`}
              className="nr-band"
              x={xOf(r[0]) - Math.max(2, step / 2)}
              width={Math.max(4, step)}
              y={yOf(days[r[0]].high ?? 0)}
              height={Math.max(1, yOf(days[r[0]].low ?? 0) - yOf(days[r[0]].high ?? 0))}
            />
          ) : (
            <polygon
              key={`b${r[0]}`}
              className="nr-band"
              points={`${pts(r, (d) => d.high ?? 0)} ${pts([...r].reverse(), (d) => d.low ?? 0)}`}
            />
          ),
        )}
        {medRuns.map((r) =>
          r.length > 1 ? (
            <polyline key={`m${r[0]}`} className="nr-median" points={pts(r, (d) => d.median ?? 0)} />
          ) : null,
        )}
        {totalRuns.map((r) =>
          r.length > 1 ? (
            <polyline key={`t${r[0]}`} className="nr-line" points={pts(r, (d) => d.total ?? 0)} />
          ) : null,
        )}
        {days.map((d, i) =>
          d.total === null ? null : d.below ? (
            <circle key={d.key} className="nr-below" cx={xOf(i)} cy={yOf(d.total)} r={4.5} />
          ) : (
            <circle key={d.key} className="nr-pt" cx={xOf(i)} cy={yOf(d.total)} r={detailed ? 2.5 : 3} />
          ),
        )}
        {labelIdx.map((i, j) => {
          // End labels hug the plot edges so "17 Dec" never spills past the card.
          const atEnd = n > 1 && i === n - 1;
          const atStart = n > 1 && (detailed ? xOf(i) < LEFT + 20 : j === 0);
          const anchor = atEnd ? "end" : atStart ? "start" : "middle";
          const x = atEnd ? width - RIGHT : atStart ? LEFT : xOf(i);
          return (
            <text
              key={days[i].key}
              className="chart-text"
              x={x}
              y={height - 5}
              textAnchor={anchor}
            >
              {keyDayMonth(days[i].key)}
            </text>
          );
        })}
      </svg>
      <div className="chart-legend nr-legend" aria-hidden="true">
        <span>
          <svg width="16" height="10" viewBox="0 0 16 10">
            <line className="nr-line" x1="1" x2="15" y1="5" y2="5" />
            <circle className="nr-pt" cx="8" cy="5" r="2.5" />
          </svg>
          Daily total
        </span>
        {hasBand && (
          <span>
            <i className="sw nr-band-sw" />
            Her usual range
          </span>
        )}
        {hasBand && detailed && (
          <>
            <span>
              <svg width="16" height="10" viewBox="0 0 16 10">
                <line className="nr-median" x1="1" x2="15" y1="5" y2="5" />
              </svg>
              Median
            </span>
            <span>
              <svg width="10" height="10" viewBox="0 0 10 10">
                <circle className="nr-below" cx="5" cy="5" r="3.5" />
              </svg>
              Below range
            </span>
          </>
        )}
      </div>
      {hasBand ? (
        <p className="ch-sentence">{belowText}</p>
      ) : (
        <p className="ch-sentence">{BUILDING_TEXT}</p>
      )}
    </div>
  );
}
