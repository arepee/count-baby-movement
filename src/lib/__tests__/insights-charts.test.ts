import { describe, expect, it } from "vitest";
import { buildInsights } from "../insights";
import { buildFastestTen, buildRange, buildTimeline, dayHours, percentile, tapsByDay } from "../insights-charts";
import { slotDayKey, slotsBetween } from "../slots";
import { addDays } from "../tz";
import type { DayStat, Entry, Settings, Slot, TapKind } from "../types";

const IST: Settings = {
  sleepStart: "23:30",
  sleepEnd: "07:30",
  timezone: "Asia/Kolkata",
  trackingStart: "2026-10-01T00:00:00.000Z",
  initialized: true,
  dueDate: null,
};
const NY: Settings = { ...IST, timezone: "America/New_York", trackingStart: "2026-01-01T00:00:00.000Z" };
// Thursday 26 Nov 2026, 14:30 IST. Wake 07:30 IST = 02:00Z, sleep 23:30 IST = 18:00Z.
const NOW = "2026-11-26T09:00:00.000Z";
const TODAY = "2026-11-26";

const MIN = 60_000;
const at = (base: string, minutes: number) => new Date(new Date(base).getTime() + minutes * MIN).toISOString();
let nextId = 1;
const tap = (iso: string, kind: TapKind = "kick") => ({ id: nextId++, at: iso, kind });

const pad = (n: number) => String(n).padStart(2, "0");
/** Key `n` days before `key`. */
function back(key: string, n: number): string {
  const [year, month, day] = key.split("-").map(Number);
  const d = addDays({ year, month, day }, -n);
  return `${d.year}-${pad(d.month)}-${pad(d.day)}`;
}
function stat(key: string, total: number, loggedHours = 24): DayStat {
  return { key, kicks: total, rolls: 0, other: 0, total, loggedHours, skippedHours: 0, night: null };
}

describe("percentile (linear interpolation, numpy default)", () => {
  it("interpolates between closest ranks regardless of input order", () => {
    expect(percentile([4, 1, 3, 2], 0.1)).toBeCloseTo(1.3, 10);
    expect(percentile([4, 1, 3, 2], 0.5)).toBeCloseTo(2.5, 10);
    expect(percentile([4, 1, 3, 2], 0.9)).toBeCloseTo(3.7, 10);
    expect(percentile([10, 20, 30, 40, 50], 0.5)).toBe(30);
    expect(percentile([10, 20, 30, 40, 50], 0)).toBe(10);
    expect(percentile([10, 20, 30, 40, 50], 1)).toBe(50);
    expect(percentile([7], 0.9)).toBe(7);
    expect(percentile([], 0.5)).toBe(null);
  });
  it("does not mutate its input", () => {
    const v = [3, 1, 2];
    percentile(v, 0.5);
    expect(v).toEqual([3, 1, 2]);
  });
});

describe("buildRange", () => {
  const yesterday = back(TODAY, 1);

  it("uses the 10th/50th/90th percentile of the previous 14 qualifying days, rounded to 1 dp", () => {
    // Days 1..14 before yesterday have totals 14..1 (so 1..14 overall).
    const stats = [stat(yesterday, 2)];
    for (let i = 1; i <= 14; i++) stats.push(stat(back(yesterday, i), i));
    const [r] = buildRange(stats, [yesterday], IST, TODAY);
    expect(r).toEqual({ key: yesterday, total: 2, low: 2.3, median: 7.5, high: 12.7, below: true });
  });

  it("looks back 14 calendar days only, strictly before the day", () => {
    const stats = [stat(yesterday, 100)];
    for (let i = 1; i <= 14; i++) stats.push(stat(back(yesterday, i), 10));
    stats.push(stat(back(yesterday, 15), 1000)); // outside the window
    const [r] = buildRange(stats, [yesterday], IST, TODAY);
    expect(r).toMatchObject({ low: 10, median: 10, high: 10, total: 100, below: false });
  });

  it("is null with fewer than 5 qualifying previous days", () => {
    const stats = [stat(yesterday, 3)];
    for (let i = 1; i <= 4; i++) stats.push(stat(back(yesterday, i), 20));
    const [r] = buildRange(stats, [yesterday], IST, TODAY);
    expect(r).toEqual({ key: yesterday, total: 3, low: null, median: null, high: null, below: false });
    // A fifth day makes it count.
    stats.push(stat(back(yesterday, 5), 20));
    expect(buildRange(stats, [yesterday], IST, TODAY)[0]).toMatchObject({ low: 20, median: 20, high: 20, below: true });
  });

  it("excludes today (partial) and poorly logged days, both as totals and from the window", () => {
    const stats = [stat(TODAY, 50), stat(yesterday, 40, 11.99)];
    for (let i = 2; i <= 6; i++) stats.push(stat(back(TODAY, i), 20));
    stats.push(stat(back(TODAY, 7), 999, 6)); // < 50% logged: never qualifies
    const r = buildRange(stats, [TODAY, yesterday], IST, TODAY);
    expect(r[0]).toMatchObject({ key: TODAY, total: null, below: false });
    // Today's window: yesterday (poor) excluded, days 2..6 qualify (5 days), day 7 excluded.
    expect(r[0]).toMatchObject({ low: 20, median: 20, high: 20 });
    // Yesterday's own total is null: < 50% of 24 h logged.
    expect(r[1]).toMatchObject({ key: yesterday, total: null, low: 20, below: false });
    // Exactly 50% logged qualifies.
    expect(buildRange([stat(yesterday, 5, 12)], [yesterday], IST, TODAY)[0].total).toBe(5);
  });

  it("days absent from stats (before tracking start / no data) don't qualify", () => {
    const stats = [stat(yesterday, 1), stat(back(yesterday, 1), 5), stat(back(yesterday, 2), 5)];
    expect(buildRange(stats, [yesterday], IST, TODAY)[0].low).toBe(null);
  });

  it("uses the real length of a DST day for the 50% rule (America/New_York)", () => {
    expect(dayHours("2026-11-01", NY)).toBe(25); // fall back: 9 h night
    expect(dayHours("2026-03-08", NY)).toBe(23); // spring forward: 7 h night
    const today = "2026-11-05";
    expect(buildRange([stat("2026-11-01", 9, 12)], ["2026-11-01"], NY, today)[0].total).toBe(null);
    expect(buildRange([stat("2026-11-01", 9, 12.5)], ["2026-11-01"], NY, today)[0].total).toBe(9);
    expect(buildRange([stat("2026-03-08", 9, 11.5)], ["2026-03-08"], NY, today)[0].total).toBe(9);
  });
});

describe("buildFastestTen", () => {
  it("exactly 10 taps: the stretch from the first to the tenth", () => {
    const taps = Array.from({ length: 10 }, (_, i) => tap(at("2026-11-26T04:00:00.000Z", i * 5)));
    const [r] = buildFastestTen(taps, IST, [TODAY]);
    expect(r).toEqual({
      key: TODAY,
      minutes: 45,
      from: "2026-11-26T04:00:00.000Z",
      to: "2026-11-26T04:45:00.000Z",
      taps: 10,
    });
  });

  it("fewer than 10 taps: null minutes but the tap count", () => {
    const taps = Array.from({ length: 9 }, (_, i) => tap(at("2026-11-26T04:00:00.000Z", i)));
    expect(buildFastestTen(taps, IST, [TODAY])[0]).toEqual({ key: TODAY, minutes: null, from: null, to: null, taps: 9 });
    expect(buildFastestTen([], IST, [TODAY])[0]).toEqual({ key: TODAY, minutes: null, from: null, to: null, taps: 0 });
  });

  it("slides over unsorted taps and finds the tightest window, 1 decimal", () => {
    const sparse = Array.from({ length: 6 }, (_, i) => tap(at("2026-11-26T02:30:00.000Z", i * 30)));
    const burst = Array.from({ length: 10 }, (_, i) => tap(at("2026-11-26T08:00:00.000Z", i * 0.5))); // 30 s apart
    const late = Array.from({ length: 4 }, (_, i) => tap(at("2026-11-26T12:00:00.000Z", i * 20)));
    const all = [...late, ...burst, ...sparse].reverse();
    const [r] = buildFastestTen(all, IST, [TODAY]);
    expect(r).toMatchObject({ minutes: 4.5, from: "2026-11-26T08:00:00.000Z", to: "2026-11-26T08:04:30.000Z", taps: 20 });
  });

  it("attributes night taps to the day the night ends and returns days in the given order", () => {
    const wedEvening = tap("2026-11-25T17:30:00.000Z"); // Wed 23:00 IST: awake slot 22:30 → Wed
    const night = tap("2026-11-25T20:00:00.000Z"); // Thu 01:30 IST: night → Thu
    const thuMorning = tap("2026-11-26T02:00:00.000Z"); // Thu 07:30 IST → Thu
    const outside = tap("2026-11-20T05:00:00.000Z"); // not among the keys → ignored
    const r = buildFastestTen([wedEvening, night, thuMorning, outside], IST, [TODAY, "2026-11-25"]);
    expect(r.map((d) => [d.key, d.taps])).toEqual([
      [TODAY, 2],
      ["2026-11-25", 1],
    ]);
  });

  it("tapsByDay works with no sleep window and with a window not crossing midnight", () => {
    const noSleep = { ...IST, sleepStart: "07:30", sleepEnd: "07:30" };
    // Thu 03:00 IST is in the hourly slot 02:30 that starts on Thu.
    const g = tapsByDay([tap("2026-11-25T21:30:00.000Z")], [TODAY, "2026-11-25"], noSleep);
    expect(g.get(TODAY)!.length).toBe(1);
    const lateSleep = { ...IST, sleepStart: "00:30", sleepEnd: "08:00" };
    // Fri 00:15 IST: awake slot 00:00–00:30 starts on Fri → Fri. Fri 02:00 IST: night ending Fri 08:00 → Fri.
    const g2 = tapsByDay(
      [tap("2026-11-26T18:45:00.000Z"), tap("2026-11-26T20:30:00.000Z"), tap("2026-11-26T18:15:00.000Z")],
      [TODAY, "2026-11-27"],
      lateSleep,
    );
    expect(g2.get("2026-11-27")!.length).toBe(2);
    expect(g2.get(TODAY)!.map((t) => t.at)).toEqual(["2026-11-26T18:15:00.000Z"]); // Thu 23:45 IST
  });

  it("attributes the repeated hour on a fall-back day (America/New_York)", () => {
    // Sun 1 Nov 2026: 01:30 EDT (05:30Z) and 01:30 EST (06:30Z) are both in the night ending Sun 07:30 EST.
    const taps = [tap("2026-11-01T05:30:00.000Z"), tap("2026-11-01T06:30:00.000Z"), tap("2026-11-01T03:00:00.000Z")];
    const r = buildFastestTen(taps, NY, ["2026-11-01", "2026-10-31"]);
    expect(r.map((d) => d.taps)).toEqual([2, 1]); // 03:00Z = Sat 23:00 EDT → Sat
  });
});

describe("buildTimeline", () => {
  it("shows today's awake window after wake, with taps oldest first", () => {
    const taps = [tap("2026-11-26T06:00:00.000Z", "roll"), tap("2026-11-26T03:00:00.000Z"), tap("2026-11-26T08:00:00.000Z", "other")];
    const t = buildTimeline(taps, IST, NOW);
    expect(t).toMatchObject({
      key: TODAY,
      start: "2026-11-26T02:00:00.000Z",
      end: "2026-11-26T18:00:00.000Z",
      now: NOW,
    });
    expect(t.taps).toEqual([
      { at: "2026-11-26T03:00:00.000Z", kind: "kick" },
      { at: "2026-11-26T06:00:00.000Z", kind: "roll" },
      { at: "2026-11-26T08:00:00.000Z", kind: "other" },
    ]);
    expect(t.longestGap).toEqual({ minutes: 180, from: "2026-11-26T03:00:00.000Z", to: "2026-11-26T06:00:00.000Z" });
  });

  it("before today's wake time shows yesterday's whole awake window", () => {
    const now = "2026-11-26T01:00:00.000Z"; // Thu 06:30 IST
    const taps = [
      tap("2026-11-25T10:00:00.000Z"),
      tap("2026-11-25T20:00:00.000Z"), // in the night → outside the awake window
    ];
    const t = buildTimeline(taps, IST, now);
    expect(t).toMatchObject({ key: "2026-11-25", start: "2026-11-25T02:00:00.000Z", end: "2026-11-25T18:00:00.000Z" });
    expect(t.taps.map((x) => x.at)).toEqual(["2026-11-25T10:00:00.000Z"]);
    // Gap clipped to the window end (sleep start), not now.
    expect(t.longestGap).toEqual({ minutes: 480, from: "2026-11-25T02:00:00.000Z", to: "2026-11-25T10:00:00.000Z" });
  });

  it("longest gap at the start, middle and end (clipped to now)", () => {
    const start = buildTimeline([tap("2026-11-26T08:00:00.000Z"), tap("2026-11-26T08:30:00.000Z")], IST, NOW);
    expect(start.longestGap).toEqual({ minutes: 360, from: "2026-11-26T02:00:00.000Z", to: "2026-11-26T08:00:00.000Z" });

    const mid = buildTimeline(
      ["02:10", "02:20", "06:20", "08:50"].map((h) => tap(`2026-11-26T${h}:00.000Z`)),
      IST,
      NOW,
    );
    expect(mid.longestGap).toEqual({ minutes: 240, from: "2026-11-26T02:20:00.000Z", to: "2026-11-26T06:20:00.000Z" });

    const end = buildTimeline([tap("2026-11-26T02:05:00.000Z"), tap("2026-11-26T02:30:00.000Z")], IST, NOW);
    expect(end.longestGap).toEqual({ minutes: 390, from: "2026-11-26T02:30:00.000Z", to: NOW });
  });

  it("no taps in the window → empty list and null gap; endpoints are inclusive", () => {
    const t = buildTimeline([tap("2026-11-25T10:00:00.000Z"), tap("2026-11-26T01:59:00.000Z")], IST, NOW);
    expect(t.taps).toEqual([]);
    expect(t.longestGap).toBe(null);
    const edge = buildTimeline([tap("2026-11-26T02:00:00.000Z"), tap(NOW)], IST, NOW);
    expect(edge.taps).toHaveLength(2);
    expect(edge.longestGap).toEqual({ minutes: 420, from: "2026-11-26T02:00:00.000Z", to: NOW });
  });

  it("rounds the gap to 1 decimal", () => {
    const t = buildTimeline([tap("2026-11-26T02:00:00.000Z"), tap("2026-11-26T08:59:30.000Z")], IST, NOW);
    expect(t.longestGap).toEqual({ minutes: 419.5, from: "2026-11-26T02:00:00.000Z", to: "2026-11-26T08:59:30.000Z" });
  });

  it("no sleep window: the whole 24 h cycle from the wake minute", () => {
    const s = { ...IST, sleepStart: "07:30", sleepEnd: "07:30" };
    expect(buildTimeline([], s, NOW)).toMatchObject({
      key: TODAY,
      start: "2026-11-26T02:00:00.000Z",
      end: "2026-11-27T02:00:00.000Z",
    });
    expect(buildTimeline([], s, "2026-11-26T01:59:00.000Z").key).toBe("2026-11-25");
  });

  it("sleep window not crossing midnight: the awake window runs past midnight", () => {
    const s = { ...IST, sleepStart: "00:30", sleepEnd: "08:00" };
    const now = "2026-11-26T18:45:00.000Z"; // Fri 00:15 IST, before Fri's wake → Thursday
    const t = buildTimeline([tap("2026-11-26T18:40:00.000Z")], s, now);
    expect(t).toMatchObject({ key: TODAY, start: "2026-11-26T02:30:00.000Z", end: "2026-11-26T19:00:00.000Z" });
    expect(t.longestGap).toEqual({ minutes: 970, from: "2026-11-26T02:30:00.000Z", to: "2026-11-26T18:40:00.000Z" });
  });

  it("DST days in America/New_York use local wake and sleep times", () => {
    const fall = buildTimeline([], NY, "2026-11-01T17:00:00.000Z"); // Sun 12:00 EST
    expect(fall).toMatchObject({ key: "2026-11-01", start: "2026-11-01T12:30:00.000Z", end: "2026-11-02T04:30:00.000Z" });
    const spring = buildTimeline([], NY, "2026-03-08T16:00:00.000Z"); // Sun 12:00 EDT
    expect(spring).toMatchObject({ key: "2026-03-08", start: "2026-03-08T11:30:00.000Z", end: "2026-03-09T03:30:00.000Z" });
    // 07:00 EST on Sun 1 Nov is before wake → Saturday (EDT) window.
    const early = buildTimeline([], NY, "2026-11-01T12:00:00.000Z");
    expect(early).toMatchObject({ key: "2026-10-31", start: "2026-10-31T11:30:00.000Z", end: "2026-11-01T03:30:00.000Z" });
  });
});

describe("buildInsights: v4 fields", () => {
  function entry(slot: Slot, k: number): Entry {
    return {
      id: nextId++,
      slotStart: slot.start,
      slotEnd: slot.end,
      isSleep: slot.isSleep,
      kicks: k,
      rolls: 0,
      other: 0,
      skipped: false,
      createdAt: slot.end,
      updatedAt: slot.end,
    };
  }

  it("range and fastestTen cover the same days as `days`, using 14 days before the oldest shown", () => {
    // Every ended slot logged with 1 kick: 17 per complete day (16 awake + night).
    // 1 Oct–19 Nov are out of the shown window (days=7 → 20..26 Nov) but feed the range.
    const entries = slotsBetween("2026-11-01T00:00:00.000Z", NOW, IST)
      .filter((s) => new Date(s.end).getTime() <= new Date(NOW).getTime())
      .filter((s) => slotDayKey(s, IST.timezone) >= "2026-11-06")
      .map((s) => entry(s, 1));
    const taps = Array.from({ length: 12 }, (_, i) => tap(at("2026-11-26T03:00:00.000Z", i * 2)));
    const r = buildInsights(entries, IST, NOW, 7, taps);

    expect(r.range.map((d) => d.key)).toEqual(r.days.map((d) => d.key));
    expect(r.fastestTen.map((d) => d.key)).toEqual(r.days.map((d) => d.key));
    expect(r.range[0]).toMatchObject({ key: TODAY, total: null, low: 17, median: 17, high: 17, below: false });
    // 20 Nov: previous 14 days are 6..19 Nov, all complete.
    expect(r.range[6]).toMatchObject({ key: "2026-11-20", total: 17, low: 17 });
    expect(r.fastestTen[0]).toMatchObject({ key: TODAY, minutes: 18, taps: 12 });
    expect(r.fastestTen[1]).toMatchObject({ minutes: null, taps: 0 });
    expect(r.timeline.key).toBe(TODAY);
    expect(r.timeline.taps).toHaveLength(12);
    expect(r.timeline.longestGap).toEqual({ minutes: 338, from: "2026-11-26T03:22:00.000Z", to: NOW });
  });

  it("only 4 well-logged previous days → building (nulls)", () => {
    const entries = slotsBetween("2026-11-20T00:00:00.000Z", NOW, IST)
      .filter((s) => new Date(s.end).getTime() <= new Date(NOW).getTime())
      .filter((s) => slotDayKey(s, IST.timezone) >= "2026-11-22")
      .map((s) => entry(s, 2));
    const r = buildInsights(entries, IST, NOW, 7, []);
    expect(r.range[0]).toMatchObject({ total: null, low: null, median: null, high: null });
    expect(r.range[1]).toMatchObject({ key: "2026-11-25", total: 34, low: null });
    expect(r.range.find((d) => d.key === "2026-11-21")).toMatchObject({ total: null });
  });
});
