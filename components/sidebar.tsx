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
import { useState } from "react";
import { addAccountAction, signOutAction, switchAccountAction } from "@/lib/account-actions";

const navItems = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "Overview", href: "/overview" },
  { label: "Inbox", href: "/inbox" },
  { label: "Campaigns", href: "/campaigns" },
  { label: "DM Logs", href: "/logs" },
  { label: "Settings", href: "/settings" },
  { label: "API & MCP", href: "/integrations" },
  { label: "Diagnostics", href: "/diagnostics" },
] as const;

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  workspaceName: string;
  plan: "FREE" | "PRO" | "OWNER";
  accountEmail: string;
  otherAccounts: { userId: string; email: string }[];
}

export default function Sidebar({
  isOpen,
  onClose,
  workspaceName,
  plan,
  accountEmail,
  otherAccounts,
}: SidebarProps) {
  const [accountsOpen, setAccountsOpen] = useState(false);
  void plan; // plans are off; kept in the props for when they return
  const items = navItems;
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

        <div
          className="px-4 py-4 border-t border-white/10 space-y-3"
          style={{ paddingBottom: "calc(1rem + env(safe-area-inset-bottom))" }}
        >
          <LanguageSwitcher />

          <div className="glass rounded-2xl p-3 space-y-2">
            <button
              type="button"
              onClick={() => setAccountsOpen((open) => !open)}
              aria-expanded={accountsOpen}
              className="w-full flex items-center gap-3 text-start"
            >
              <span
                aria-hidden="true"
                className="h-8 w-8 shrink-0 rounded-full bg-accent/20 border border-white/15 flex items-center justify-center text-sm text-white uppercase"
              >
                {(accountEmail || "?").slice(0, 1)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm text-foreground truncate" dir="ltr">{accountEmail}</span>
                <span className="block text-xs text-muted truncate">{workspaceName}</span>
              </span>
              <span aria-hidden="true" className={`text-muted text-xs transition-transform ${accountsOpen ? "rotate-180" : ""}`}>▾</span>
            </button>

            {accountsOpen && (
              <div className="pt-2 border-t border-white/10 space-y-1">
                {otherAccounts.length > 0 && (
                  <p className="px-2 pt-1 text-xs text-muted">{t("Switch account")}</p>
                )}
                {otherAccounts.map((account) => (
                  <form key={account.userId} action={switchAccountAction.bind(null, account.userId)}>
                    <button
                      type="submit"
                      className="w-full flex items-center gap-2 px-2 py-2 rounded-xl text-sm text-foreground hover:bg-white/[0.06]"
                    >
                      <span aria-hidden="true" className="h-6 w-6 shrink-0 rounded-full bg-white/10 flex items-center justify-center text-xs uppercase">
                        {(account.email || "?").slice(0, 1)}
                      </span>
                      <span className="truncate" dir="ltr">{account.email}</span>
                    </button>
                  </form>
                ))}
                <form action={addAccountAction}>
                  <button type="submit" className="w-full px-2 py-2 rounded-xl text-sm text-start text-foreground hover:bg-white/[0.06]">
                    + {t("Add another account")}
                  </button>
                </form>
                <Link
                  href="/privacy"
                  onClick={onClose}
                  className="block px-2 py-2 rounded-xl text-sm text-muted hover:text-foreground hover:bg-white/[0.06]"
                >
                  {t("Privacy")}
                </Link>
                <form action={signOutAction}>
                  <button type="submit" className="w-full px-2 py-2 rounded-xl text-sm text-start text-error hover:bg-white/[0.06]">
                    {t("Sign out")}
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
