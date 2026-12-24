"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cx } from "./cx";
import { IconChevronLeft } from "./icons";

export type NavBarProps = {
  /** One-word screen title. */
  title: string;
  /** Muted line under the large title (e.g. the pregnancy week on Insights). */
  subtitle?: ReactNode;
  /**
   * Pushed screens: a back chevron + the previous screen's name. Implies the compact
   * (inline, centred) title instead of the large title.
   */
  back?: { href: string; label: string };
  /** At most one trailing action: a NavBarIconButton or NavBarTextButton. */
  action?: ReactNode;
};

/**
 * Navigation bar. Tab roots: a large rounded title that collapses to an inline title on a
 * translucent `material` bar once it scrolls under. Pushed screens: inline title + back.
 * Render it as the first child of the page (it is a direct child of `.app`, which makes the
 * bar sticky for the whole page).
 */
export function NavBar({ title, subtitle, back, action }: NavBarProps) {
  const barRef = useRef<HTMLDivElement>(null);
  const largeRef = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const pushed = back != null;

  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const bar = barRef.current;
      if (!bar) return;
      const barBottom = bar.getBoundingClientRect().bottom;
      const large = largeRef.current;
      // Large title: collapsed once the title's baseline area slides under the bar.
      // Pushed: material as soon as anything scrolls beneath.
      const next = large ? large.getBoundingClientRect().bottom - 8 <= barBottom : window.scrollY > 0;
      setScrolled(next);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [pushed]);

  return (
    <>
      <div
        ref={barRef}
        className={cx("lk-nav__bar", scrolled && "lk-nav--scrolled", pushed && "lk-nav--pushed")}
      >
        <div className="lk-nav__leading">
          {back && (
            <Link href={back.href} className="lk-nav__back">
              <IconChevronLeft size={22} strokeWidth={2.25} />
              {/* Visually hidden on very narrow screens (the chevron stays), still read out. */}
              <span className="lk-nav__backlabel">{back.label}</span>
            </Link>
          )}
        </div>
        {pushed ? (
          <h1 className="lk-nav__inline">{title}</h1>
        ) : (
          <div className="lk-nav__inline" aria-hidden="true">
            {title}
          </div>
        )}
        <div className="lk-nav__trailing">{action}</div>
      </div>
      {!pushed && (
        <div className="lk-nav__head" ref={largeRef}>
          <h1 className="lk-nav__large">{title}</h1>
          {subtitle != null && <p className="lk-nav__sub">{subtitle}</p>}
        </div>
      )}
    </>
  );
}

type ActionBase = {
  /** Accessible name (required for icon buttons). */
  label: string;
  href?: string;
  /** Plain anchor attributes for file downloads (e.g. CSV export). */
  download?: boolean | string;
  onClick?: () => void;
  disabled?: boolean;
};

/** Trailing nav action: an 18px stroke icon in a 34px `fill` circle, 44px target. */
export function NavBarIconButton({ label, href, download, onClick, disabled, icon }: ActionBase & { icon: ReactNode }) {
  const inner = <span className="lk-nav__iconwrap">{icon}</span>;
  if (href != null) {
    // Downloads and API routes must be plain anchors, not client-side navigations.
    if (download != null || href.startsWith("/api/")) {
      return (
        <a className="lk-nav__icon" href={href} download={download === true ? "" : download || undefined} aria-label={label} title={label}>
          {inner}
        </a>
      );
    }
    return (
      <Link className="lk-nav__icon" href={href} aria-label={label} title={label}>
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" className="lk-nav__icon" onClick={onClick} disabled={disabled} aria-label={label} title={label}>
      {inner}
    </button>
  );
}

/** Trailing nav action as a word in plum ("Edit", "Done", "Print"). */
export function NavBarTextButton({ label, href, onClick, disabled }: ActionBase) {
  if (href != null) {
    return (
      <Link className="lk-nav__action" href={href}>
        {label}
      </Link>
    );
  }
  return (
    <button type="button" className="lk-nav__action" onClick={onClick} disabled={disabled}>
      {label}
    </button>
  );
}

export default NavBar;
