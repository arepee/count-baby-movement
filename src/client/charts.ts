"use client";

// Small helpers shared by the inline-SVG Insights charts (no chart library).
import { useEffect, useRef, useState } from "react";

/**
 * Measures an element's content width so charts can draw in real pixels (crisp,
 * readable text at 320–390px instead of a scaled viewBox). Starts at `initial`
 * until the first measurement.
 */
export function useWidth<T extends HTMLElement>(initial = 300) {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(initial);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const w = Math.floor(el.clientWidth);
      if (w > 0) setWidth((prev) => (prev === w ? prev : w));
    };
    update();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, width };
}

/**
 * 2–3 "nice" y-axis gridline values from 0 up to at least `max`
 * (step of 1/2/2.5/5 × 10^n). Returns [0, …, top]; top >= max.
 */
export function niceTicks(max: number, count = 3): number[] {
  const m = max > 0 ? max : 1;
  const raw = m / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step =
    [1, 2, 2.5, 5, 10].map((f) => f * pow).find((s) => s >= raw) ?? 10 * pow;
  const ticks: number[] = [];
  for (let v = 0; v < m + step * 0.999; v += step) {
    ticks.push(Math.round(v * 100) / 100);
  }
  if (ticks.length < 2) ticks.push(step);
  return ticks;
}

/** Median of a non-empty list (mean of the middle two for even lengths). */
export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/**
 * Indices to label on a sparse x axis of `n` points spaced `step` px apart:
 * always the newest (last) point, then every k-th going back so labels are at
 * least `minGap` px apart.
 */
export function sparseLabelIndices(n: number, step: number, minGap = 30): number[] {
  if (n <= 0) return [];
  const k = Math.max(1, Math.ceil(minGap / Math.max(step, 1)));
  const out: number[] = [];
  for (let i = n - 1; i >= 0; i -= k) out.push(i);
  return out.reverse();
}

/** Day-of-month number from a "YYYY-MM-DD" key. */
export function keyDayNum(key: string): number {
  return Number(key.slice(8, 10));
}

/** "24 min" / "1 h 5 min" from fractional minutes (rounded to whole minutes). */
export function formatMinutes(min: number): string {
  const total = Math.round(min);
  if (total < 1) return "<1 min";
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/**
 * 3–5 "nice" gridline values covering [lo, hi] (not anchored at 0), for charts zoomed to
 * their data. Never goes below `floor` (default 0).
 */
export function niceDomain(lo: number, hi: number, count = 3, floor = 0): number[] {
  const a = Math.min(lo, hi);
  const b = Math.max(lo, hi) > a ? Math.max(lo, hi) : a + 1;
  const raw = (b - a) / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step =
    [1, 2, 2.5, 5, 10].map((f) => f * pow).find((s) => s >= raw) ?? 10 * pow;
  const start = Math.max(floor, Math.floor(a / step) * step);
  const ticks: number[] = [];
  for (let v = start; v < b + step * 0.999; v += step) {
    ticks.push(Math.round(v * 100) / 100);
  }
  if (ticks.length < 2) ticks.push(Math.round((start + step) * 100) / 100);
  return ticks;
}
