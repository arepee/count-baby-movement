"use client";

import { useId, useState, type ReactNode } from "react";
import { IconChevronRight } from "@/components/ui/icons";

/**
 * "About this chart": a small inline disclosure that holds the longer explanation of a
 * chart, so the card itself carries one line of caption at most.
 */
export default function About({
  children,
  label = "About this chart",
}: {
  children: ReactNode;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="ins-about">
      <button
        type="button"
        className="ins-about__btn"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
      >
        {label}
        <IconChevronRight className="ins-about__chev" size={14} strokeWidth={2.25} />
      </button>
      <div id={id} className="ins-about__body" hidden={!open}>
        {children}
      </div>
    </div>
  );
}
