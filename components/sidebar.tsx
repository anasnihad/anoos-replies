"use client";

/**
 * Sidebar Navigation
 *
 * Text-only nav with active state and workspace section.
 */

import LanguageSwitcher from "@/components/language-switcher";
import { useI18n } from "@/lib/i18n/provider";
import { BRAND_NAME } from "@/lib/i18n";
import { LogoMark } from "@/components/site/logo";
import Link from "next/link";
import { usePathname } from "next/navigation";

const navItems = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "Overview", href: "/overview" },
  { label: "Inbox", href: "/inbox" },
  { label: "Campaigns", href: "/campaigns" },
  { label: "DM Logs", href: "/logs" },
  { label: "Settings", href: "/settings" },
  { label: "Subscription", href: "/billing" },
  { label: "API & MCP", href: "/integrations" },
  { label: "Diagnostics", href: "/diagnostics" },
] as const;

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  workspaceName: string;
  plan: "FREE" | "PRO" | "OWNER";
}

export default function Sidebar({
  isOpen,
  onClose,
  workspaceName,
  plan,
}: SidebarProps) {
  // The founder also gets the subscribers page.
  const items: ReadonlyArray<{ label: (typeof navItems)[number]["label"] | "Subscribers"; href: string }> =
    plan === "OWNER" ? [...navItems, { label: "Subscribers", href: "/admin" }] : navItems;
  const { t, locale } = useI18n();
  const pathname = usePathname();

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`
          fixed top-0 left-0 z-50 h-dvh w-64 max-w-[85vw] shrink-0 bg-[#050a16]/95 backdrop-blur-xl border-r border-white/10 flex flex-col
          transition-transform duration-200 ease-out
          lg:h-full lg:translate-x-0 lg:static lg:z-auto
          ${isOpen ? "translate-x-0" : "-translate-x-full"}
        `}
      >
        {/* Same reason as the top bar: the drawer is full height, so the
            wordmark would otherwise land under the status bar. */}
        <div
          className="px-6 py-5 border-b border-white/10"
          style={{ paddingTop: "calc(1.25rem + env(safe-area-inset-top))" }}
        >
          <Link href="/dashboard" className="flex items-center gap-2.5 text-foreground" dir="ltr">
            <LogoMark className="h-6 w-6 text-white drop-shadow-[0_0_10px_rgba(156,198,255,0.9)]" />
            <span className="text-[15px] font-light tracking-[0.18em]">{BRAND_NAME[locale]}</span>
          </Link>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {items.map((item) => {
            const isActive =
              pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                aria-current={isActive ? "page" : undefined}
                className={`
                  flex items-center gap-3 px-4 py-2.5 rounded-full text-sm transition-colors
                  ${
                    isActive
                      ? "bg-white/[0.07] text-foreground border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                      : "text-muted border border-transparent hover:text-foreground hover:bg-white/[0.04]"
                  }
                `}
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                    isActive ? "bg-white shadow-[0_0_8px_rgba(255,255,255,0.9)]" : "bg-white/20"
                  }`}
                />
                {t(item.label)}
              </Link>
            );
          })}
        </nav>

        <div className="px-5 py-4 border-t border-white/10">
          <div className="mb-4"><LanguageSwitcher /></div>
          <p className="text-sm text-foreground truncate">{workspaceName}</p>
          <Link href="/billing" className="mt-1 inline-flex items-center gap-1.5 text-xs text-accent-soft hover:underline">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.9)]" />
            {plan === "OWNER" ? t("Founder") : plan === "PRO" ? t("Pro") : t("Free")}
          </Link>
        </div>
      </aside>
    </>
  );
}
