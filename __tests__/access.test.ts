import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/client", () => ({ prisma: {} }));

import { mayEnter, maySignUp } from "../lib/access";

describe("who may sign up and sign in", () => {
  it("accepts Gmail and iCloud addresses", async () => {
    for (const email of ["a@gmail.com", " B@GMAIL.COM ", "c@googlemail.com", "d@icloud.com", "e@me.com", "f@mac.com"]) {
      expect(await maySignUp(email)).toBe(true);
      expect(await mayEnter(email)).toBe(true);
    }
  });

  it("refuses every other address", async () => {
    for (const email of ["a@outlook.com", "b@yahoo.com", "c@company.jo", "d@gmail.co", "nope", ""]) {
      expect(await maySignUp(email)).toBe(false);
      expect(await mayEnter(email)).toBe(false);
    }
  });
});
