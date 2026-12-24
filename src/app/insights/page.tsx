"use client";

import Link from "next/link";
import { useState } from "react";
import { formatPregnancy, round1 } from "@/client/insights";
import type { InsightsResponse } from "@/client/types";
import { useInsights } from "@/client/useInsights";
import ActivityGrid from "@/components/ActivityGrid";
import FastestTen from "@/components/FastestTen";
import NormalRange from "@/components/NormalRange";
import TodayTimeline from "@/components/TodayTimeline";
import About from "@/components/insights/About";
import DetailCard from "@/components/insights/DetailCard";
import WeeklyChart from "@/components/insights/WeeklyChart";
import { formatFastest } from "@/components/FastestTen";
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
          <h2 className="ins-section">More detail</h2>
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

/** Today so far against the usual count by this time, as two bars on one scale. */
function CompareBars({ today, usual }: { today: number; usual: number }) {
  const max = Math.max(1, today, usual);
  const rows = [
    { label: "Today so far", value: today, cls: "ins-bar--today" },
    { label: "Usually by now", value: Math.round(usual), cls: "ins-bar--usual" },
  ];
  return (
    <ul className="ins-compare" aria-label="Today compared with usual">
      {rows.map((r) => (
        <li key={r.label} className="ins-compare__row">
          <span className="ins-compare__label">{r.label}</span>
          <span className="ins-compare__val">{r.value}</span>
          <span className="ins-compare__track" aria-hidden="true">
            <span
              className={`ins-bar ${r.cls}`}
              style={{ width: `${Math.max(r.value > 0 ? 2 : 0, (r.value / max) * 100)}%` }}
            />
          </span>
        </li>
      ))}
    </ul>
  );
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
        <CompareBars today={t.total} usual={t.usualByNow} />
      ) : (
        <p className="ins-usual">
          Not enough history yet to compare — needs at least 3 well-logged days
          in the last week.
        </p>
      )}
      <div className="ins-foot">
        <p className="ins-note">
          Logged {hours(t.loggedHours)} today
          {t.skippedHours > 0 ? ` · ${hours(t.skippedHours)} not tracked` : ""}
          {t.usualByNow !== null
            ? ` · usual = average of ${t.usualDays} day${t.usualDays === 1 ? "" : "s"}`
            : ""}
        </p>
        <p className="ins-note">
          There&apos;s no set number of movements. What matters is a change from
          your baby&apos;s usual pattern.
        </p>
      </div>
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
      <About>
        <p>
          The shaded band is her usual range: the middle 80% of her daily totals
          over the previous 2 weeks. The thin grey line is her median.
        </p>
        <p>
          A hollow ring marks a day below her usual range. Only well-logged,
          complete days are drawn; today isn&apos;t included.
        </p>
      </About>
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
          <p className="ch-sentence">Movements per waking hour, last 7 days.</p>
          <About>
            <p>
              Each square is one waking hour, labelled by its start time; darker
              = more movements. The last column is the whole night. An outlined
              square is an hour that wasn&apos;t logged or was skipped.
            </p>
          </About>
        </>
      ) : (
        <p className="muted">No logged hours in the last 7 days yet.</p>
      )}
    </Card>
  );
}

function TimelineCard({ data }: { data: InsightsResponse }) {
  const isToday = data.timeline.key === data.today.key;
  const n = data.timeline.taps.length;
  return (
    <DetailCard
      id="timeline"
      defaultOpen
      title={isToday ? "Today's timeline" : "Yesterday's timeline"}
      meta={n > 0 ? `${n} tap${n === 1 ? "" : "s"}` : undefined}
    >
      <TodayTimeline
        timeline={data.timeline}
        timezone={data.settings.timezone}
        isToday={isToday}
      />
    </DetailCard>
  );
}

function FastestTenCard({ data }: { data: InsightsResponse }) {
  const today = data.fastestTen.find((d) => d.key === data.today.key);
  return (
    <DetailCard
      id="fastest10"
      title="Fastest 10 movements"
      meta={today?.minutes != null ? formatFastest(today.minutes) : undefined}
    >
      <FastestTen days={data.fastestTen} todayKey={data.today.key} />
      <About>
        <p>
          Shortest time in which 10 movements were tapped each day. Only days
          with at least 10 taps. If it&apos;s taking much longer than usual, call
          your maternity unit.
        </p>
        <p>
          Very long days are cut off at the top of the chart, with their time
          written above the bar.
        </p>
      </About>
    </DetailCard>
  );
}

function WeeklyCard({ data }: { data: InsightsResponse }) {
  const latest = data.weeks.find((w) => w.days > 0);
  return (
    <DetailCard
      id="weekly"
      title="Weekly"
      meta={latest ? `${Math.round(latest.avgPerDay)}/day` : undefined}
    >
      <WeeklyChart weeks={data.weeks} />
      <About>
        <p>
          Average movements per fully logged day, one point per week. Today
          isn&apos;t included. A dash means no day was logged that week.
        </p>
      </About>
    </DetailCard>
  );
}
