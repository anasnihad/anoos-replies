"use client";

import { useState } from "react";
import Sidebar from "@/components/sidebar";
import TopBar from "@/components/top-bar";
import BottomNav from "@/components/bottom-nav";

interface DashboardShellProps {
  children: React.ReactNode;
  workspaceName: string;
  plan: "FREE" | "PRO" | "OWNER";
  instagramUsername: string | null;
  instagramAccountCount: number;
  accountEmail: string;
  otherAccounts: { userId: string; email: string }[];
}

export default function DashboardShell({
  children,
  workspaceName,
  plan,
  instagramUsername,
  instagramAccountCount,
  accountEmail,
  otherAccounts,
}: DashboardShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    // h-dvh, not h-screen: on mobile browsers the URL bar eats into 100vh, which
    // would push the composer and pagination controls below the fold.
    <div className="flex h-dvh overflow-hidden">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        workspaceName={workspaceName}
        plan={plan}
        accountEmail={accountEmail}
        otherAccounts={otherAccounts}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar
          onMenuClick={() => setSidebarOpen(true)}
          instagramUsername={instagramUsername}
          instagramAccountCount={instagramAccountCount}
        />

        {/* overflow-x-hidden: enabling vertical scrolling makes the browser
            allow horizontal scrolling too, which lets a wide child drag the
            whole page sideways on a phone. */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden">
          <div className="px-4 lg:px-8 pt-4 pb-32 sm:pt-6 lg:pb-8 max-w-7xl mx-auto">
            {children}
          </div>
        </main>
      </div>
      <BottomNav />
    </div>
  );
}
