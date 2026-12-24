"use client";

import type { InputHTMLAttributes } from "react";
import { cx } from "./cx";

export type ToggleProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "onChange" | "checked"> & {
  checked: boolean;
  onChange: (checked: boolean) => void;
};

/**
 * On/off switch (51×31) for a setting that applies immediately. On = sage.
 * Needs a label: wrap in a <label>, use ToggleRow, or pass aria-label.
 */
export function Toggle({ checked, onChange, className, ...rest }: ToggleProps) {
  return (
    <input
      type="checkbox"
      role="switch"
      className={cx("lk-toggle", className)}
      checked={checked}
      aria-checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      {...rest}
    />
  );
}

export default Toggle;
