"use client";

import { cx } from "./cx";

export type SegmentedControlProps<T extends string> = {
  /** Two to four one-word options. */
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** Accessible name for the group, e.g. "Chart range". */
  "aria-label": string;
  className?: string;
};

/** Switch between views of the same data (e.g. 7 days / 30 days / All). Not for navigation. */
export function SegmentedControl<T extends string>({ options, value, onChange, className, ...rest }: SegmentedControlProps<T>) {
  return (
    <div role="group" className={cx("lk-segmented", className)} aria-label={rest["aria-label"]}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className="lk-segment"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export default SegmentedControl;
