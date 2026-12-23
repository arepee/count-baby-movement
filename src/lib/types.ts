// Shared types (contract in docs/SPEC.md). Safe to import from client and server.

export type Entry = {
  id: number;
  slotStart: string; // ISO UTC
  slotEnd: string; // ISO UTC
  isSleep: boolean;
  kicks: number; // >= 0 int
  rolls: number;
  other: number;
  skipped: boolean;
  createdAt: string;
  updatedAt: string;
};

export type Slot = { start: string; end: string; isSleep: boolean };

export type Settings = {
  sleepStart: string; // "HH:MM"
  sleepEnd: string; // "HH:MM"
  timezone: string; // IANA, e.g. "Asia/Kolkata"
  trackingStart: string; // ISO; pending slots start at the slot containing this
  initialized: boolean; // false until POST /api/setup has run (first launch on the device)
  dueDate: string | null; // "YYYY-MM-DD" or null when not set
};

/**
 * Settings fields a client may change (PUT /api/settings). `dueDate` is optional:
 * omitted = unchanged, null = clear, "YYYY-MM-DD" = set.
 */
export type SettingsInput = Pick<Settings, "sleepStart" | "sleepEnd" | "timezone"> & {
  dueDate?: string | null;
};

/** POST /api/entries body. Counts may be omitted when skipped=true. */
export type EntryInput = {
  slotStart: string;
  kicks: number;
  rolls: number;
  other: number;
  skipped?: boolean;
};

/** PATCH /api/entries/:id body. */
export type EntryUpdate = Omit<EntryInput, "slotStart">;

/** Live taps (v3): one tap = one movement recorded the moment it happened (a draft). */
export type TapKind = "kick" | "roll" | "other";
export type Tap = { id: number; at: string; kind: TapKind }; // at: ISO UTC (server time)
export type Counts = { kicks: number; rolls: number; other: number };

/** POST /api/taps body. */
export type TapInput = { kind: TapKind };
/** POST /api/taps response. `live` = counts for the in-progress slot after the tap. */
export type TapResponse = { tap: Tap; live: Counts };
/** DELETE /api/taps/:id response (undo). */
export type TapDeleteResponse = { ok: true; live: Counts };

export type StateResponse = {
  now: string;
  settings: Settings;
  pending: Slot[]; // oldest first, max 72
  current: Slot; // slot containing now (in progress)
  recent: Entry[]; // last 7 days, newest first
  live: Counts; // taps inside `current` (zeros if that slot already has an entry)
  lastTap: Tap | null; // most recent tap overall
  todayTaps: Tap[]; // taps since local midnight (settings tz), newest first, max 200; excludes taps in hours that already have an entry
  prefill: Record<string, Counts>; // keyed by pending slot `start` (same string); only slots with >= 1 tap
};

/** Per-day aggregate for Insights (day keys follow slotDayKey()). */
export type DayStat = {
  key: string; // "YYYY-MM-DD"
  kicks: number;
  rolls: number;
  other: number;
  total: number;
  loggedHours: number; // hours covered by non-skipped entries (night counts its real length)
  skippedHours: number;
  night: number | null; // total of the night slot counted on this day (null if none/skipped)
};

export type InsightsResponse = {
  now: string;
  settings: Settings;
  pregnancy: { week: number; day: number } | null;
  today: DayStat & {
    usualByNow: number | null; // mean total over the previous 7 days up to the same local time; null if < 3 qualifying days
    usualDays: number; // how many days went into usualByNow
    lowerThanUsual: boolean; // usualByNow >= 10 && total < 0.5 * usualByNow && >= 50% of today's hours logged
  };
  days: DayStat[]; // last `days` days, newest first, including today; days before tracking start omitted
  // Last 7 days newest first; cells[h] by local START hour. future[h] = true when that
  // awake slot of the day hasn't ended yet (in-progress included; only ever on today's row).
  grid: { key: string; cells: (number | null)[]; future: boolean[]; nightFuture: boolean; night: number | null }[];
  hourAvg: (number | null)[]; // 24 values: mean of non-null grid cells per hour
  weeks: { label: string; week: number | null; startKey: string; endKey: string; avgPerDay: number; days: number }[]; // newest first
  range: RangeDay[]; // same days as `days`, newest first
  fastestTen: FastestTen[]; // same days as `days`, newest first
  timeline: Timeline;
};

/** Insights charts (v4): one day of "her normal range". Day keys follow slotDayKey(). */
export type RangeDay = {
  key: string; // "YYYY-MM-DD", same day rule as DayStat
  total: number | null; // null when the day is partial (today) or < 50% of its hours logged
  low: number | null; // her usual range for this day: 10th percentile of the qualifying days among the previous 14
  median: number | null; //   (qualifying = complete, >= 50% logged, on/after tracking start; strictly before this day)
  high: number | null; //   90th percentile; all three null when fewer than 5 qualifying previous days
  below: boolean; // total !== null && low !== null && total < low
};

/** Insights charts (v4): shortest stretch containing 10 taps on a day. */
export type FastestTen = {
  key: string;
  minutes: number | null; // min over i of tap[i+9].at - tap[i].at, 1 decimal; null if < 10 taps
  from: string | null; // ISO start of that stretch
  to: string | null; // ISO end
  taps: number; // taps that day (all taps, incl. those in saved hours)
};

/** Insights charts (v4): taps across the awake window of today (or yesterday before today's wake time). */
export type Timeline = {
  key: string; // the day shown: today; but before today's wake time, yesterday
  start: string; // ISO start of that day's awake window (first awake slot start, current settings)
  end: string; // ISO end of the awake window (sleep start)
  now: string;
  taps: { at: string; kind: TapKind }[]; // taps inside [start, min(end, now)], oldest first
  // Longest stretch with no tap inside [start, min(end, now)] (start→first tap, between taps,
  // last tap→min(end, now)); null when there are no taps in the window.
  longestGap: { minutes: number; from: string; to: string } | null;
};

export type EntryResponse = { entry: Entry };
export type EntriesResponse = { entries: Entry[] };
export type SettingsResponse = { settings: Settings };
export type OkResponse = { ok: true };
export type ErrorResponse = { error: string };
export type PushTestResponse = { sent: number; failed: number; removed: number };
export type CronResponse = {
  notified: boolean;
  reason: string;
  pending: number;
  sent?: number;
  failed?: number;
  removed?: number;
  error?: string;
};

/** POST /api/setup body (first-run setup and "Restart tracking from now"). */
export type SetupInput = { timezone: string };

export type PushPayload = { title: string; body: string; url: string; tag: string };
