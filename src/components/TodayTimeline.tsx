"use client";

import { useWidth } from "@/client/charts";
import { formatDuration, formatTime } from "@/client/format";
import type { TapKind, Timeline } from "@/client/types";

type Props = {
  timeline: Timeline;
  timezone: string;
  /** True when timeline.key is today (else it's yesterday's window). */
  isToday: boolean;
};

const PAD_X = 14; // keeps edge dots and tick labels inside the SVG
const COL = 10; // column width: taps closer than this share a column (dot ~8px + gap)
const ROW = 9; // vertical step between stacked dots in a column
const MAX_STACK = 12; // dots drawn per column; more are summarised as "+n"
const NOW_ROW = 18; // row above the dots reserved for the "now" label (when shown)
const TICK_H = 20; // room for tick labels below the axis
const BELOW = 8; // the quiet-stretch shading continues a little below the axis
const GAP_UP = 24; // height of the quiet-stretch shading above the axis

const KIND_NAMES: Record<TapKind, [string, string]> = {
  kick: ["kick", "kicks"],
  roll: ["roll", "rolls"],
  other: ["other", "other"],
};

function localParts(iso: string | number, tz: string): { h: number; m: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return { h: get("hour") % 24, m: get("minute") };
}

/** "7a", "12p" */
function hourTick(ms: number, tz: string): string {
  const { h } = localParts(ms, tz);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${h < 12 ? "a" : "p"}`;
}

/** A tap marker centred on (x, y): ● kick, ◆ roll, ▲ other. */
export function TapShape({ kind, x, y, r = 4 }: { kind: TapKind; x: number; y: number; r?: number }) {
  if (kind === "kick") return <circle className="tl-dot tl-kick" cx={x} cy={y} r={r} />;
  if (kind === "roll") {
    const d = r * 1.25;
    return (
      <path
        className="tl-dot tl-roll"
        d={`M${x} ${y - d}L${x + d} ${y}L${x} ${y + d}L${x - d} ${y}Z`}
      />
    );
  }
  const h = r * 1.2;
  return (
    <path
      className="tl-dot tl-other"
      d={`M${x} ${y - h * 1.1}L${x + h} ${y + h * 0.8}L${x - h} ${y + h * 0.8}Z`}
    />
  );
}

function Legend() {
  const items: [TapKind, string][] = [
    ["kick", "Kick"],
    ["roll", "Roll"],
    ["other", "Other"],
  ];
  return (
    <div className="chart-legend tl-legend" aria-hidden="true">
      {items.map(([k, label]) => (
        <span key={k}>
          <svg width="12" height="12" viewBox="0 0 12 12">
            <TapShape kind={k} x={6} y={6} r={4} />
          </svg>
          {label}
        </span>
      ))}
      <span>
        <i className="sw tl-gap-sw" />
        Longest quiet stretch
      </span>
    </div>
  );
}

/**
 * Today's (or, before wake time, yesterday's) awake window as a horizontal axis. Each tap
 * is a marker on the axis; taps close together stack upwards in tidy columns. The longest
 * quiet stretch is shaded and "now" is marked above the dots.
 */
export default function TodayTimeline({ timeline, timezone, isToday }: Props) {
  const { ref, width } = useWidth<HTMLDivElement>();
  const tz = timezone;
  const t0 = new Date(timeline.start).getTime();
  const t1 = new Date(timeline.end).getTime();
  const nowMs = new Date(timeline.now).getTime();
  const span = Math.max(1, t1 - t0);
  const plotW = Math.max(60, width - PAD_X * 2);
  const xOf = (ms: number) =>
    PAD_X + ((Math.min(Math.max(ms, t0), t1) - t0) / span) * plotW;

  const dayWord = isToday ? "today" : "yesterday";
  const taps = timeline.taps;

  if (taps.length === 0) {
    return (
      <div ref={ref}>
        <p className="muted">
          {isToday
            ? "No movements tapped yet today — tap Kick, Roll or Other on the Log screen as you feel them."
            : "No movements were tapped yesterday — tap Kick, Roll or Other on the Log screen as you feel them."}
        </p>
      </div>
    );
  }

  // Snap each tap to a fixed-width column; taps in one column stack upwards from the
  // axis in time order (oldest on the axis).
  const maxCol = Math.round(plotW / COL);
  const colStep = plotW / Math.max(1, maxCol);
  const cols = new Map<number, { at: string; kind: TapKind }[]>();
  for (const tap of taps) {
    const c = Math.round((xOf(new Date(tap.at).getTime()) - PAD_X) / colStep);
    const list = cols.get(c);
    if (list) list.push(tap);
    else cols.set(c, [tap]);
  }
  const colX = (c: number) => PAD_X + c * colStep;
  const lengths = [...cols.values()].map((l) => l.length);
  const tallest = Math.min(MAX_STACK, Math.max(...lengths));
  const overflow = lengths.some((l) => l > MAX_STACK);
  const stackH = Math.max(3, tallest) * ROW + (overflow ? 12 : 0);
  const showNow = nowMs >= t0 && nowMs <= t1;
  const NOW_H = showNow ? NOW_ROW : 6;
  const axisY = NOW_H + stackH;
  const height = axisY + BELOW + TICK_H;

  // Hour ticks every 3 h, on whole local hours from the first one inside the window.
  const startLocal = localParts(t0, tz);
  const firstTick = t0 + ((60 - startLocal.m) % 60) * 60_000;
  const ticks: number[] = [];
  for (let ms = firstTick; ms <= t1 + 1; ms += 3 * 3600_000) ticks.push(ms);

  const counts = { kick: 0, roll: 0, other: 0 };
  for (const tp of taps) counts[tp.kind] += 1;
  const countText = (Object.keys(counts) as TapKind[])
    .filter((k) => counts[k] > 0)
    .map((k) => `${counts[k]} ${KIND_NAMES[k][counts[k] === 1 ? 0 : 1]}`)
    .join(", ");

  const gap = timeline.longestGap;
  const gapText = gap
    ? `Longest quiet stretch: ${formatDuration(gap.minutes * 60_000)} (${formatTime(gap.from, tz)} – ${formatTime(gap.to, tz)})`
    : null;
  const nowX = xOf(nowMs);
  const visibleEnd = Math.min(t1, nowMs);
  const gapX0 = gap ? xOf(new Date(gap.from).getTime()) : 0;
  const gapX1 = gap ? xOf(new Date(gap.to).getTime()) : 0;

  const label =
    `Taps ${dayWord} between ${formatTime(timeline.start, tz)} and ${formatTime(timeline.end, tz)}: ` +
    `${taps.length} in total (${countText}). ` +
    `First at ${formatTime(taps[0].at, tz)}, last at ${formatTime(taps[taps.length - 1].at, tz)}.` +
    (gapText ? ` ${gapText}.` : "");

  return (
    <div ref={ref} className="chart-wrap">
      <svg
        className="chart-svg"
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={label}
      >
        {gap && (
          <rect
            className="tl-gap"
            x={gapX0}
            y={axisY - GAP_UP}
            width={Math.max(2, gapX1 - gapX0)}
            height={GAP_UP + BELOW}
            rx={3}
          />
        )}
        {/* Elapsed part of the window solid, the rest dotted. */}
        <line className="tl-axis" x1={xOf(t0)} x2={xOf(visibleEnd)} y1={axisY} y2={axisY} />
        {visibleEnd < t1 && (
          <line
            className="tl-axis tl-axis-future"
            x1={xOf(visibleEnd)}
            x2={xOf(t1)}
            y1={axisY}
            y2={axisY}
          />
        )}
        {ticks.map((ms) => {
          const x = xOf(ms);
          return (
            <g key={ms}>
              <line className="tl-tick" x1={x} x2={x} y1={axisY + 2} y2={axisY + 6} />
              <text className="chart-text" x={x} y={height - 4} textAnchor="middle">
                {hourTick(ms, tz)}
              </text>
            </g>
          );
        })}
        {showNow && (
          <g>
            <line className="tl-now" x1={nowX} x2={nowX} y1={NOW_H - 3} y2={axisY + BELOW} />
            <text
              className="chart-text tl-now-label"
              x={Math.min(Math.max(nowX, PAD_X + 10), width - PAD_X - 10)}
              y={NOW_H - 6}
              textAnchor="middle"
            >
              now
            </text>
          </g>
        )}
        {[...cols.entries()].map(([c, list]) => {
          const x = colX(c);
          return (
            <g key={c}>
              {list.slice(0, MAX_STACK).map((p, k) => (
                <TapShape key={`${p.at}-${k}`} kind={p.kind} x={x} y={axisY - k * ROW} r={3.6} />
              ))}
              {list.length > MAX_STACK && (
                <text
                  className="chart-text tl-more"
                  x={x}
                  y={axisY - (MAX_STACK - 1) * ROW - 8}
                  textAnchor="middle"
                >
                  +{list.length - MAX_STACK}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <Legend />
      {gap && (
        <p className="ch-sentence">
          Longest quiet stretch: {formatDuration(gap.minutes * 60_000)}{" "}
          <span className="nowrap">
            ({formatTime(gap.from, tz)} – {formatTime(gap.to, tz)})
          </span>
        </p>
      )}
    </div>
  );
}
