import { NextResponse } from "next/server";
import { getCurrentWorkspaceContext } from "@/lib/workspace-access";
import { prisma } from "@/lib/db/client";
import { planOfWorkspace, PRO_PRICE_USD, weekStart } from "@/lib/billing/plan";

export const dynamic = "force-dynamic";

/** The signed-in workspace's plan and this week's DM count. */
export async function GET() {
  const context = await getCurrentWorkspaceContext();
  if (!context) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }
  const workspace = await prisma.workspace.findUnique({
    where: { id: context.workspaceId },
    select: { ownerId: true, proUntil: true, proPeriod: true, usagePeriodStart: true, dmsSentThisPeriod: true },
  });
  if (!workspace) {
    return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
  }
  const plan = await planOfWorkspace(workspace);
  const usedThisWeek = workspace.usagePeriodStart >= weekStart() ? workspace.dmsSentThisPeriod : 0;
  return NextResponse.json({
    success: true,
    data: {
      plan: plan.plan,
      weeklyLimit: plan.plan === "OWNER" ? null : plan.weeklyLimit,
      usedThisWeek,
      followGate: plan.followGate,
      proUntil: plan.proUntil,
      proPeriod: plan.proPeriod,
      prices: PRO_PRICE_USD,
    },
  });
}
