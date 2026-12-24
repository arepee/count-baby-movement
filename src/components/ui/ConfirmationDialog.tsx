"use client";

import { createContext, useCallback, useContext, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cx } from "./cx";
import { useModal } from "./useModal";

export type ConfirmOptions = {
  /** Optional bold first line. */
  title?: ReactNode;
  /** One sentence saying what will be lost. */
  message: ReactNode;
  /** Names the act: "Delete entry", "Restart tracking". */
  confirmLabel: string;
  cancelLabel?: string;
  /** Destructive confirm in danger (default true); false renders it in plum. */
  destructive?: boolean;
};

export type ConfirmationDialogProps = ConfirmOptions & {
  open: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/**
 * Action-sheet style confirmation that rises from the bottom before anything destructive.
 * Cancel is bold, in its own group nearest the thumb; tapping outside or Escape cancels.
 */
export function ConfirmationDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel = "Cancel",
  destructive = true,
  onConfirm,
  onCancel,
}: ConfirmationDialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const msgId = useId();
  const { mounted, closing } = useModal(open, onCancel, panelRef);
  if (!mounted || typeof document === "undefined") return null;

  return createPortal(
    <div className={cx("lk-overlay", closing && "is-closing")}>
      <div className="lk-scrim" onClick={onCancel} aria-hidden="true" />
      <div
        ref={panelRef}
        className="lk-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={msgId}
        tabIndex={-1}
      >
        <div className="lk-dialog__group">
          <div className="lk-dialog__message" id={msgId}>
            {title != null && <strong className="lk-dialog__title">{title}</strong>}
            {message}
          </div>
          <button
            type="button"
            className={cx("lk-dialog__action", destructive && "lk-dialog__action--destructive")}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
        <div className="lk-dialog__group">
          <button
            type="button"
            className="lk-dialog__action lk-dialog__action--cancel"
            onClick={onCancel}
            data-autofocus
          >
            {cancelLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/* ---------- Promise API ---------- */

type ConfirmFn = (opts: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

/** Mounted once in the root layout. Provides `useConfirm()`. */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ opts: ConfirmOptions; open: boolean } | null>(null);
  const resolver = useRef<((ok: boolean) => void) | null>(null);

  const confirm = useCallback<ConfirmFn>((opts) => {
    resolver.current?.(false); // a newer request cancels an older one
    setState({ opts, open: true });
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const settle = (ok: boolean) => {
    resolver.current?.(ok);
    resolver.current = null;
    setState((s) => (s ? { ...s, open: false } : s));
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {state && (
        <ConfirmationDialog
          {...state.opts}
          open={state.open}
          onConfirm={() => settle(true)}
          onCancel={() => settle(false)}
        />
      )}
    </ConfirmContext.Provider>
  );
}

/**
 * `const confirm = useConfirm(); if (await confirm({ message, confirmLabel: "Delete entry" })) …`
 * Resolves true on confirm, false on cancel / outside tap / Escape.
 */
export function useConfirm(): ConfirmFn {
  const fn = useContext(ConfirmContext);
  if (!fn) throw new Error("useConfirm must be used inside <ConfirmProvider>");
  return fn;
}
