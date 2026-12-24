"use client";

import { useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cx } from "./cx";
import { useModal } from "./useModal";

export type SheetProps = {
  open: boolean;
  /** Called on Escape, backdrop tap, or your own Cancel button. */
  onClose: () => void;
  /** A question or short title (title-1, rounded). */
  title: ReactNode;
  /** One or two plain sentences under the title. */
  description?: ReactNode;
  /** Sheet content: steppers, a small form… */
  children?: ReactNode;
  /** Actions at the bottom: one or two block Buttons, safe choice first. */
  actions?: ReactNode;
  className?: string;
};

/**
 * Bottom sheet: radius-xl top, shadow-sheet, over a scrim. Slides up (fades with Reduce Motion).
 * Escape or a backdrop tap closes it; focus is trapped inside while open (aria-modal).
 */
export function Sheet({ open, onClose, title, description, children, actions, className }: SheetProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descId = useId();
  const { mounted, closing } = useModal(open, onClose, panelRef);
  if (!mounted || typeof document === "undefined") return null;

  return createPortal(
    <div className={cx("lk-overlay", closing && "is-closing")}>
      <div className="lk-scrim" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        className={cx("lk-sheet", className)}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description != null ? descId : undefined}
        tabIndex={-1}
      >
        <div className="lk-sheet__grabber" aria-hidden="true" />
        <h2 className="lk-sheet__title" id={titleId}>
          {title}
        </h2>
        {description != null && (
          <p className="lk-sheet__body" id={descId}>
            {description}
          </p>
        )}
        {children}
        {actions != null && <div className="lk-sheet__actions">{actions}</div>}
      </div>
    </div>,
    document.body,
  );
}

export default Sheet;
