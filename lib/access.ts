import { prisma } from "@/lib/db/client";

/**
 * Who may get into ANOOS SH R.
 *
 * Anyone with a Gmail or iCloud address may create an account (email and
 * password, or Google). Only someone with an account can sign in. The helpers below about
 * allow-lists and invitations are kept for the team and invite features.
 */

export function normalizeEmail(email: string | null | undefined): string {
  return (email ?? "").trim().toLowerCase();
}

export function allowListedEmails(): string[] {
  return (process.env.ALLOWED_EMAILS ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
}

export function isAllowListed(email: string | null | undefined): boolean {
  const address = normalizeEmail(email);
  return Boolean(address) && allowListedEmails().includes(address);
}

export async function hasPendingInvitation(email: string | null | undefined): Promise<boolean> {
  const address = normalizeEmail(email);
  if (!address) return false;
  const invitation = await prisma.workspaceInvitation.findFirst({
    where: { email: address, status: "PENDING", expiresAt: { gt: new Date() } },
    select: { id: true },
  });
  return Boolean(invitation);
}

/** An account that still belongs to a workspace (a removed member does not). */
export async function hasActiveAccount(email: string | null | undefined): Promise<boolean> {
  const address = normalizeEmail(email);
  if (!address) return false;
  const user = await prisma.user.findFirst({
    where: { email: { equals: address, mode: "insensitive" } },
    select: { _count: { select: { workspaceMembers: true } } },
  });
  return Boolean(user && user._count.workspaceMembers > 0);
}

/**
 * Whether this address may sign in (Google, email link or password). Sign-up
 * is open to everyone, so any real address may; the password itself is still
 * checked by the password sign-in.
 */
export async function mayEnter(email: string | null | undefined): Promise<boolean> {
  return isPlausibleEmail(normalizeEmail(email));
}

/**
 * Whether this address may create an account with a password: anyone. An
 * invitation token, when given, only decides which workspace they join.
 */
export async function maySignUp(
  email: string | null | undefined,
  _inviteToken?: string | null
): Promise<boolean> {
  return isPlausibleEmail(normalizeEmail(email));
}

/** Accounts are for Gmail and Apple iCloud addresses only. */
export const ALLOWED_EMAIL_DOMAINS = ["gmail.com", "googlemail.com", "icloud.com", "me.com", "mac.com"];

function isPlausibleEmail(address: string): boolean {
  if (address.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return false;
  const domain = address.slice(address.lastIndexOf("@") + 1);
  return ALLOWED_EMAIL_DOMAINS.includes(domain);
}
