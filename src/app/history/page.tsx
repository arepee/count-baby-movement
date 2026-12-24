"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, errorMessage } from "@/client/api";
import { entryDayKey, formatDayHeading, formatTime, groupByDay, sumTotals } from "@/client/format";
import type { Entry, Settings } from "@/client/types";
import DailyChart from "@/components/DailyChart";
import EntryCounts from "@/components/EntryCounts";
import { Button, Card } from "@/components/ui";
import { IconChevronRight, IconShare } from "@/components/ui/icons";
import { NavBar, NavBarIconButton } from "@/components/ui/NavBar";
import EditHourSheet from "./EditHourSheet";
import "./history.css";

const PAGE_DAYS = 14;
const DAY_MS = 86_400_000;

function sortNewestFirst(list: Entry[]): Entry[] {
  return [...list].sort((a, b) => (a.slotStart < b.slotStart ? 1 : a.slotStart > b.slotStart ? -1 : 0));
}

export default function HistoryPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [oldest, setOldest] = useState<number | null>(null); // ms; `from` of the oldest loaded page
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The hour being edited. Kept after the sheet closes so it can animate out with its content;
  // `nonce` gives each opening a fresh sheet (counts reset to the entry's).
  const [edit, setEdit] = useState<{ entry: Entry; nonce: number } | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const loadRange = useCallback(async (fromMs: number, toMs: number) => {
    setLoading(true);
    setError(null);
    try {
      const q = new URLSearchParams({
        from: new Date(fromMs).toISOString(),
        to: new Date(toMs).toISOString(),
      });
      const r = await api<{ entries: Entry[] }>(`/api/entries?${q}`);
      setEntries((prev) => {
        const byId = new Map(prev.map((e) => [e.id, e]));
        for (const e of r.entries) byId.set(e.id, e);
        return sortNewestFirst([...byId.values()]);
      });
      setOldest(fromMs);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const r = await api<{ settings: Settings }>("/api/settings");
        setSettings(r.settings);
      } catch (e) {
        setError(errorMessage(e));
        return;
      }
      // Pad `to` so slots ending right now are included.
      const to = Date.now() + DAY_MS;
      await loadRange(to - (PAGE_DAYS + 1) * DAY_MS, to);
    })();
  }, [loadRange]);

  const tz = settings?.timezone ?? "UTC";
  const trackingStartMs = settings ? new Date(settings.trackingStart).getTime() : 0;
  const hasMore = oldest !== null && oldest > trackingStartMs - DAY_MS;
  const groups = settings ? groupByDay(entries, tz) : [];

  const loadMore = useCallback(() => {
    if (oldest === null || loading) return;
    void loadRange(oldest - PAGE_DAYS * DAY_MS, oldest);
  }, [oldest, loading, loadRange]);

  // More days load as the list nears its end (the button below stays as a fallback).
  // Not after an error, so a failing request doesn't retry in a loop.
  const autoLoad = settings != null && hasMore && !loading && !error;
  useEffect(() => {
    const el = sentinelRef.current;
    if (!autoLoad || !el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (obs) => {
        if (obs.some((o) => o.isIntersecting)) loadMore();
      },
      { rootMargin: "0px 0px 400px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [autoLoad, loadMore]);

  const openEdit = (entry: Entry) => {
    setEdit((prev) => ({ entry, nonce: (prev?.nonce ?? 0) + 1 }));
    setSheetOpen(true);
  };
  const closeEdit = () => setSheetOpen(false);
  const onUpdated = (e: Entry) => {
    setEntries((prev) => prev.map((x) => (x.id === e.id ? e : x)));
    setSheetOpen(false);
  };
  const onDeleted = (id: number) => {
    setEntries((prev) => prev.filter((x) => x.id !== id));
    setSheetOpen(false);
  };

  return (
    <>
      <NavBar
        title="History"
        action={
          <NavBarIconButton label="Export CSV" href="/api/export.csv" download icon={<IconShare />} />
        }
      />

      {!settings && !error && <p className="muted">Loading…</p>}
      {settings && !loading && entries.length === 0 && !error && (
        <Card className="history-empty">
          <p className="muted">No entries yet. Logged hours will show up here, grouped by day.</p>
        </Card>
      )}

      <DailyChart groups={groups} />

      {groups.map((g) => {
        const t = sumTotals(g.items);
        return (
          <Card
            key={g.key}
            className="history-day"
            title={formatDayHeading(g.key, tz)}
            headerRight={
              <span className="history-day__totals">
                <span aria-hidden="true">
                  K {t.kicks} · R {t.rolls} · O {t.other}
                </span>
                <span className="sr-only">
                  Day total: {t.kicks} kicks, {t.rolls} rolls, {t.other} other
                </span>
              </span>
            }
          >
            <ul className="lk-entries">
              {g.items.map((e) => (
                <li key={e.id}>
                  <button
                    type="button"
                    className="lk-entry history-entry"
                    aria-haspopup="dialog"
                    onClick={() => openEdit(e)}
                  >
                    <span className="lk-entry__time">
                      {e.isSleep && <span className="nowrap">Night ·</span>}
                      {e.isSleep ? " " : ""}
                      <SlotRange start={e.slotStart} end={e.slotEnd} tz={tz} />
                    </span>
                    <EntryCounts entry={e} />
                    <IconChevronRight className="lk-listrow__chev" size={18} />
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        );
      })}

      {error && <p className="error">{error}</p>}

      {settings && hasMore && (
        <div ref={sentinelRef} className="history-more">
          <Button variant="gray" block disabled={loading} onClick={loadMore}>
            {loading ? "Loading…" : "Load more"}
          </Button>
        </div>
      )}

      {edit && (
        <EditHourSheet
          key={edit.nonce}
          open={sheetOpen}
          entry={edit.entry}
          dayLabel={formatDayHeading(entryDayKey(edit.entry, tz), tz)}
          tz={tz}
          onClose={closeEdit}
          onUpdated={onUpdated}
          onDeleted={onDeleted}
        />
      )}
    </>
  );
}

/** "11:30 PM – 7:30 AM", wrapping (if at all) only after the dash. */
function SlotRange({ start, end, tz }: { start: string; end: string; tz: string }) {
  return (
    <>
      <span className="nowrap">{formatTime(start, tz)} –</span>{" "}
      <span className="nowrap">{formatTime(end, tz)}</span>
    </>
  );
}
