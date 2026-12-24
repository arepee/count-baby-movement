"use client";

import { useId, useState } from "react";
import { formatTime, tapKindLabel } from "@/client/format";
import type { Tap } from "@/client/types";
import { IconChevronRight } from "@/components/ui/icons";

/** Collapsible list of today's taps (newest first), collapsed by default. */
export default function TodayTaps({ taps, tz }: { taps: Tap[]; tz: string }) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  if (taps.length === 0) return null;

  return (
    <div className="lk-card">
      <button
        type="button"
        className="lk-collapse"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((v) => !v)}
      >
        <h2 className="lk-card__title">Today&apos;s taps</h2>
        <span className="lk-collapse__meta">
          {taps.length}
          <IconChevronRight className="lk-collapse__chev" size={18} />
        </span>
      </button>
      {open && (
        <ul className="lk-entries" id={listId}>
          {taps.map((t) => (
            <li key={t.id} className="lk-entry lk-entry--compact">
              <span className="tabular">{formatTime(t.at, tz)}</span>
              <span>{tapKindLabel(t.kind)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
