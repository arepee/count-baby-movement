import type { Counts } from "@/client/types";

/** The Kicks · Rolls · Other trio of big rounded numerals. */
export function Totals({ counts, label }: { counts: Counts; label?: string }) {
  return (
    <div className="lk-totals" role="group" aria-label={label}>
      <div>
        <div className="lk-totals__num">{counts.kicks}</div>
        <div className="lk-totals__label">Kicks</div>
      </div>
      <div>
        <div className="lk-totals__num">{counts.rolls}</div>
        <div className="lk-totals__label">Rolls</div>
      </div>
      <div>
        <div className="lk-totals__num">{counts.other}</div>
        <div className="lk-totals__label">Other</div>
      </div>
    </div>
  );
}

export default Totals;
