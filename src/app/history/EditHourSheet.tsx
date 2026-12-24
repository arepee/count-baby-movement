"use client";

import { useRef, useState } from "react";
import { api, errorMessage } from "@/client/api";
import { formatSlotRange } from "@/client/format";
import type { Entry } from "@/client/types";
import { CountSteppers, type Counts } from "@/components/Stepper";
import { Button, Sheet, useConfirm } from "@/components/ui";

/**
 * Editing a past hour from History (ScreenEditHour): a sheet with Cancel / the slot / Save in its
 * top bar, three steppers, "Mark as not tracked" and "Delete entry" (confirmed in a dialog).
 */
export default function EditHourSheet({
  open,
  entry,
  dayLabel,
  tz,
  onClose,
  onUpdated,
  onDeleted,
}: {
  open: boolean;
  entry: Entry;
  /** "Today", "Yesterday", "Tue, Dec 22": read to screen readers with the slot. */
  dayLabel: string;
  tz: string;
  onClose: () => void;
  onUpdated: (e: Entry) => void;
  onDeleted: (id: number) => void;
}) {
  const [counts, setCounts] = useState<Counts>({
    kicks: entry.kicks,
    rolls: entry.rolls,
    other: entry.other,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const confirm = useConfirm();
  // While a confirmation is up, ignore the sheet's own Escape / scrim close (Escape reaches both).
  const confirming = useRef(false);

  const range = formatSlotRange({ start: entry.slotStart, end: entry.slotEnd, isSleep: entry.isSleep }, tz);
  const slotTitle = entry.isSleep ? `Night · ${range}` : range;
  const dirty =
    counts.kicks !== entry.kicks || counts.rolls !== entry.rolls || counts.other !== entry.other;

  const ask = async (opts: Parameters<typeof confirm>[0]) => {
    confirming.current = true;
    try {
      return await confirm(opts);
    } finally {
      confirming.current = false;
    }
  };

  const requestClose = async () => {
    if (busy || confirming.current) return;
    if (
      dirty &&
      !(await ask({
        message: "Your changes to this hour won't be saved.",
        confirmLabel: "Discard changes",
        cancelLabel: "Keep editing",
      }))
    ) {
      return;
    }
    onClose();
  };

  const patch = async (skipped: boolean) => {
    setBusy(true);
    setError(null);
    try {
      const body = skipped
        ? { kicks: 0, rolls: 0, other: 0, skipped: true }
        : { ...counts, skipped: false };
      const r = await api<{ entry: Entry }>(`/api/entries/${entry.id}`, { method: "PATCH", body });
      onUpdated(r.entry);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  const del = async () => {
    if (busy) return;
    const ok = await ask({
      message: `This removes the ${slotTitle} entry from ${relativeDay(dayLabel)}. If it's a recent hour, Log will ask for it again.`,
      confirmLabel: "Delete entry",
    });
    if (!ok) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/api/entries/${entry.id}`, { method: "DELETE" });
      onDeleted(entry.id);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={() => void requestClose()}
      className="history-sheet"
      title={
        <>
          <span className="sr-only">Edit {dayLabel}, </span>
          {slotTitle}
        </>
      }
    >
      <div className="history-sheet__bar">
        <button type="button" className="history-sheet__barbtn" disabled={busy} onClick={() => void requestClose()}>
          Cancel
        </button>
        <button
          type="button"
          className="history-sheet__barbtn history-sheet__barbtn--save"
          disabled={busy}
          onClick={() => void patch(false)}
        >
          Save
        </button>
      </div>

      {entry.skipped && (
        <p className="history-sheet__note">Marked as not tracked. Saving counts logs this hour again.</p>
      )}

      <div className="history-sheet__steppers">
        <CountSteppers counts={counts} onChange={setCounts} disabled={busy} />
      </div>

      <div className="history-sheet__actions">
        {!entry.skipped && (
          <Button variant="gray" block disabled={busy} onClick={() => void patch(true)}>
            Mark as not tracked
          </Button>
        )}
        <Button variant="destructive" block disabled={busy} onClick={() => void del()}>
          Delete entry
        </Button>
      </div>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </Sheet>
  );
}

/** "today" / "yesterday" read mid-sentence; dates stay as they are ("Tue, Dec 22"). */
function relativeDay(label: string): string {
  return label === "Today" || label === "Yesterday" ? label.toLowerCase() : label;
}
