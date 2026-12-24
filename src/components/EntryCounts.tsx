import type { Entry } from "@/client/types";

/** Right side of an entry row: "6 K · 1 R · 0 O" (numbers bold), or an outlined "Not tracked" tag (a skipped hour). */
export default function EntryCounts({ entry }: { entry: Entry }) {
  if (entry.skipped) return <span className="lk-tag">Not tracked</span>;
  return (
    <span className="lk-entry__counts">
      <span aria-hidden="true">
        <b>{entry.kicks}</b> K · <b>{entry.rolls}</b> R · <b>{entry.other}</b> O
      </span>
      <span className="sr-only">
        {entry.kicks} kicks, {entry.rolls} rolls, {entry.other} other
      </span>
    </span>
  );
}
