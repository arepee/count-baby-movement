import type { HTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";
import { IconBell, IconCheck, IconInfo } from "./icons";

export type BannerProps = Omit<HTMLAttributes<HTMLDivElement>, "title"> & {
  /** info = plum-tint (notes); backlog = amber-tint ("3 hours to log"); success = sage-tint. */
  variant?: "info" | "backlog" | "success";
  /** Optional bold first line. */
  title?: ReactNode;
  /** One-line bold form (e.g. the backlog count). */
  strong?: boolean;
  children?: ReactNode;
};

const ICONS = { info: IconInfo, backlog: IconBell, success: IconCheck };

/** Inline message in the page flow. Text is always ink; only the icon takes the hue. No danger banner. */
export function Banner({ variant = "info", title, strong, className, children, ...rest }: BannerProps) {
  const Icon = ICONS[variant];
  return (
    <div
      className={cx(
        "lk-banner",
        variant === "backlog" && "lk-banner--reminder",
        variant === "success" && "lk-banner--success",
        strong && "lk-banner--strong",
        className,
      )}
      {...rest}
    >
      <Icon className="lk-banner__icon" size={20} />
      <div className="lk-banner__text">
        {title != null && <span className="lk-banner__title">{title}</span>}
        {children}
      </div>
    </div>
  );
}

export default Banner;
