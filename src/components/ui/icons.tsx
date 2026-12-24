/**
 * App-owned icons (24px grid), drawn for this app. Used in three places only: the tab bar
 * (filled, 24px), the nav bar (stroke, 18px) and banners (stroke, 20px).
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

/** Filled glyphs for the tab bar (the design's tab icons are filled, 24px). */
function Filled({ size = 24, ...rest }: IconProps, children: React.ReactNode) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false" {...rest}>
      {children}
    </svg>
  );
}

/** Log tab: a plus knocked out of a filled circle. */
export const IconLog = (p: IconProps) =>
  Filled(p, <path fillRule="evenodd" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm-1.1 5.5h2.2v3.4h3.4v2.2h-3.4v3.4h-2.2v-3.4H7.5v-2.2h3.4Z" />);

/** History tab: clock hands knocked out of a filled circle. */
export const IconHistory = (p: IconProps) =>
  Filled(p, <path fillRule="evenodd" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm-1.1 4.5h2.2v4.9l3.4 2-1.1 1.9-4.5-2.7Z" />);

/** Insights tab: three rounded bars. */
export const IconInsights = (p: IconProps) =>
  Filled(p, (
    <>
      <rect x="3" y="12" width="5" height="9" rx="1.5" />
      <rect x="9.5" y="4" width="5" height="17" rx="1.5" />
      <rect x="16" y="8" width="5" height="13" rx="1.5" />
    </>
  ));

/** Settings tab: two sliders with round knobs. */
export const IconSettings = (p: IconProps) =>
  Filled(p, (
    <>
      <rect x="3" y="6" width="18" height="2.4" rx="1.2" />
      <circle cx="9" cy="7.2" r="3.2" />
      <rect x="3" y="15.6" width="18" height="2.4" rx="1.2" />
      <circle cx="15" cy="16.8" r="3.2" />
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
