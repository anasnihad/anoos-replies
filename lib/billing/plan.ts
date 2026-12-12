import { prisma } from "@/lib/db/client";

/**
 * Plans of ANOOS SH R.
 *
 * FREE   10,000 DMs a week; comment replies and DMs, without the follow gate.
 * PRO    $2 a month or $20 a year: the follow gate (send the link only after
 *        a follow), and more than 30,000 DMs a week.
 * OWNER  the founder's own workspace: everything, with no limit.
 *
 * Meta's own sending limits per Instagram account still apply on top.
 */

export type PlanId = "FREE" | "PRO" | "OWNER";

export const WEEKLY_DM_LIMIT: Record<PlanId, number> = {
  FREE: 10_000,
  PRO: 50_000,
  // Stays inside PostgreSQL int4, which dmsSentThisPeriod is.
  OWNER: 2_000_000_000,
};

export const PRO_PRICE_USD = { monthly: 2, yearly: 20 } as const;
export type ProPeriod = keyof typeof PRO_PRICE_USD;

const DEFAULT_OWNER_EMAILS = ["anasabusneineh7@gmail.com"];

/** The founder's addresses: OWNER_EMAILS when set, plus the built-in one. */
export function ownerEmails(): string[] {
  const extra = (process.env.OWNER_EMAILS ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  return Array.from(new Set([...DEFAULT_OWNER_EMAILS, ...extra]));
}

export function isOwnerEmail(email: string | null | undefined): boolean {
  const address = (email ?? "").trim().toLowerCase();
  return Boolean(address) && ownerEmails().includes(address);
}

/**
 * Plans are switched off: every account gets every feature with no weekly
 * limit, and the site shows no prices. Set PLANS_ENABLED=1 to turn the
 * Free/Pro split back on.
 */
export function plansEnabled(): boolean {
  return process.env.PLANS_ENABLED === "1";
}

export function planFor(
  ownerEmail: string | null | undefined,
  proUntil: Date | null | undefined,
  now = new Date()
): PlanId {
  if (!plansEnabled()) return "OWNER";
  if (isOwnerEmail(ownerEmail)) return "OWNER";
  if (proUntil && proUntil > now) return "PRO";
  return "FREE";
}

export function followGateAllowedFor(plan: PlanId): boolean {
  return plan !== "FREE";
}

/** Weeks start on Saturday 00:00 Amman time (UTC+3), the local working week. */
export function weekStart(date = new Date()): Date {
  const amman = new Date(date.getTime() + 3 * 60 * 60 * 1000);
  const daysSinceSaturday = (amman.getUTCDay() + 1) % 7;
  const start = Date.UTC(amman.getUTCFullYear(), amman.getUTCMonth(), amman.getUTCDate() - daysSinceSaturday);
  return new Date(start - 3 * 60 * 60 * 1000);
}

export interface WorkspacePlan {
  plan: PlanId;
  weeklyLimit: number;
  followGate: boolean;
  proUntil: Date | null;
  proPeriod: string | null;
}

type PlanSource = { ownerId: string; proUntil: Date | null; proPeriod?: string | null };

// Owner emails rarely change; a short cache keeps the sender from looking
// them up for every comment.
const ownerEmailCache = new Map<string, { email: string | null; at: number }>();

async function emailOfUser(userId: string): Promise<string | null> {
  const cached = ownerEmailCache.get(userId);
  if (cached && Date.now() - cached.at < 60_000) return cached.email;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
  const email = user?.email ?? null;
  ownerEmailCache.set(userId, { email, at: Date.now() });
  return email;
}

export async function planOfWorkspace(workspace: PlanSource): Promise<WorkspacePlan> {
  const plan = planFor(await emailOfUser(workspace.ownerId), workspace.proUntil);
  return {
    plan,
    weeklyLimit: WEEKLY_DM_LIMIT[plan],
    followGate: followGateAllowedFor(plan),
    proUntil: workspace.proUntil,
    proPeriod: workspace.proPeriod ?? null,
  };
}

export async function planOfWorkspaceId(workspaceId: string): Promise<WorkspacePlan | null> {
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { ownerId: true, proUntil: true, proPeriod: true },
  });
  return workspace ? planOfWorkspace(workspace) : null;
}

/**
 * Turns the follow gate off, in memory, for campaigns whose workspace is on
 * the free plan, so they send the link without asking for a follow. Used by
 * the sender right after it loads campaigns.
 */
export async function applyPlanRules<
  T extends { requireFollow: boolean; workspace: PlanSource },
>(automations: T[]): Promise<T[]> {
  for (const automation of automations) {
    if (!automation.requireFollow) continue;
    const { followGate } = await planOfWorkspace(automation.workspace);
    if (!followGate) automation.requireFollow = false;
  }
  return automations;
}

/** Grants or extends Pro: from today, or from the current end if still Pro. */
export async function grantPro(workspaceId: string, period: ProPeriod, now = new Date()) {
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { proUntil: true },
  });
  if (!workspace) return null;
  const from = workspace.proUntil && workspace.proUntil > now ? workspace.proUntil : now;
  const until = new Date(from);
  if (period === "yearly") until.setUTCFullYear(until.getUTCFullYear() + 1);
  else until.setUTCMonth(until.getUTCMonth() + 1);
  return prisma.workspace.update({
    where: { id: workspaceId },
    data: { proUntil: until, proPeriod: period },
    select: { id: true, proUntil: true, proPeriod: true },
  });
}

export async function revokePro(workspaceId: string) {
  return prisma.workspace.update({
    where: { id: workspaceId },
    data: { proUntil: null, proPeriod: null },
    select: { id: true },
  });
}
