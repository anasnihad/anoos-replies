import { prisma } from "@/lib/db/client";

/**
 * Who may get into Anoos Replies.
 *
 * The site is closed: only someone with an account can sign in, and only the
 * owner decides who may create one. An address can create an account when it
 * is on ALLOWED_EMAILS or holds an invitation from Settings → Team. Once the
 * account exists, its owner signs in with Google or with email and password.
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

/** Before anyone has an account, the very first one may be created freely. */
async function isFirstAccount(): Promise<boolean> {
  if (allowListedEmails().length > 0) return false;
  return (await prisma.user.count()) === 0;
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
 * Whether this address may sign in (Google, email link or password). It is
 * also the check Google runs before it creates an account, so an address the
 * owner did not choose never gets one.
 */
export async function mayEnter(email: string | null | undefined): Promise<boolean> {
  const address = normalizeEmail(email);
  if (!address) return false;
  if (isAllowListed(address)) return true;
  if (await hasActiveAccount(address)) return true;
  if (await hasPendingInvitation(address)) return true;
  return isFirstAccount();
}

/**
 * Whether this address may create an account with a password. An invitation
 * counts only with its own token (from the invite link), so knowing that an
 * address was invited is not enough to claim it.
 */
export async function maySignUp(
  email: string | null | undefined,
  inviteToken?: string | null
): Promise<boolean> {
  const address = normalizeEmail(email);
  if (!address) return false;
  if (isAllowListed(address)) return true;
  if (inviteToken) {
    const invitation = await prisma.workspaceInvitation.findUnique({
      where: { token: inviteToken },
      select: { email: true, status: true, expiresAt: true },
    });
    if (
      invitation &&
      invitation.status === "PENDING" &&
      invitation.expiresAt > new Date() &&
      normalizeEmail(invitation.email) === address
    ) {
      return true;
    }
  }
  return isFirstAccount();
}
