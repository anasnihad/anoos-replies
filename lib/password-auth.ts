import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { prisma } from "@/lib/db/client";
import { isEmailAllowedToSignIn } from "@/lib/env";
import { ensureWorkspaceForUser } from "@/lib/workspace";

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

/** The user id for a correct email and password, otherwise null. */
export async function checkPasswordSignIn(
  email: string,
  password: string
): Promise<string | null> {
  const address = normalizeEmail(email);
  if (!address || !password || !isEmailAllowedToSignIn(address)) return null;
  const user = await prisma.user.findFirst({
    where: { email: { equals: address, mode: "insensitive" } },
    select: { id: true, passwordHash: true },
  });
  if (!user?.passwordHash) return null;
  return (await verifyPassword(password, user.passwordHash)) ? user.id : null;
}

/**
 * Whether an allowed address may still choose its first password. Only an
 * address on ALLOWED_EMAILS qualifies, and only until a password exists, so
 * this cannot open sign-up to anyone else or replace a password once set.
 */
export async function canSetFirstPassword(email: string): Promise<boolean> {
  const address = normalizeEmail(email);
  if (!address) return false;
  const allowed = (process.env.ALLOWED_EMAILS ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  if (!allowed.includes(address)) return false;
  const user = await prisma.user.findFirst({
    where: { email: { equals: address, mode: "insensitive" } },
    select: { passwordHash: true },
  });
  return !user?.passwordHash;
}

/** Whether any allowed address still has no password, to show the setup form. */
export async function firstPasswordPending(): Promise<boolean> {
  const allowed = (process.env.ALLOWED_EMAILS ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  for (const address of allowed) {
    if (await canSetFirstPassword(address)) return true;
  }
  return false;
}

/** Sets the first password for an allowed address and returns its user id. */
export async function setFirstPassword(
  email: string,
  password: string
): Promise<string | null> {
  const address = normalizeEmail(email);
  if (password.length < MIN_PASSWORD_LENGTH) return null;
  if (!(await canSetFirstPassword(address))) return null;
  const passwordHash = await hashPassword(password);
  const existing = await prisma.user.findFirst({
    where: { email: { equals: address, mode: "insensitive" } },
    select: { id: true },
  });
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
  return user.id;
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
