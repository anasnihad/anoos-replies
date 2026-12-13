import { beforeEach, describe, expect, it, vi } from "vitest";

type Token = { identifier: string; token: string; expires: Date };
type User = {
  id: string;
  email: string;
  passwordHash: string | null;
  emailVerified: Date | null;
  accounts: number;
};

const db = vi.hoisted(() => ({ users: [] as User[], tokens: [] as Token[] }));
const sent = vi.hoisted(() => [] as { to: string; text: string }[]);
const mail = vi.hoisted(() => ({ anyone: true }));

vi.mock("@/lib/mail", () => ({
  canEmailAnyone: () => mail.anyone,
  sendMail: vi.fn(async (message: { to: string; text: string }) => {
    sent.push(message);
    return true;
  }),
}));
vi.mock("@/lib/workspace", () => ({ ensureWorkspaceForUser: vi.fn() }));
vi.mock("@/lib/access", () => ({
  mayEnter: async () => true,
  maySignUp: async () => true,
}));
vi.mock("@/lib/db/client", () => {
  const byEmail = (where: { email: { equals: string } }) =>
    db.users.find((u) => u.email === where.email.equals.toLowerCase()) ?? null;
  const pick = (user: User | null) =>
    user && { ...user, _count: { accounts: user.accounts } };
  return {
    prisma: {
      $transaction: async (ops: Promise<unknown>[]) => Promise.all(ops),
      user: {
        findFirst: async ({ where }: { where: { email: { equals: string } } }) => pick(byEmail(where)),
        create: async ({ data }: { data: { email: string; passwordHash: string } }) => {
          const user = { id: `u${db.users.length + 1}`, emailVerified: null, accounts: 0, ...data };
          db.users.push(user);
          return { id: user.id };
        },
        update: async ({ where, data }: { where: { id: string }; data: Partial<User> }) => {
          const user = db.users.find((u) => u.id === where.id)!;
          Object.assign(user, data);
          return { id: user.id };
        },
      },
      verificationToken: {
        findFirst: async ({ where }: { where: { identifier: string } }) =>
          db.tokens.filter((t) => t.identifier === where.identifier).sort((a, b) => +b.expires - +a.expires)[0] ?? null,
        findUnique: async ({ where }: { where: { identifier_token: { identifier: string; token: string } } }) =>
          db.tokens.find(
            (t) => t.identifier === where.identifier_token.identifier && t.token === where.identifier_token.token
          ) ?? null,
        deleteMany: async ({ where }: { where: { identifier: string } }) => {
          db.tokens = db.tokens.filter((t) => t.identifier !== where.identifier);
          return { count: 0 };
        },
        create: async ({ data }: { data: Token }) => {
          db.tokens.push(data);
          return data;
        },
      },
    },
  };
});

import { confirmEmail, sendConfirmationEmail } from "@/lib/email-verification";
import { checkPasswordSignIn, signUpWithPassword } from "@/lib/password-auth";

const linkIn = (text: string) => new URL(text.match(/https?:\/\/\S+/)![0]);

beforeEach(() => {
  db.users = [];
  db.tokens = [];
  sent.length = 0;
  mail.anyone = true;
  vi.useRealTimers();
});

describe("email confirmation for password accounts", () => {
  it("emails a link on sign-up and blocks sign-in until it is opened", async () => {
    const result = await signUpWithPassword("New@Gmail.com", "long enough pw");
    expect(result).toMatchObject({ ok: true, mustConfirm: true });
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe("new@gmail.com");

    expect(await checkPasswordSignIn("new@gmail.com", "long enough pw")).toEqual({
      ok: false,
      reason: "unverified",
    });

    const link = linkIn(sent[0].text);
    expect(link.pathname).toBe("/verify-email");
    const userId = await confirmEmail(link.searchParams.get("email")!, link.searchParams.get("token")!);
    expect(userId).toBe("u1");
    expect(await checkPasswordSignIn("new@gmail.com", "long enough pw")).toEqual({ ok: true, userId: "u1" });
  });

  it("stores only a hash of the token and lets each link work once", async () => {
    await signUpWithPassword("a@gmail.com", "long enough pw");
    const link = linkIn(sent[0].text);
    const token = link.searchParams.get("token")!;
    expect(db.tokens[0].token).not.toBe(token);
    expect(await confirmEmail("a@gmail.com", token)).toBe("u1");
    expect(await confirmEmail("a@gmail.com", token)).toBeNull();
  });

  it("refuses a wrong, foreign or expired token", async () => {
    await signUpWithPassword("a@gmail.com", "long enough pw");
    await signUpWithPassword("b@gmail.com", "long enough pw");
    const tokenA = linkIn(sent[0].text).searchParams.get("token")!;
    expect(await confirmEmail("a@gmail.com", "0".repeat(64))).toBeNull();
    expect(await confirmEmail("b@gmail.com", tokenA)).toBeNull();
    db.tokens.forEach((t) => (t.expires = new Date(Date.now() - 1000)));
    expect(await confirmEmail("a@gmail.com", tokenA)).toBeNull();
  });

  it("waits a minute between links and never mails confirmed or unknown accounts", async () => {
    await signUpWithPassword("a@gmail.com", "long enough pw");
    expect(await sendConfirmationEmail("a@gmail.com")).toBe(false);
    expect(await sendConfirmationEmail("nobody@gmail.com")).toBe(false);
    db.tokens[0].expires = new Date(db.tokens[0].expires.getTime() - 2 * 60 * 1000);
    expect(await sendConfirmationEmail("a@gmail.com")).toBe(true);
    db.users[0].emailVerified = new Date();
    db.tokens = [];
    expect(await sendConfirmationEmail("a@gmail.com")).toBe(false);
    expect(sent).toHaveLength(2);
  });

  it("does not ask for confirmation while no mail service can reach everyone", async () => {
    mail.anyone = false;
    const result = await signUpWithPassword("a@gmail.com", "long enough pw");
    expect(result).toMatchObject({ ok: true, mustConfirm: false });
    expect(sent).toHaveLength(0);
    expect(await checkPasswordSignIn("a@gmail.com", "long enough pw")).toMatchObject({ ok: true });
  });

  it("will not let sign-up put a password on an account that signs in with Google", async () => {
    db.users.push({ id: "g1", email: "owner@gmail.com", passwordHash: null, emailVerified: null, accounts: 1 });
    expect(await signUpWithPassword("owner@gmail.com", "long enough pw")).toEqual({ ok: false, reason: "exists" });
    db.users.push({ id: "m1", email: "magic@gmail.com", passwordHash: null, emailVerified: new Date(), accounts: 0 });
    expect(await signUpWithPassword("magic@gmail.com", "long enough pw")).toEqual({ ok: false, reason: "exists" });
    expect(db.users.every((u) => u.passwordHash === null)).toBe(true);
  });
});
