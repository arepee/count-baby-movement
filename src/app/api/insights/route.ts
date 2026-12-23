import { getSettings, listEntries, publicSettings, tapsBetween } from "@/lib/db";
import { badRequest, handle, json } from "@/lib/http";
import { buildInsights, HISTORY_DAYS, MAX_DAYS, MIN_DAYS, DEFAULT_DAYS } from "@/lib/insights";
import { RANGE_LOOKBACK_DAYS } from "@/lib/insights-charts";
import type { InsightsResponse } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const DAY = 86_400_000;

export const GET = handle(async (req: Request) => {
  const raw = new URL(req.url).searchParams.get("days");
  let days = DEFAULT_DAYS;
  if (raw !== null && raw !== "") {
    const n = Number(raw);
    if (!Number.isInteger(n) || n < MIN_DAYS || n > MAX_DAYS) {
      return badRequest(`"days" must be an integer between ${MIN_DAYS} and ${MAX_DAYS}`);
    }
    days = n;
  }
  const now = new Date();
  const settings = await getSettings();
  // Today plus max(days, 8) - 1 previous local days are shown/needed (usualByNow looks back
  // 7 days), and the normal range needs the 14 days before the oldest shown day; 2 extra
  // days cover the night slot that starts the evening before the first day and any
  // UTC/local offset. Slots never exceed ~25h, so slot_start >= from is enough.
  const span = Math.max(days, HISTORY_DAYS + 1) + RANGE_LOOKBACK_DAYS + 2;
  // Taps: fastest-10 covers the shown days, the timeline at most yesterday's awake window.
  const tapSpan = days + 2;
  const [entries, taps] = await Promise.all([
    listEntries(new Date(now.getTime() - span * DAY)),
    tapsBetween(new Date(now.getTime() - tapSpan * DAY)),
  ]);
  return json<InsightsResponse>(buildInsights(entries, publicSettings(settings), now, days, taps));
});
