import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { prisma } from "@/lib/db/client";
import { mayEnter, maySignUp } from "@/lib/access";
import { ensureWorkspaceForUser } from "@/lib/workspace";
import { emailConfirmationRequired, sendConfirmationEmail } from "@/lib/email-verification";

const scrypt = promisify(scryptCb) as (
  password: string,
  salt: Buffer,
  keylen: number
) => Promise<Buffer>;

const KEY_LENGTH = 64;
const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
export const MIN_PASSWORD_LENGTH = 8;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, KEY_LENGTH);
  return `scrypt$${salt.toString("base64url")}$${hash.toString("base64url")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, saltText, hashText] = stored.split("$");
  if (scheme !== "scrypt" || !saltText || !hashText) return false;
  const expected = Buffer.from(hashText, "base64url");
  const actual = await scrypt(password, Buffer.from(saltText, "base64url"), expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** A database session, the same kind Auth.js creates after a magic link. */
export async function createSessionForUser(
  userId: string
): Promise<{ sessionToken: string; expires: Date }> {
  const sessionToken = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + SESSION_MAX_AGE_MS);
  await prisma.session.create({ data: { sessionToken, userId, expires } });
  return { sessionToken, expires };
}

export type PasswordSignIn =
  | { ok: true; userId: string }
  | { ok: false; reason: "wrong" | "unverified" };

/**
 * Checks an email and password. A correct password on an account whose email
 * is not confirmed yet is refused with "unverified" while confirmation is on.
 */
export async function checkPasswordSignIn(email: string, password: string): Promise<PasswordSignIn> {
  const address = normalizeEmail(email);
  if (!address || !password) return { ok: false, reason: "wrong" };
  const user = await prisma.user.findFirst({
    where: { email: { equals: address, mode: "insensitive" } },
    select: { id: true, passwordHash: true, emailVerified: true },
  });
  if (!user?.passwordHash) return { ok: false, reason: "wrong" };
  if (!(await verifyPassword(password, user.passwordHash))) return { ok: false, reason: "wrong" };
  if (!(await mayEnter(address))) return { ok: false, reason: "wrong" };
  if (!user.emailVerified && emailConfirmationRequired()) return { ok: false, reason: "unverified" };
  return { ok: true, userId: user.id };
}

export type SignUpResult =
  | { ok: true; userId: string; mustConfirm: boolean }
  | { ok: false; reason: "short" | "not_allowed" | "exists" };

/**
 * Creates an account with a password. Only an address the owner chose may do
 * this (see maySignUp), and an address that already has a password must sign
 * in instead, so sign-up can never replace someone's password.
 */
export async function signUpWithPassword(
  email: string,
  password: string,
  inviteToken?: string | null
): Promise<SignUpResult> {
  const address = normalizeEmail(email);
  if (password.length < MIN_PASSWORD_LENGTH) return { ok: false, reason: "short" };
  if (!(await maySignUp(address, inviteToken))) return { ok: false, reason: "not_allowed" };
  const existing = await prisma.user.findFirst({
    where: { email: { equals: address, mode: "insensitive" } },
    select: { id: true, passwordHash: true, emailVerified: true, _count: { select: { accounts: true } } },
  });
  // An address that already has a password, signs in with Google, or was
  // confirmed by a magic link belongs to someone: they sign in, not sign up.
  if (existing && (existing.passwordHash || existing.emailVerified || existing._count.accounts > 0)) {
    return { ok: false, reason: "exists" };
  }
  const passwordHash = await hashPassword(password);
  const user = existing
    ? await prisma.user.update({
        where: { id: existing.id },
        data: { passwordHash },
        select: { id: true },
      })
    : await prisma.user.create({
        data: { email: address, passwordHash },
        select: { id: true },
      });
  await ensureWorkspaceForUser(user.id, address);
  const mustConfirm = emailConfirmationRequired();
  if (mustConfirm) await sendConfirmationEmail(address);
  return { ok: true, userId: user.id, mustConfirm };
}

/** Replaces the password of a signed-in user. */
export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<"ok" | "wrong" | "short"> {
  if (newPassword.length < MIN_PASSWORD_LENGTH) return "short";
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true },
  });
  if (user?.passwordHash && !(await verifyPassword(currentPassword, user.passwordHash))) {
    return "wrong";
  }
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await hashPassword(newPassword) },
  });
  return "ok";
}
