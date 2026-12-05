/**
 * Serverless job queue (QUEUE_MODE=serverless).
 *
 * Stands in for BullMQ when the app runs without an always-on worker, e.g. on
 * Vercel's free plan. Jobs live in the QueuedJob table:
 *
 *  - `add()` stores a job (BullMQ semantics: a repeated jobId is ignored) and,
 *    when it is due within a few seconds, kicks off a runner right after the
 *    current request with `after()`, so a comment is answered within seconds.
 *  - `runDueJobs()` claims due jobs one at a time (FOR UPDATE SKIP LOCKED, so
 *    concurrent runners never take the same job), runs them through the same
 *    worker code BullMQ uses, and retries failures with the worker's backoff.
 *    It keeps going while jobs fall due inside its time budget, which covers
 *    the follow-gate re-checks that are queued a few seconds apart.
 *  - Jobs delayed for minutes (follow-ups, paced holds, retries) are picked up
 *    by the periodic tick (/api/cron/tick).
 */

import { after } from "next/server";
import { prisma } from "@/lib/db/client";
import { Prisma } from "@/app/generated/prisma/client";
import type { DmQueueJob } from "@/lib/queue/client";

export interface QueueAddOptions {
  jobId?: string;
  delay?: number;
}

/** Jobs due within this window are run by an inline runner, not the tick. */
export const INLINE_WINDOW_MS = 20_000;
/** A RUNNING job untouched this long is assumed lost and released. */
const STALE_LOCK_MS = 5 * 60_000;
/** A FAILED job may be re-added under the same jobId after this long. */
const FAILED_READD_AFTER_MS = 5 * 60_000;
const DONE_RETENTION_MS = 7 * 24 * 60 * 60_000;

let runnerActive = false;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002"
  );
}

function scheduleRunner(): void {
  if (runnerActive) return; // the active runner picks the new job up
  try {
    after(() => runDueJobs());
  } catch {
    // Outside a request (tests, scripts): run in the background.
    void runDueJobs();
  }
}

export async function addJob(
  name: string,
  data: DmQueueJob,
  opts: QueueAddOptions = {}
): Promise<{ id: string } | null> {
  const delay = Math.max(0, opts.delay ?? 0);
  const runAt = new Date(Date.now() + delay);
  const json = data as unknown as Prisma.InputJsonValue;
  let id: string | null = null;

  if (opts.jobId) {
    const existing = await prisma.queuedJob.findUnique({
      where: { jobKey: opts.jobId },
    });
    if (existing) {
      const retryable =
        existing.status === "FAILED" &&
        Date.now() - existing.updatedAt.getTime() > FAILED_READD_AFTER_MS;
      if (!retryable) return null; // duplicate: BullMQ drops it too
      await prisma.queuedJob.update({
        where: { id: existing.id },
        data: {
          name,
          data: json,
          runAt,
          status: "PENDING",
          attemptsMade: 0,
          lastError: null,
          lockedAt: null,
        },
      });
      id = existing.id;
    }
  }

  if (!id) {
    try {
      const created = await prisma.queuedJob.create({
        data: { name, data: json, runAt, jobKey: opts.jobId ?? null },
        select: { id: true },
      });
      id = created.id;
    } catch (error) {
      if (isUniqueViolation(error)) return null;
      throw error;
    }
  }

  if (delay <= INLINE_WINDOW_MS) scheduleRunner();
  return { id };
}

type ClaimedJob = {
  id: string;
  name: string;
  data: DmQueueJob;
  attemptsMade: number;
  maxAttempts: number;
  jobKey: string | null;
};

async function claimNextDue(): Promise<ClaimedJob | null> {
  const rows = await prisma.$queryRaw<ClaimedJob[]>`
    UPDATE "QueuedJob"
    SET "status" = 'RUNNING', "lockedAt" = now(), "updatedAt" = now()
    WHERE "id" = (
      SELECT "id" FROM "QueuedJob"
      WHERE "status" = 'PENDING' AND "runAt" <= now()
      ORDER BY "runAt" ASC
      LIMIT 1
      FOR UPDATE SKIP LOCKED
    )
    RETURNING "id", "name", "data", "attemptsMade", "maxAttempts", "jobKey"`;
  return rows[0] ?? null;
}

async function runOne(claimed: ClaimedJob): Promise<void> {
  const worker = await import("@/lib/queue/dm-worker");
  const job = {
    id: claimed.jobKey ?? claimed.id,
    name: claimed.name,
    data: claimed.data,
    attemptsMade: claimed.attemptsMade,
  };
  try {
    await worker.processQueuedJob(job);
    await prisma.queuedJob.update({
      where: { id: claimed.id },
      data: { status: "DONE", lockedAt: null, lastError: null },
    });
  } catch (raw) {
    const error = raw instanceof Error ? raw : new Error(String(raw));
    const attemptsMade = claimed.attemptsMade + 1;
    const final =
      error.name === "UnrecoverableError" || attemptsMade >= claimed.maxAttempts;
    await prisma.queuedJob.update({
      where: { id: claimed.id },
      data: final
        ? { status: "FAILED", attemptsMade, lastError: error.message, lockedAt: null }
        : {
            status: "PENDING",
            attemptsMade,
            lastError: error.message,
            lockedAt: null,
            runAt: new Date(Date.now() + worker.backoffDelay(attemptsMade)),
          },
    });
    console.error(
      `[Queue] Job ${job.id} failed (attempt ${attemptsMade}${final ? ", final" : ""}):`,
      error.message
    );
    if (final) await worker.recordQueuedJobFailure({ ...job, attemptsMade }, error);
  }
}

/**
 * Run every job that is due, plus any that fall due within the inline window,
 * until the time budget runs out. Safe to call from anywhere and any number of
 * times: each job is claimed by exactly one runner.
 */
export async function runDueJobs(
  budgetMs = 45_000
): Promise<{ processed: number; skipped?: boolean }> {
  if (runnerActive) return { processed: 0, skipped: true };
  runnerActive = true;
  const deadline = Date.now() + budgetMs;
  let processed = 0;
  try {
    await prisma.queuedJob.updateMany({
      where: { status: "RUNNING", lockedAt: { lt: new Date(Date.now() - STALE_LOCK_MS) } },
      data: { status: "PENDING", lockedAt: null },
    });

    while (Date.now() < deadline) {
      const claimed = await claimNextDue();
      if (claimed) {
        await runOne(claimed);
        processed++;
        continue;
      }
      const next = await prisma.queuedJob.findFirst({
        where: { status: "PENDING" },
        orderBy: { runAt: "asc" },
        select: { runAt: true },
      });
      if (!next) break;
      const waitMs = next.runAt.getTime() - Date.now();
      if (waitMs <= 0) continue;
      if (waitMs > INLINE_WINDOW_MS || Date.now() + waitMs >= deadline) break;
      await sleep(waitMs + 50);
    }
  } finally {
    runnerActive = false;
  }
  return { processed };
}

/** Drop finished jobs older than a week. */
export async function pruneFinishedJobs(): Promise<number> {
  const { count } = await prisma.queuedJob.deleteMany({
    where: {
      status: { in: ["DONE", "FAILED"] },
      updatedAt: { lt: new Date(Date.now() - DONE_RETENTION_MS) },
    },
  });
  return count;
}

/** Same shape as BullMQ's Queue#getJobCounts for the health pages. */
export async function getQueuedJobCounts(): Promise<Record<string, number>> {
  const now = new Date();
  const [waiting, delayed, active, failed] = await Promise.all([
    prisma.queuedJob.count({ where: { status: "PENDING", runAt: { lte: now } } }),
    prisma.queuedJob.count({ where: { status: "PENDING", runAt: { gt: now } } }),
    prisma.queuedJob.count({ where: { status: "RUNNING" } }),
    prisma.queuedJob.count({ where: { status: "FAILED" } }),
  ]);
  return { waiting, delayed, active, failed };
}
