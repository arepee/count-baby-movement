"use client";

import Link from "next/link";
import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";
import { cx } from "./cx";
import { IconChevronRight } from "./icons";
import { Toggle } from "./Toggle";

/* ---------- ListGroup ---------- */

export type ListGroupProps = {
  /** Small muted header above the group. */
  header?: ReactNode;
  /** One-sentence footnote below the group. */
  footer?: ReactNode;
  /** Render the footer as an error (danger, semibold). */
  footerError?: boolean;
  className?: string;
  /** ListRow / FieldRow / ToggleRow children (each renders an <li>). */
  children: ReactNode;
  "aria-label"?: string;
};

/** Inset grouped list: `surface` on `bg`, radius-lg, inset hairline separators. */
export function ListGroup({ header, footer, footerError, className, children, ...rest }: ListGroupProps) {
  const headerId = useId();
  return (
    <div className={cx("lk-listgroup", className)}>
      {header != null && (
        <p className="lk-list__header" id={headerId}>
          {header}
        </p>
      )}
      <ul className="lk-list" aria-labelledby={header != null && !rest["aria-label"] ? headerId : undefined} {...rest}>
        {children}
      </ul>
      {footer != null && (
        <p className={cx("lk-list__footer", footerError && "lk-list__footer--error")} role={footerError ? "alert" : undefined}>
          {footer}
        </p>
      )}
    </div>
  );
}

/* ---------- ListRow ---------- */

export type ListRowProps = {
  title: ReactNode;
  /** Secondary line under the title. */
  subtitle?: ReactNode;
  /** Muted value on the right. */
  value?: ReactNode;
  /** Show a disclosure chevron (default: true when `href` is set). */
  chevron?: boolean;
  /** Danger title; put it last in its own group and confirm first. */
  destructive?: boolean;
  /** Makes the whole row a link. */
  href?: string;
  /** Makes the whole row a button (an "action row"). */
  onClick?: () => void;
  disabled?: boolean;
  /** Custom trailing element (instead of value/chevron), e.g. a small button. */
  trailing?: ReactNode;
  className?: string;
};

/** One row of a ListGroup. Rows are ≥44px and wrap rather than truncate. */
export function ListRow({ title, subtitle, value, chevron, destructive, href, onClick, disabled, trailing, className }: ListRowProps) {
  const showChevron = chevron ?? href != null;
  const inner = (
    <>
      <span className="lk-listrow__main">
        <span className="lk-listrow__title">{title}</span>
        {subtitle != null && <span className="lk-listrow__subtitle">{subtitle}</span>}
      </span>
      {value != null && <span className="lk-listrow__value">{value}</span>}
      {trailing}
      {showChevron && <IconChevronRight className="lk-listrow__chev" size={18} />}
    </>
  );
  const cls = cx("lk-listrow", destructive && "lk-listrow--destructive", (href || onClick) && "lk-listrow--action", className);
  if (href != null) {
    return (
      <li className="lk-listrow__item">
        <Link href={href} className={cls}>
          {inner}
        </Link>
      </li>
    );
  }
  if (onClick) {
    return (
      <li className="lk-listrow__item">
        <button type="button" className={cls} onClick={onClick} disabled={disabled}>
          {inner}
        </button>
      </li>
    );
  }
  return <li className={cx(cls, "lk-listrow__item")}>{inner}</li>;
}

/* ---------- FieldRow (TextField) ---------- */

export type FieldRowProps = Omit<InputHTMLAttributes<HTMLInputElement>, "className"> & {
  label: ReactNode;
  /** Turns the value danger; put the message in the group footer with `footerError`. */
  error?: boolean;
  /** Optional trailing element after the input (e.g. a Clear button). */
  accessory?: ReactNode;
  className?: string;
};

/**
 * Form row: label left, right-aligned plum value right. Use the real input type
 * (time, date, number) so iOS shows its own picker. Text stays ≥16px so iOS doesn't zoom.
 */
export function FieldRow({ label, error, accessory, className, id, ...input }: FieldRowProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <li className={cx("lk-formrow", error && "lk-formrow--error", className)}>
      <label className="lk-formrow__label" htmlFor={inputId}>
        {label}
      </label>
      <input id={inputId} className="lk-formrow__input" aria-invalid={error || undefined} {...input} />
      {accessory}
    </li>
  );
}

export type SelectRowProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, "className"> & {
  label: ReactNode;
  options: { value: string; label: string }[];
  className?: string;
};

/** Form row with a native select as the value. */
export function SelectRow({ label, options, className, id, ...select }: SelectRowProps) {
  const autoId = useId();
  const selectId = id ?? autoId;
  return (
    <li className={cx("lk-formrow", className)}>
      <label className="lk-formrow__label" htmlFor={selectId}>
        {label}
      </label>
      <select id={selectId} className="lk-formrow__input lk-formrow__select" {...select}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </li>
  );
}

/* ---------- ToggleRow ---------- */

export type ToggleRowProps = {
  /** Names the thing switched on ("Hourly reminders"), not the action. */
  title: ReactNode;
  subtitle?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
};

/** List row with a trailing Toggle; the whole row is the tap target. */
export function ToggleRow({ title, subtitle, checked, onChange, disabled }: ToggleRowProps) {
  const id = useId();
  return (
    <li className="lk-listrow__item">
      <label className="lk-listrow lk-listrow--toggle" htmlFor={id}>
        <span className="lk-listrow__main">
          <span className="lk-listrow__title">{title}</span>
          {subtitle != null && <span className="lk-listrow__subtitle">{subtitle}</span>}
        </span>
        <Toggle id={id} checked={checked} onChange={onChange} disabled={disabled} />
      </label>
    </li>
  );
}
