"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

type ModalEntry = { panelRef: RefObject<HTMLElement | null>; close: () => void };

/** Open modals, bottom to top. One document listener serves whichever is on top. */
const stack: ModalEntry[] = [];

function pushModal(entry: ModalEntry) {
  stack.push(entry);
  if (stack.length === 1) document.addEventListener("keydown", onKeyDown, true);
}

function popModal(entry: ModalEntry) {
  const i = stack.lastIndexOf(entry);
  if (i !== -1) stack.splice(i, 1);
  if (stack.length === 0) document.removeEventListener("keydown", onKeyDown, true);
}

function onKeyDown(e: KeyboardEvent) {
  const top = stack[stack.length - 1];
  if (!top) return;
  if (e.key === "Escape") {
    e.stopPropagation();
    top.close();
    return;
  }
  const panel = top.panelRef.current;
  if (e.key !== "Tab" || !panel) return;
  const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => el.offsetParent !== null || el === document.activeElement,
  );
  if (items.length === 0) {
    e.preventDefault();
    return;
  }
  const firstEl = items[0];
  const lastEl = items[items.length - 1];
  const active = document.activeElement;
  if (e.shiftKey && (active === firstEl || !panel.contains(active))) {
    e.preventDefault();
    lastEl.focus();
  } else if (!e.shiftKey && (active === lastEl || !panel.contains(active))) {
    e.preventDefault();
    firstEl.focus();
  }
}

/** Exit animation length; keep in sync with `lk-sheet-out` / `lk-fade-out` in globals.css. */
export const EXIT_MS = 240;

/**
 * Shared modal behaviour for Sheet and ConfirmationDialog:
 * keeps the overlay mounted while it animates out, closes on Escape, traps Tab focus,
 * focuses the first control on open, restores focus on close and locks page scroll.
 * Modals stack (a ConfirmationDialog over a Sheet): only the top-most one handles
 * Escape and Tab.
 */
export function useModal(open: boolean, onClose: () => void, panelRef: RefObject<HTMLElement | null>) {
  const [mounted, setMounted] = useState(open);
  const [closing, setClosing] = useState(false);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  // Mount immediately on open; on close, play the exit animation then unmount.
  useEffect(() => {
    if (open) {
      setMounted(true);
      setClosing(false);
      return;
    }
    if (!mounted) return;
    setClosing(true);
    const t = window.setTimeout(() => {
      setMounted(false);
      setClosing(false);
    }, EXIT_MS);
    return () => window.clearTimeout(t);
  }, [open, mounted]);

  // Runs once the panel is in the DOM (mounted lags `open` by one render).
  useEffect(() => {
    if (!open || !mounted) return;
    const previous = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const first = panel?.querySelector<HTMLElement>("[data-autofocus]") ?? panel?.querySelector<HTMLElement>(FOCUSABLE);
    (first ?? panel)?.focus({ preventScroll: true });

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const entry: ModalEntry = { panelRef, close: () => onCloseRef.current() };
    pushModal(entry);
    return () => {
      popModal(entry);
      document.body.style.overflow = prevOverflow;
      previous?.focus?.({ preventScroll: true });
    };
  }, [open, mounted, panelRef]);

  return { mounted, closing };
}
