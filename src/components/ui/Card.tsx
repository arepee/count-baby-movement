import type { HTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";

export type CardProps = Omit<HTMLAttributes<HTMLElement>, "title"> & {
  /** default = surface; today = apricot-tint (Right now); done = sage-tint (All caught up). */
  variant?: "default" | "today" | "done";
  /** Card heading (title-3, rounded). Rendered as an h2. */
  title?: ReactNode;
  /** One link or value on the right of the heading. */
  headerRight?: ReactNode;
  /** Element to render; defaults to section. */
  as?: "section" | "div" | "form" | "article";
  children?: ReactNode;
};

/** Flat rounded surface that groups one thing. Cards never nest. */
export function Card({ variant = "default", title, headerRight, as: Tag = "section", className, children, ...rest }: CardProps) {
  return (
    <Tag className={cx("lk-card", variant !== "default" && `lk-card--${variant}`, className)} {...rest}>
      {(title != null || headerRight != null) && (
        <div className="lk-card__head">
          {title != null && <h2 className="lk-card__title">{title}</h2>}
          {headerRight}
        </div>
      )}
      {children}
    </Tag>
  );
}

export default Card;
