// Pure helpers for the Insights charts (see docs/SPEC.md "Insights charts (v4)"):
// her normal range, fastest 10 movements and today's timeline. Safe for client and server.
//
// Taps are attributed to the day of the slot containing them under the CURRENT
// settings (night taps go to the day the night ends, like entries). All taps count,
// including those in hours that were later saved.

import { slotDayKey, slotsBetween, type SlotSettings } from "./slots";
import { addDays, localDate, localToUtc, parseHHMM, type LocalDate } from "./tz";
import type { DayStat, FastestTen, RangeDay, Slot, Tap, Timeline } from "./types";

const MINUTE = 60_000;
const HOUR = 3_600_000;
/** Calendar days before a day whose qualifying days make up her usual range. */
export const RANGE_LOOKBACK_DAYS = 14;
/** Fewer qualifying previous days than this → no range (low/median/high null). */
export const RANGE_MIN_DAYS = 5;
/** Taps per "fastest N" stretch. */
export const FASTEST_N = 10;

type Ms = number | string | Date;
type TapLike = Pick<Tap, "at" | "kind">;
const toMs = (t: Ms): number => (typeof t === "number" ? t : new Date(t).getTime());
const iso = (ms: number) => new Date(ms).toISOString();
const round1 = (n: number) => Math.round(n * 10) / 10;

const pad = (n: number) => String(n).padStart(2, "0");
export const keyOf = (d: LocalDate) => `${d.year}-${pad(d.month)}-${pad(d.day)}`;
export function parseKey(key: string): LocalDate {
  const [year, month, day] = key.split("-").map(Number);
  return { year, month, day };
}

/** Slots (current settings) that belong to local day `key`, oldest first. */
export function daySlots(key: string, s: SlotSettings): Slot[] {
  const d = parseKey(key);
  // The night ending on D starts on D-1; awake slots starting on D end by early D+1.
  const from = localToUtc(addDays(d, -1), 0, s.timezone);
  const to = localToUtc(addDays(d, 2), 0, s.timezone);
  return slotsBetween(from, to, s).filter((x) => slotDayKey(x, s.timezone) === key);
}

/** Hours of day `key` under the current settings (23/25 on DST days with no sleep window, etc.). */
export function dayHours(key: string, s: SlotSettings): number {
  return daySlots(key, s).reduce((h, x) => h + (toMs(x.end) - toMs(x.start)) / HOUR, 0);
}

/**
 * Percentile `p` (0..1) of `values` with linear interpolation between closest ranks
 * (numpy's default "linear" method). Null for an empty list. Input order is irrelevant.
 */
export function percentile(values: number[], p: number): number | null {
  if (values.length === 0) return null;
  const v = [...values].sort((a, b) => a - b);
  const pos = Math.min(1, Math.max(0, p)) * (v.length - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return v[lo] + (v[hi] - v[lo]) * (pos - lo);
}

/**
 * Her normal range for each of `keys` (returned in the same order).
 *
 * `stats` must hold the DayStat of every tracked day from RANGE_LOOKBACK_DAYS before
 * the oldest key up to the newest key (any order; days before tracking start must be
 * left out — they never qualify). A day qualifies when it is complete (before
 * `todayKey`) and >= 50% of its hours (current settings) are logged. For each key the
 * range is the 10th / 50th / 90th percentile of the qualifying days among the
 * RANGE_LOOKBACK_DAYS calendar days strictly before it; all null with fewer than
 * RANGE_MIN_DAYS of them. `total` is null for today and for poorly logged days.
 */
export function buildRange(stats: DayStat[], keys: string[], settings: SlotSettings, todayKey: string): RangeDay[] {
  const byKey = new Map(stats.map((d) => [d.key, d]));
  const qualCache = new Map<string, number | null>();
  /** The day's total when it qualifies, else null. */
  const qualifying = (key: string): number | null => {
    if (qualCache.has(key)) return qualCache.get(key)!;
    let v: number | null = null;
    const d = byKey.get(key);
    if (d && key < todayKey) {
      const expected = dayHours(key, settings);
      if (expected > 0 && d.loggedHours >= 0.5 * expected - 1e-9) v = d.total;
    }
    qualCache.set(key, v);
    return v;
  };

  return keys.map((key) => {
    const total = qualifying(key);
    const prev: number[] = [];
    const day = parseKey(key);
    for (let i = 1; i <= RANGE_LOOKBACK_DAYS; i++) {
      const v = qualifying(keyOf(addDays(day, -i)));
      if (v !== null) prev.push(v);
    }
    const enough = prev.length >= RANGE_MIN_DAYS;
    const pct = (p: number) => (enough ? round1(percentile(prev, p)!) : null);
    const low = pct(0.1);
    return { key, total, low, median: pct(0.5), high: pct(0.9), below: total !== null && low !== null && total < low };
  });
}

type DayInterval = { start: number; end: number; key: string };

/** Slot intervals (current settings) of the given days, sorted by start. */
function dayIntervals(keys: string[], s: SlotSettings): DayInterval[] {
  const out: DayInterval[] = [];
  for (const key of new Set(keys)) {
    for (const slot of daySlots(key, s)) out.push({ start: toMs(slot.start), end: toMs(slot.end), key });
  }
  return out.sort((a, b) => a.start - b.start);
}

/** Day key of the interval containing `t` (start <= t < end), or null. */
function findDay(intervals: DayInterval[], t: number): string | null {
  let lo = 0;
  let hi = intervals.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const x = intervals[mid];
    if (t < x.start) hi = mid - 1;
    else if (t >= x.end) lo = mid + 1;
    else return x.key;
  }
  return null;
}

/** Group taps by the day (of `keys`) whose slot contains them; each list sorted oldest first. */
export function tapsByDay<T extends TapLike>(taps: T[], keys: string[], s: SlotSettings): Map<string, T[]> {
  const intervals = dayIntervals(keys, s);
  const out = new Map<string, T[]>(keys.map((k) => [k, []]));
  for (const t of taps) {
    const at = toMs(t.at);
    if (Number.isNaN(at)) continue;
    const key = findDay(intervals, at);
    if (key !== null) out.get(key)!.push(t);
  }
  for (const list of out.values()) list.sort((a, b) => toMs(a.at) - toMs(b.at));
  return out;
}

/**
 * Fastest 10 movements for each of `keys` (same order): the shortest stretch containing
 * FASTEST_N taps of that day, i.e. min over i of tap[i+9].at − tap[i].at. Taps may be
 * in any order; taps outside the given days are ignored.
 */
export function buildFastestTen(taps: TapLike[], settings: SlotSettings, keys: string[]): FastestTen[] {
  const grouped = tapsByDay(taps, keys, settings);
  return keys.map((key) => {
    const list = grouped.get(key) ?? [];
    const times = list.map((t) => toMs(t.at));
    let best = -1;
    for (let i = 0; i + FASTEST_N - 1 < times.length; i++) {
      const span = times[i + FASTEST_N - 1] - times[i];
      if (best < 0 || span < times[best + FASTEST_N - 1] - times[best]) best = i;
    }
    if (best < 0) return { key, minutes: null, from: null, to: null, taps: list.length };
    const from = times[best];
    const to = times[best + FASTEST_N - 1];
    return { key, minutes: round1((to - from) / MINUTE), from: iso(from), to: iso(to), taps: list.length };
  });
}

/**
 * Today's timeline: the awake window of the cycle containing `now` (today, or
 * yesterday before today's wake time), the taps in [start, min(end, now)] oldest first,
 * and the longest stretch without a tap in that window (null when it has no taps).
 * With sleepStart == sleepEnd the window is the whole 24 h cycle from that minute.
 */
export function buildTimeline(taps: TapLike[], settings: SlotSettings, now: Ms): Timeline {
  const nowMs = toMs(now);
  if (Number.isNaN(nowMs)) throw new Error("Invalid instant");
  const tz = settings.timezone;
  const wake = parseHHMM(settings.sleepEnd);
  if (wake === null) throw new Error("Invalid sleep window (expected HH:MM)");

  const today = localDate(nowMs, tz);
  const day = nowMs >= localToUtc(today, wake, tz) ? today : addDays(today, -1);
  const cycleStart = localToUtc(day, wake, tz);
  const cycleEnd = localToUtc(addDays(day, 1), wake, tz);
  const awake = slotsBetween(cycleStart, cycleEnd, settings).filter((x) => !x.isSleep);
  const start = awake.length ? toMs(awake[0].start) : cycleStart;
  const end = awake.length ? toMs(awake[awake.length - 1].end) : cycleEnd;
  const until = Math.max(start, Math.min(end, nowMs));

  const inWindow = taps
    .map((t) => ({ at: toMs(t.at), kind: t.kind }))
    .filter((t) => t.at >= start && t.at <= until)
    .sort((a, b) => a.at - b.at);

  let longestGap: Timeline["longestGap"] = null;
  if (inWindow.length > 0) {
    const points = [start, ...inWindow.map((t) => t.at), until];
    let from = points[0];
    let to = points[0];
    for (let i = 1; i < points.length; i++) {
      if (points[i] - points[i - 1] > to - from) {
        from = points[i - 1];
        to = points[i];
      }
    }
    longestGap = { minutes: round1((to - from) / MINUTE), from: iso(from), to: iso(to) };
  }

  return {
    key: keyOf(day),
    start: iso(start),
    end: iso(end),
    now: iso(nowMs),
    taps: inWindow.map((t) => ({ at: iso(t.at), kind: t.kind })),
    longestGap,
  };
}
