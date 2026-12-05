import os from "node:os";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { runDueJobs, pruneFinishedJobs } from "@/lib/queue/serverless-queue";
import { attachPendingNextReels } from "@/lib/automation/attach-next-reel";
import { reconcileComments } from "@/lib/polling/comment-reconciler";
import { recordWorkerHeartbeat } from "@/lib/ops/worker-health";

// Serverless stand-in for the worker process (QUEUE_MODE=serverless).
//
// Called every few minutes by a scheduler (the GitHub Actions workflow in
// .github/workflows/tick.yml, and Vercel's daily cron as a fallback). It needs
// no secret: it only runs work that is already due, and each periodic task is
// throttled through CronState, so extra calls are harmless.
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const POLL_EVERY_MS = 5 * 60_000;
const DAILY_EVERY_MS = 23 * 60 * 60_000;

/** Claim a periodic task: true at most once per interval across all callers. */
async function claim(key: string, everyMs: number): Promise<boolean> {
  const threshold = new Date(Date.now() - everyMs);
  try {
    await prisma.cronState.create({ data: { key, lastRunAt: new Date() } });
    return true;
  } catch {
    const { count } = await prisma.cronState.updateMany({
      where: { key, lastRunAt: { lt: threshold } },
      data: { lastRunAt: new Date() },
    });
    return count > 0;
  }
}

async function callCron(origin: string, route: string): Promise<string> {
  const secret = process.env.CRON_SECRET || process.env.NEXTAUTH_SECRET;
  try {
    const res = await fetch(`${origin}/api/cron/${route}`, {
      headers: { Authorization: `Bearer ${secret}` },
      cache: "no-store",
    });
    return `${route}:${res.status}`;
  } catch (error) {
    return `${route}:error ${error instanceof Error ? error.message : String(error)}`;
  }
}

export async function GET(request: NextRequest) {
  const started = Date.now();
  const report: Record<string, unknown> = {};

  // Health reporting must never block the queue: give it three seconds.
  await Promise.race([
    recordWorkerHeartbeat({
      pid: process.pid,
      hostname: os.hostname(),
      startedAt: new Date().toISOString(),
    }).catch(() => {}),
    new Promise((resolve) => setTimeout(resolve, 3_000)),
  ]);

  if (await claim("poll", POLL_EVERY_MS)) {
    try {
      report.nextReel = await attachPendingNextReels();
      await reconcileComments();
      report.polled = true;
    } catch (error) {
      report.pollError = error instanceof Error ? error.message : String(error);
    }
  }

  if (await claim("daily", DAILY_EVERY_MS)) {
    const origin = process.env.NEXTAUTH_URL || request.nextUrl.origin;
    report.daily = await Promise.all([
      callCron(origin, "refresh-tokens"),
      callCron(origin, "snapshot-followers"),
    ]);
    report.pruned = await pruneFinishedJobs();
  }

  const budget = Math.max(5_000, 50_000 - (Date.now() - started));
  report.jobs = await runDueJobs(budget);

  return NextResponse.json({ success: true, ...report });
}
