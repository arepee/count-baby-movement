"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconHistory, IconInsights, IconLog, IconSettings } from "@/components/ui/icons";

const TABS = [
  { href: "/", label: "Log", Icon: IconLog },
  { href: "/history", label: "History", Icon: IconHistory },
  { href: "/insights", label: "Insights", Icon: IconInsights },
  { href: "/settings", label: "Settings", Icon: IconSettings },
];

/** Floating capsule tab bar for the four tab roots. Replaces the old bottom nav. */
export default function TabBar() {
  const pathname = usePathname();
  // No tab bar on the login screen or the printable doctor summary.
  if (pathname === "/login" || pathname.startsWith("/insights/summary")) return null;
  return (
    <nav className="lk-tabbar" aria-label="Main">
      {TABS.map(({ href, label, Icon }) => {
        const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className="lk-tab"
            aria-current={active ? "page" : undefined}
          >
            <Icon className="lk-tab__icon" strokeWidth={active ? 2.25 : 2} />
            <span className="lk-tab__label">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
