/**
 * App-owned stroke icons (24px grid, 2px stroke, rounded ends), drawn for this app.
 * Used in three places only: the tab bar (24px), the nav bar (18px) and banners (20px).
 * Never copy Apple SF Symbols here.
 */
import type { SVGProps } from "react";

type IconProps = Omit<SVGProps<SVGSVGElement>, "children"> & { size?: number };

function Svg({ size = 24, strokeWidth = 2, ...rest }: IconProps, children: React.ReactNode) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  );
}

/** Log tab: a plus in a circle. */
export const IconLog = (p: IconProps) =>
  Svg(p, (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v8M8 12h8" />
    </>
  ));

/** History tab: a clock. */
export const IconHistory = (p: IconProps) =>
  Svg(p, (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.5 2" />
    </>
  ));

/** Insights tab: three rounded bars. */
export const IconInsights = (p: IconProps) =>
  Svg(p, (
    <>
      <rect x="4" y="12" width="4" height="8" rx="1.5" />
      <rect x="10" y="4" width="4" height="16" rx="1.5" />
      <rect x="16" y="8.5" width="4" height="11.5" rx="1.5" />
    </>
  ));

/** Settings tab: two sliders. */
export const IconSettings = (p: IconProps) =>
  Svg(p, (
    <>
      <path d="M4 8h3M11 8h9M4 16h9M17 16h3" />
      <circle cx="9" cy="8" r="2" />
      <circle cx="15" cy="16" r="2" />
    </>
  ));

/** Back / disclosure chevrons. */
export const IconChevronLeft = (p: IconProps) => Svg(p, <path d="M15 5l-7 7 7 7" />);
export const IconChevronRight = (p: IconProps) => Svg(p, <path d="M9 5l7 7-7 7" />);

/** Export / share: a tray with an arrow up. */
export const IconShare = (p: IconProps) =>
  Svg(p, (
    <>
      <path d="M12 3v12M7.5 7.5L12 3l4.5 4.5" />
      <path d="M5 12v6.5A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V12" />
    </>
  ));

/** Banner glyphs. */
export const IconInfo = (p: IconProps) =>
  Svg(p, (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5.5M12 7.75v.01" />
    </>
  ));

export const IconBell = (p: IconProps) =>
  Svg(p, (
    <>
      <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z" />
      <path d="M10 20.5a2.2 2.2 0 0 0 4 0" />
    </>
  ));

export const IconCheck = (p: IconProps) =>
  Svg(p, (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M8 12.5l2.75 2.75L16 10" />
    </>
  ));
