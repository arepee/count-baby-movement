import { sumTotals } from "@/client/format";
import type { Entry } from "@/client/types";

type Group = { key: string; items: Entry[] };

const MAX_DAYS = 14;

/**
 * Stacked bars of kicks / rolls / other per day, oldest on the left (`lk-bars`).
 * Kicks sit on top, then rolls, then other; the total is printed above every bar and the
 * legend is always shown, so the chart never relies on colour alone. Empty days keep a
 * 2px stub so the axis stays even. Styles live in src/app/history/history.css.
 */
export default function DailyChart({ groups }: { groups: Group[] }) {
  const days = groups
    .slice(0, MAX_DAYS)
    .map((g) => ({ key: g.key, ...sumTotals(g.items) }))
    .reverse();
  if (days.length === 0) return null;
  const max = Math.max(1, ...days.map((d) => d.kicks + d.rolls + d.other));

  return (
    <section className="lk-card lk-chartcard" aria-label="Movements per day">
      <div className="lk-legend" aria-hidden="true">
        <span><i className="lk-sw lk-kick" />Kicks</span>
        <span><i className="lk-sw lk-roll" />Rolls</span>
        <span><i className="lk-sw lk-other" />Other</span>
      </div>
      <div className="lk-bars" role="list">
        {days.map((d) => {
          const total = d.kicks + d.rolls + d.other;
          const day = Number(d.key.slice(8));
          return (
            <div
              key={d.key}
              className="lk-bars__col"
              role="listitem"
              aria-label={`${d.key}: ${d.kicks} kicks, ${d.rolls} rolls, ${d.other} other`}
            >
              <span className="lk-bars__total" aria-hidden="true">{total}</span>
              <div className="lk-bars__bar" style={{ height: `${(total / max) * 100}%` }} aria-hidden="true">
                <div className="lk-bars__seg lk-kick" style={{ flexGrow: d.kicks }} />
                <div className="lk-bars__seg lk-roll" style={{ flexGrow: d.rolls }} />
                <div className="lk-bars__seg lk-other" style={{ flexGrow: d.other }} />
              </div>
              <span className="lk-bars__label" aria-hidden="true">{day}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
