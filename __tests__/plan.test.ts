import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    user: { findUnique: vi.fn() },
    workspace: { findUnique: vi.fn(), update: vi.fn() },
  },
}));

vi.mock("@/lib/db/client", () => ({ prisma: mockPrisma }));

// Plans are off on the live site; these tests check the rules for when they return.
process.env.PLANS_ENABLED = "1";

import {
  applyPlanRules,
  followGateAllowedFor,
  grantPro,
  isOwnerEmail,
  planFor,
  WEEKLY_DM_LIMIT,
  weekStart,
} from "../lib/billing/plan";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("planFor", () => {
  const now = new Date("2026-12-12T12:00:00Z");

  it("gives everyone every feature while plans are off", () => {
    process.env.PLANS_ENABLED = "";
    expect(planFor("someone@gmail.com", null, now)).toBe("OWNER");
    process.env.PLANS_ENABLED = "1";
  });

  it("gives the founder everything, whatever the Pro date", () => {
    expect(planFor("ANASABUSNEINEH7@gmail.com", null, now)).toBe("OWNER");
    expect(isOwnerEmail(" anasabusneineh7@gmail.com ")).toBe(true);
  });

  it("is Pro only while proUntil is in the future", () => {
    expect(planFor("a@b.co", new Date("2026-12-13T00:00:00Z"), now)).toBe("PRO");
    expect(planFor("a@b.co", new Date("2026-12-11T00:00:00Z"), now)).toBe("FREE");
    expect(planFor("a@b.co", null, now)).toBe("FREE");
  });

  it("keeps the follow gate off the free plan", () => {
    expect(followGateAllowedFor("FREE")).toBe(false);
    expect(followGateAllowedFor("PRO")).toBe(true);
    expect(followGateAllowedFor("OWNER")).toBe(true);
    expect(WEEKLY_DM_LIMIT.FREE).toBe(10_000);
    expect(WEEKLY_DM_LIMIT.PRO).toBeGreaterThan(30_000);
  });
});

describe("weekStart", () => {
  it("starts the week on Saturday 00:00 Amman time", () => {
    // 12 Dec 2026 is a Saturday; 00:00 in Amman (UTC+3) is 11 Dec 21:00 UTC.
    // Tuesday 15 Dec, 10:00 UTC → that Saturday.
    expect(weekStart(new Date("2026-12-15T10:00:00Z")).toISOString()).toBe("2026-12-11T21:00:00.000Z");
    // Saturday 00:30 Amman is already in the new week.
    expect(weekStart(new Date("2026-12-11T21:30:00Z")).toISOString()).toBe("2026-12-11T21:00:00.000Z");
    // Friday 23:30 Amman is still the week before.
    expect(weekStart(new Date("2026-12-11T20:30:00Z")).toISOString()).toBe("2026-12-04T21:00:00.000Z");
  });
});

describe("applyPlanRules", () => {
  it("turns the follow gate off for free workspaces only", async () => {
    mockPrisma.user.findUnique.mockImplementation(async ({ where }: { where: { id: string } }) => ({
      email: where.id === "u-owner" ? "anasabusneineh7@gmail.com" : `${where.id}@x.co`,
    }));
    const future = new Date(Date.now() + 86_400_000);
    const campaigns = [
      { requireFollow: true, workspace: { ownerId: "u-free", proUntil: null } },
      { requireFollow: true, workspace: { ownerId: "u-pro", proUntil: future } },
      { requireFollow: true, workspace: { ownerId: "u-owner", proUntil: null } },
      { requireFollow: false, workspace: { ownerId: "u-free2", proUntil: null } },
    ];
    await applyPlanRules(campaigns);
    expect(campaigns.map((c) => c.requireFollow)).toEqual([false, true, true, false]);
  });
});

describe("grantPro", () => {
  it("adds a month from today when not Pro", async () => {
    const now = new Date("2026-12-12T00:00:00Z");
    mockPrisma.workspace.findUnique.mockResolvedValue({ proUntil: null });
    mockPrisma.workspace.update.mockImplementation(async ({ data }: { data: unknown }) => data);
    const result = (await grantPro("w1", "monthly", now)) as { proUntil: Date; proPeriod: string };
    expect(result.proUntil.toISOString()).toBe("2027-01-12T00:00:00.000Z");
    expect(result.proPeriod).toBe("monthly");
  });

  it("extends from the current end while still Pro", async () => {
    const now = new Date("2026-12-12T00:00:00Z");
    mockPrisma.workspace.findUnique.mockResolvedValue({ proUntil: new Date("2027-01-01T00:00:00Z") });
    mockPrisma.workspace.update.mockImplementation(async ({ data }: { data: unknown }) => data);
    const result = (await grantPro("w1", "yearly", now)) as { proUntil: Date };
    expect(result.proUntil.toISOString()).toBe("2028-01-01T00:00:00.000Z");
  });
});
