import type { ButtonHTMLAttributes } from "react";
import { cx } from "./cx";

export type ButtonVariant = "primary" | "secondary" | "gray" | "plain" | "destructive";

export type ButtonStyle = {
  /** primary = plum fill (one per screen); secondary = plum-tint; gray = quiet fill; plain = text; destructive = danger on danger-tint. */
  variant?: ButtonVariant;
  /** small = 34px tall inside a 44px target, for inline actions such as Undo. */
  small?: boolean;
  /** Full width (the main action of a card or sheet). */
  block?: boolean;
};

/** Class string for a button look; use it on links: `<Link className={buttonClass({ variant: "gray" })}>`. */
export function buttonClass({ variant = "primary", small, block }: ButtonStyle = {}, extra?: string) {
  return cx(
    "lk-button",
    variant !== "primary" && `lk-button--${variant}`,
    small && "lk-button--small",
    block && "lk-button--block",
    extra,
  );
}

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & ButtonStyle;

/** Capsule button. Defaults to `type="button"`. */
export function Button({ variant, small, block, className, type = "button", ...rest }: ButtonProps) {
  return <button type={type} className={buttonClass({ variant, small, block }, className)} {...rest} />;
}

export default Button;
