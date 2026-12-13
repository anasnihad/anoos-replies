import { createHash, randomBytes } from "crypto";
import { prisma } from "@/lib/db/client";
import { getBaseUrl } from "@/lib/env";
import { canEmailAnyone, sendMail } from "@/lib/mail";
import { confirmEmailMessage } from "@/lib/mail-templates";

/**
 * Confirming the address of an account made with a password. The link carries
 * a random token; only its hash is stored, in the same table Auth.js uses for
 * magic links, under its own identifier prefix so the two never mix.
 */

const PREFIX = "verify-email:";
const LIFETIME_MS = 24 * 60 * 60 * 1000;
const RESEND_GAP_MS = 60 * 1000;

const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const normalize = (email: string) => email.trim().toLowerCase();

/** New password accounts must confirm their email whenever email can reach them. */
export function emailConfirmationRequired(): boolean {
  return canEmailAnyone();
}

export function confirmationLink(email: string, token: string): string {
  const query = new URLSearchParams({ email: normalize(email), token });
  return `${getBaseUrl()}/verify-email?${query.toString()}`;
}

/**
 * Emails a fresh confirmation link to an account that still needs one. Does
 * nothing for an unknown or already confirmed address, or within a minute of
 * the last link, so it cannot be used to flood an inbox.
 */
export async function sendConfirmationEmail(email: string): Promise<boolean> {
  const address = normalize(email);
  const user = await prisma.user.findFirst({
    where: { email: { equals: address, mode: "insensitive" } },
    select: { emailVerified: true, passwordHash: true },
  });
  if (!user || user.emailVerified || !user.passwordHash) return false;

  const identifier = PREFIX + address;
  const latest = await prisma.verificationToken.findFirst({
    where: { identifier },
    orderBy: { expires: "desc" },
    select: { expires: true },
  });
  if (latest && latest.expires.getTime() - LIFETIME_MS > Date.now() - RESEND_GAP_MS) return false;

  const token = randomBytes(32).toString("hex");
  await prisma.$transaction([
    prisma.verificationToken.deleteMany({ where: { identifier } }),
    prisma.verificationToken.create({
      data: { identifier, token: hash(token), expires: new Date(Date.now() + LIFETIME_MS) },
    }),
  ]);
  return sendMail({ to: address, ...confirmEmailMessage(confirmationLink(address, token)) });
}

/** Confirms the address for a valid link and returns the user id, else null. */
export async function confirmEmail(email: string, token: string): Promise<string | null> {
  const address = normalize(email);
  if (!address || !/^[a-f0-9]{64}$/.test(token)) return null;
  const identifier = PREFIX + address;
  const record = await prisma.verificationToken.findUnique({
    where: { identifier_token: { identifier, token: hash(token) } },
  });
  if (!record || record.expires.getTime() < Date.now()) return null;
  const user = await prisma.user.findFirst({
    where: { email: { equals: address, mode: "insensitive" } },
    select: { id: true, emailVerified: true },
  });
  if (!user) return null;
  await prisma.$transaction([
    prisma.verificationToken.deleteMany({ where: { identifier } }),
    ...(user.emailVerified
      ? []
      : [prisma.user.update({ where: { id: user.id }, data: { emailVerified: new Date() } })]),
  ]);
  return user.id;
}
