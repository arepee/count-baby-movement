"use client";

import Link from "next/link";
import { useState } from "react";
import { formatPregnancy, keyShort, round1 } from "@/client/insights";
import type { InsightsResponse } from "@/client/types";
import { useInsights } from "@/client/useInsights";
import ActivityGrid from "@/components/ActivityGrid";
import FastestTen from "@/components/FastestTen";
import NormalRange from "@/components/NormalRange";
import TodayTimeline from "@/components/TodayTimeline";
import { Banner } from "@/components/ui/Banner";
import { buttonClass } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { NavBar } from "@/components/ui/NavBar";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Totals } from "@/components/ui/Totals";
import "./insights.css";

/** Days fetched; the range chart can show the newest 7, 14 or all 28 of them. */
const DAYS = 28;

export default function InsightsPage() {
  const { data, error } = useInsights(DAYS);

  return (
    <>
      <NavBar
        title="Insights"
        subtitle={data?.pregnancy ? formatPregnancy(data.pregnancy) : undefined}
      />

      {error && <p className="error">{error}</p>}
      {!data && !error && <p className="muted">Loading…</p>}

      {data && (
        <>
          {!data.pregnancy && !data.settings.dueDate && (
            <p className="ins-hint">
              Add your due date in <Link href="/settings">Settings</Link> to see
              the pregnancy week.
            </p>
          )}
          <TodayCard data={data} />
          <NormalRangeCard data={data} />
          <ActiveHoursCard data={data} />
          <TimelineCard data={data} />
          <FastestTenCard data={data} />
          <WeeklyCard data={data} />
          <Link
            className={buttonClass({ variant: "gray", block: true })}
            href="/insights/summary"
          >
            Doctor summary
          </Link>
        </>
      )}
    </>
  );
}

function hours(n: number): string {
  return `${round1(n)} h`;
}

function TodayCard({ data }: { data: InsightsResponse }) {
  const t = data.today;
  return (
    <Card
      aria-labelledby="today-h"
      title={<span id="today-h">Today vs usual</span>}
      headerRight={<span className="ins-note">so far</span>}
    >
      <div className="lk-hero">
        <span className="lk-hero__num">{t.total}</span>
        <span className="muted">movement{t.total === 1 ? "" : "s"} today</span>
      </div>
      <Totals counts={t} label="Today by kind" />
      {t.lowerThanUsual && (
        <Banner variant="info" role="status">
          Fewer movements than usual so far. If you&apos;re worried, call your
          maternity unit now — don&apos;t wait.
        </Banner>
      )}
      {t.usualByNow !== null ? (
        <p className="ins-usual">
          Usually <b className="tabular">{Math.round(t.usualByNow)}</b> by this
          time
          <span className="ins-note">
            {" "}
            (average of {t.usualDays} day{t.usualDays === 1 ? "" : "s"})
          </span>
        </p>
      ) : (
        <p className="ins-usual">
          Not enough history yet to compare — needs at least 3 well-logged days
          in the last week.
        </p>
      )}
      <p className="ins-note">
        Logged {hours(t.loggedHours)} today
        {t.skippedHours > 0 ? ` · ${hours(t.skippedHours)} not tracked` : ""}
      </p>
      <p className="ins-note">
        There&apos;s no set number of movements. What matters is a change from
        your baby&apos;s usual pattern.
      </p>
    </Card>
  );
}

type RangeDays = "7" | "14" | "28";

function NormalRangeCard({ data }: { data: InsightsResponse }) {
  const [shown, setShown] = useState<RangeDays>("28");
  // data.range is newest first; the API returns DAYS days, so slicing needs no refetch.
  const range = data.range.slice(0, Number(shown));
  return (
    <Card aria-labelledby="range-h" title={<span id="range-h">Her normal range</span>}>
      {data.range.length > 7 && (
        <SegmentedControl
          aria-label="Days shown"
          value={shown}
          onChange={setShown}
          options={[
            { value: "7", label: "7 days" },
            { value: "14", label: "14 days" },
            { value: "28", label: "28 days" },
          ]}
        />
      )}
      <NormalRange range={range} />
      <p className="ins-note">
        Shaded band = her usual range (middle 80% of the previous 2 weeks).
        Only well-logged, complete days are drawn; today isn&apos;t included.
      </p>
    </Card>
  );
}

function ActiveHoursCard({ data }: { data: InsightsResponse }) {
  const hasAny = data.grid.some(
    (r) => r.night !== null || r.cells.some((c) => c !== null),
  );
  return (
    <Card aria-labelledby="hours-h" title={<span id="hours-h">Active hours</span>}>
      {hasAny ? (
        <>
          <ActivityGrid
            grid={data.grid}
            hourAvg={data.hourAvg}
            settings={data.settings}
          />
          <p className="ins-note">
            Movements per waking hour over the last 7 days; darker = more. The
            last column is the whole night.
          </p>
        </>
      ) : (
        <p className="muted">No logged hours in the last 7 days yet.</p>
      )}
    </Card>
  );
}

function TimelineCard({ data }: { data: InsightsResponse }) {
  const isToday = data.timeline.key === data.today.key;
  return (
    <Card
      aria-labelledby="timeline-h"
      title={
        <span id="timeline-h">
          {isToday ? "Today's timeline" : "Yesterday's timeline"}
        </span>
      }
    >
      <TodayTimeline
        timeline={data.timeline}
        timezone={data.settings.timezone}
        isToday={isToday}
      />
    </Card>
  );
}

function FastestTenCard({ data }: { data: InsightsResponse }) {
  return (
    <Card aria-labelledby="fast-h" title={<span id="fast-h">Fastest 10 movements</span>}>
      <FastestTen days={data.fastestTen} todayKey={data.today.key} />
      <p className="ins-note">
        Shortest time in which 10 movements were tapped each day. Only days
        with at least 10 taps. If it&apos;s taking much longer than usual, call
        your maternity unit.
      </p>
    </Card>
  );
}

function WeeklyCard({ data }: { data: InsightsResponse }) {
  const weeks = data.weeks.filter((w) => w.days > 0);
  const max = Math.max(1, ...weeks.map((w) => w.avgPerDay));
  return (
    <Card aria-labelledby="weekly-h" title={<span id="weekly-h">Weekly</span>}>
      {weeks.length === 0 ? (
        <p className="muted">
          Weekly averages appear once you&apos;ve logged a few days.
        </p>
      ) : (
        <ul className="ins-weeks">
          {weeks.map((w) => (
            <li key={w.startKey} className="ins-week">
              <span
                className="ins-week__label"
                title={`${keyShort(w.startKey)} – ${keyShort(w.endKey)}`}
              >
                {w.label}
              </span>
              <span className="ins-week__bar" aria-hidden="true">
                <span style={{ width: `${(w.avgPerDay / max) * 100}%` }} />
              </span>
              <span className="ins-week__val">
                {Math.round(w.avgPerDay)}
                <span className="ins-week__unit">/day</span>
              </span>
              <span className="sr-only">
                {` per day, from ${w.days} logged day${w.days === 1 ? "" : "s"}`}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="ins-note">
        Average movements per fully logged day (today not included).
      </p>
    </Card>
  );
}
