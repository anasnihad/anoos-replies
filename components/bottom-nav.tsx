"use client";

/**
 * Bottom tab bar for phones: Home, Inbox, Contacts and Automation, the four
 * places you go to most. Hidden on desktop, where the sidebar does this job.
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { StaticMessageKey } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/provider";

const icon = "h-6 w-6";

const tabs: Array<{
  href: string;
  match: string[];
  label: StaticMessageKey;
  svg: React.ReactNode;
}> = [
  {
    href: "/dashboard",
    match: ["/dashboard", "/overview"],
    label: "Home",
    svg: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className={icon} aria-hidden="true">
        <path d="M3.5 10.5 12 4l8.5 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-6v6H4.5a1 1 0 0 1-1-1z" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    href: "/inbox",
    match: ["/inbox"],
    label: "Messages",
    svg: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className={icon} aria-hidden="true">
        <path d="M12 3.5c4.7 0 8.5 3.3 8.5 7.4s-3.8 7.4-8.5 7.4c-1 0-2-.1-2.9-.4L5 20l.9-3.6C4.4 15.1 3.5 13.1 3.5 11c0-4.2 3.8-7.5 8.5-7.5Z" strokeLinejoin="round" />
        <path d="M8.5 9.5h7M8.5 12.5h5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    href: "/logs",
    match: ["/logs"],
    label: "Contacts",
    svg: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className={icon} aria-hidden="true">
        <circle cx="9" cy="8.5" r="3.5" />
        <path d="M2.5 19.5c.8-3.2 3.4-5 6.5-5s5.7 1.8 6.5 5" strokeLinecap="round" />
        <circle cx="17" cy="7.5" r="2.7" />
        <path d="M16.5 12.6c2.6 0 4.4 1.5 5 4" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    href: "/campaigns",
    match: ["/campaigns", "/automations"],
    label: "Automation",
    svg: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className={icon} aria-hidden="true">
        <path d="M13 2.5 5 13.5h6l-1 8 8-11h-6z" strokeLinejoin="round" />
      </svg>
    ),
  },
];

export default function BottomNav() {
  const { t } = useI18n();
  const pathname = usePathname();

  return (
    <nav
      className="fixed inset-x-3 z-40 lg:hidden"
      style={{ bottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}
      aria-label={t("Menu")}
    >
      <div className="grid grid-cols-4 gap-1 rounded-full border border-white/10 bg-[#07101f]/80 p-1.5 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.07)] backdrop-blur-xl">
        {tabs.map((tab) => {
          const active = tab.match.some(
            (m) => pathname === m || pathname.startsWith(`${m}/`),
          );
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={`relative flex flex-col items-center gap-0.5 rounded-full py-2 text-[11px] font-medium transition-colors ${
                active
                  ? "bg-white/[0.08] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1)]"
                  : "text-muted hover:text-foreground"
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 end-4 h-1.5 w-1.5 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.9)]"
                />
              )}
              {tab.svg}
              <span>{t(tab.label)}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
