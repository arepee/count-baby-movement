"use client";

import {
  flagLowDays,
  formatPregnancy,
  keyLong,
  keyCompact,
  keyShort,
  LOW_MIN_BASELINE_DAYS,
  round1,
} from "@/client/insights";
import { useInsights } from "@/client/useInsights";
import ActivityGrid from "@/components/ActivityGrid";
import NormalRange from "@/components/NormalRange";
import { NavBar, NavBarTextButton } from "@/components/ui/NavBar";
import "../insights.css";
import "./summary.css";

export default function DoctorSummaryPage() {
  const { data, error } = useInsights(28);

  const days = data
    ? [...data.days].sort((a, b) => (a.key < b.key ? -1 : 1))
    : [];
  const low = data
    ? flagLowDays(data.days, data.today.key)
    : new Map<string, number>();
  const weeks = data ? data.weeks.filter((w) => w.days > 0) : [];
  const fastest = new Map<string, number | null>(
    (data?.fastestTen ?? []).map((f) => [f.key, f.minutes]),
  );
  const generated = data ? keyLong(data.today.key) : "";

  return (
    <>
      <NavBar
        title="Doctor summary"
        back={{ href: "/insights", label: "Insights" }}
        action={
          <NavBarTextButton
            label="Print"
            onClick={() => window.print()}
            disabled={!data}
          />
        }
      />
      <div className="summary">
        <h2 className="sum-title">Fetal movement summary</h2>

        {error && <p className="error">{error}</p>}
        {!data && !error && <p className="muted">Loading…</p>}

        {data && (
          <>
            <section
              className="lk-card sum-section sum-head"
              aria-label="About this summary"
            >
              <dl className="sum-meta">
                <div>
                  <dt>Period</dt>
                  <dd>
                    {days.length
                      ? `${keyLong(days[0].key)} – ${keyLong(days[days.length - 1].key)} (${days.length} day${days.length === 1 ? "" : "s"})`
                      : "No data"}
                  </dd>
                </div>
                <div>
                  <dt>Due date</dt>
                  <dd>
                    {data.settings.dueDate
                      ? keyLong(data.settings.dueDate)
                      : "Not set"}
                  </dd>
                </div>
                {data.pregnancy && (
                  <div>
                    <dt>Pregnancy</dt>
                    <dd>{formatPregnancy(data.pregnancy)}</dd>
                  </div>
                )}
                <div>
                  <dt>Generated</dt>
                  <dd>{generated}</dd>
                </div>
              </dl>
              <p className="muted small">
                Movements are logged per waking hour (kicks, rolls, other); the
                night is one entry, counted on the day it ends. Today is still
                in progress. &ldquo;Fastest 10&rdquo; = shortest time, in
                minutes, in which 10 movements were tapped that day (all taps
                counted).
              </p>
            </section>

            <section className="lk-card sum-section">
              <h2>Daily totals</h2>
              {days.length === 0 ? (
                <p className="muted">No days logged yet.</p>
              ) : (
                <div className="table-wrap">
                  <table className="sum-table sum-table--daily">
                    <thead>
                      <tr>
                        <th scope="col">Date</th>
                        <th scope="col">Kicks</th>
                        <th scope="col">Rolls</th>
                        <th scope="col">Other</th>
                        <th scope="col">Total</th>
                        <th scope="col">Night</th>
                        <th scope="col" title="Hours logged">
                          Log h
                        </th>
                        <th scope="col" title="Hours skipped (not tracked)">
                          Skip h
                        </th>
                        <th
                          scope="col"
                          className="fast-col"
                          title="Shortest time in which 10 movements were tapped, in minutes"
                        >
                          Fastest 10
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {days.map((d) => {
                        const isLow = low.has(d.key);
                        return (
                          <tr key={d.key} className={isLow ? "low" : undefined}>
                            <th scope="row">
                              <span className="d-long">{keyShort(d.key)}</span>
                              <span className="d-short">
                                {keyCompact(d.key)}
                              </span>
                              {d.key === data.today.key && (
                                <span className="d-note"> (today)</span>
                              )}
                              {isLow && (
                                <span className="d-note low-mark"> ▲ low</span>
                              )}
                            </th>
                            <td>{d.kicks}</td>
                            <td>{d.rolls}</td>
                            <td>{d.other}</td>
                            <td>
                              <b>{d.total}</b>
                            </td>
                            <td>{d.night ?? "–"}</td>
                            <td>{round1(d.loggedHours)}</td>
                            <td>{round1(d.skippedHours)}</td>
                            <td>
                              {fastest.get(d.key) != null
                                ? round1(fastest.get(d.key) as number)
                                : "–"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="lk-card sum-section">
              <h2>Flagged low days</h2>
              <p className="muted small">
                Day total below 50% of the average of the previous 7 days with
                data (needs at least {LOW_MIN_BASELINE_DAYS} such days; today is
                not flagged).
              </p>
              {low.size === 0 ? (
                <p>None.</p>
              ) : (
                <ul className="sum-list">
                  {days
                    .filter((d) => low.has(d.key))
                    .map((d) => (
                      <li key={d.key}>
                        {keyShort(d.key)}: <b>{d.total}</b> movements (previous
                        average {round1(low.get(d.key) ?? 0)}),{" "}
                        {round1(d.loggedHours)} h logged
                      </li>
                    ))}
                </ul>
              )}
            </section>

            <section className="lk-card sum-section">
              <h2>Weekly averages</h2>
              {weeks.length === 0 ? (
                <p className="muted">No data.</p>
              ) : (
                <div className="table-wrap">
                  <table className="sum-table">
                    <thead>
                      <tr>
                        <th scope="col">Week</th>
                        <th scope="col" className="left">
                          Dates
                        </th>
                        <th scope="col">Days logged</th>
                        <th scope="col">Avg / day</th>
                      </tr>
                    </thead>
                    <tbody>
                      {weeks.map((w) => (
                        <tr key={w.startKey}>
                          <th scope="row">{w.label}</th>
                          <td className="left">
                            <span className="d-long">
                              {keyShort(w.startKey)} – {keyShort(w.endKey)}
                            </span>
                            <span className="d-short">
                              {keyCompact(w.startKey)} – {keyCompact(w.endKey)}
                            </span>
                          </td>
                          <td>{w.days}</td>
                          <td>
                            <b>{round1(w.avgPerDay)}</b>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Range chart + hourly grid stay together on one printed page. */}
            <div className="sum-pair">
              <section className="lk-card sum-section keep">
                <h2>Her normal range</h2>
                <p className="muted small">
                  Daily totals of well-logged, complete days (line; gaps = day
                  not well logged). Shaded band = her usual range (middle 80% of
                  the previous 2 weeks); thin line = median; hollow dark points
                  = days below the band.
                </p>
                <NormalRange range={data.range} detailed />
              </section>

              <section className="lk-card sum-section keep">
                <h2>Hourly pattern, last 7 days</h2>
                <p className="muted small">
                  One column per waking hour, labelled by start time; darker =
                  more movements. Sleep-window hours aren&apos;t shown — the
                  whole night is the last column (its total is printed in it).
                  An outlined cell is an hour that wasn&apos;t logged or was
                  skipped.
                </p>
                <ActivityGrid
                  grid={data.grid}
                  hourAvg={data.hourAvg}
                  settings={data.settings}
                />
              </section>
            </div>
          </>
        )}
      </div>
    </>
  );
}
