"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import { IconChevronRight } from "@/components/ui/icons";

const KEY = "kicks:insights:open:";

function readOpen(id: string, fallback: boolean): boolean {
  try {
    const v = window.localStorage.getItem(KEY + id);
    return v === null ? fallback : v === "1";
  } catch {
    return fallback;
  }
}

/**
 * A collapsible card in the Insights "More detail" section. The whole header row is the
 * toggle (44px+ target); open/closed is remembered per card in localStorage.
 */
export default function DetailCard({
  id,
  title,
  meta,
  defaultOpen = false,
  children,
}: {
  /** Stable id for the stored open state. */
  id: string;
  title: ReactNode;
  /** Short value shown on the right of the header (e.g. "57 taps"). */
  meta?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const bodyId = useId();

  // Read the stored state after mount (localStorage isn't available while rendering on the server).
  useEffect(() => {
    setOpen(readOpen(id, defaultOpen));
  }, [id, defaultOpen]);

  const toggle = () => {
    setOpen((v) => {
      const next = !v;
      try {
        window.localStorage.setItem(KEY + id, next ? "1" : "0");
      } catch {
        // Private mode or storage full: the toggle still works for this visit.
      }
      return next;
    });
  };

  return (
    <section className="lk-card ins-detail">
      <h3 className="ins-detail__h">
        <button
          type="button"
          className="lk-collapse ins-detail__btn"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={toggle}
        >
          <span className="lk-card__title">{title}</span>
          <span className="lk-collapse__meta">
            {meta}
            <IconChevronRight className="lk-collapse__chev" size={18} />
          </span>
        </button>
      </h3>
      <div id={bodyId} className="ins-detail__body" hidden={!open}>
        {children}
      </div>
    </section>
  );
}
