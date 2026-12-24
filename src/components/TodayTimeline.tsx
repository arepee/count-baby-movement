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
const LANE = 8; // vertical distance between stacked dots
const DOT = 9; // dot "diameter" used for overlap detection (px)
const MAX_LANES = 9; // 0, ±1 … ±4; beyond that dots share lanes again
const TICK_H = 18; // room for tick labels below the axis
const TOP = 14; // room for the "now" label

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

/** Lane order around the axis: 0, -1 (above), +1 (below), -2, +2, … */
function laneOffset(lane: number): number {
  if (lane === 0) return 0;
  const k = Math.ceil(lane / 2);
  return lane % 2 === 1 ? -k : k;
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
        Longest quiet
      </span>
    </div>
  );
}

/**
 * Today's (or, before wake time, yesterday's) awake window as a horizontal axis
 * with one marker per tap, a "now" marker and the longest quiet stretch shaded.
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
    PAD_X + (Math.min(Math.max(ms, t0), t1) - t0) / span * plotW;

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

  // Stack overlapping markers into lanes alternating above/below the axis.
  const laneLastX: number[] = [];
  const placed = taps.map((tap) => {
    const x = xOf(new Date(tap.at).getTime());
    let lane = laneLastX.findIndex((lx) => x - lx >= DOT);
    if (lane === -1) {
      if (laneLastX.length < MAX_LANES) {
        lane = laneLastX.length;
        laneLastX.push(x);
      } else {
        // All lanes busy: reuse the one whose last marker is furthest left.
        lane = laneLastX.indexOf(Math.min(...laneLastX));
      }
    }
    laneLastX[lane] = x;
    return { ...tap, x, off: laneOffset(lane) };
  });
  const maxUp = Math.max(0, ...placed.map((p) => -p.off));
  const maxDown = Math.max(0, ...placed.map((p) => p.off));
  const halfBand = Math.max(maxUp, maxDown, 1) * LANE + 8;
  const axisY = TOP + halfBand;
  const height = axisY + halfBand + TICK_H;

  // Hour ticks every 3 h, on whole local hours from the first one inside the window.
  const startLocal = localParts(t0, tz);
  const firstTick = t0 + (((60 - startLocal.m) % 60) * 60_000);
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
  const showNow = nowMs >= t0 && nowMs <= t1;
  const nowX = xOf(nowMs);
  const visibleEnd = Math.min(t1, nowMs);

  const label =
    `Taps ${dayWord} between ${formatTime(timeline.start, tz)} and ${formatTime(timeline.end, tz)}: ` +
    `${taps.length} in total (${countText}). ` +
    `First at ${formatTime(taps[0].at, tz)}, last at ${formatTime(taps[taps.length - 1].at, tz)}.` +
    (gapText ? ` ${gapText}.` : "");

  return (
    <div ref={ref} className="chart-wrap">
      <Legend />
      <svg
        className="chart-svg"
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={label}
      >
        <rect
          className="ch-well"
          x={0}
          y={axisY - halfBand}
          width={width}
          height={halfBand * 2}
          rx={8}
        />
        {gap && (
          <rect
            className="tl-gap"
            x={xOf(new Date(gap.from).getTime())}
            y={axisY - halfBand + 2}
            width={Math.max(2, xOf(new Date(gap.to).getTime()) - xOf(new Date(gap.from).getTime()))}
            height={halfBand * 2 - 4}
            rx={3}
          />
        )}
        {/* Elapsed part of the window solid, the rest dashed. */}
        <line className="tl-axis" x1={xOf(t0)} x2={xOf(visibleEnd)} y1={axisY} y2={axisY} />
        {visibleEnd < t1 && (
          <line className="tl-axis tl-axis-future" x1={xOf(visibleEnd)} x2={xOf(t1)} y1={axisY} y2={axisY} />
        )}
        {ticks.map((ms) => {
          const x = xOf(ms);
          return (
            <g key={ms}>
              <line className="tl-tick" x1={x} x2={x} y1={axisY - 3} y2={axisY + 3} />
              <text className="chart-text" x={x} y={height - 4} textAnchor="middle">
                {hourTick(ms, tz)}
              </text>
            </g>
          );
        })}
        {showNow && (
          <g>
            <line
              className="tl-now"
              x1={nowX}
              x2={nowX}
              y1={TOP - 2}
              y2={axisY + halfBand}
            />
            <text
              className="chart-text tl-now-label"
              x={Math.min(Math.max(nowX, PAD_X + 8), width - PAD_X - 8)}
              y={TOP - 4}
              textAnchor="middle"
            >
              now
            </text>
          </g>
        )}
        {placed.map((p, i) => (
          <TapShape key={`${p.at}-${i}`} kind={p.kind} x={p.x} y={axisY + p.off * LANE} />
        ))}
      </svg>
      {gapText && <p className="small tl-gap-text">{gapText}</p>}
    </div>
  );
}
