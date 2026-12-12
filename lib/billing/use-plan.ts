"use client";

import { useEffect, useState } from "react";

export interface PlanInfo {
  plan: "FREE" | "PRO" | "OWNER";
  weeklyLimit: number | null;
  usedThisWeek: number;
  followGate: boolean;
  proUntil: string | null;
  proPeriod: string | null;
  prices: { monthly: number; yearly: number };
}

/** The signed-in workspace's plan, or null while it loads. */
export function usePlan(): PlanInfo | null {
  const [plan, setPlan] = useState<PlanInfo | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetch("/api/billing/plan", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((body) => {
        if (!cancelled && body?.success) setPlan(body.data as PlanInfo);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  return plan;
}
