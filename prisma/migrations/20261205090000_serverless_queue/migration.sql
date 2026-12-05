-- Additive only: a database-backed job queue for running without a worker.
CREATE TABLE "QueuedJob" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "jobKey" TEXT,
    "data" JSONB NOT NULL,
    "runAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "attemptsMade" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 3,
    "lastError" TEXT,
    "lockedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "QueuedJob_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "QueuedJob_jobKey_key" ON "QueuedJob"("jobKey");
CREATE INDEX "QueuedJob_status_runAt_idx" ON "QueuedJob"("status", "runAt");

CREATE TABLE "CronState" (
    "key" TEXT NOT NULL,
    "lastRunAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CronState_pkey" PRIMARY KEY ("key")
);
