import { cookies } from "next/headers";
import { prisma } from "@/lib/db/client";
import { getBaseUrl } from "@/lib/env";
import { sessionCookieName } from "@/lib/meta/sign-in";

/**
 * Several accounts in one browser, like Instagram's account switcher. The
 * active account uses the normal session cookie. The other signed-in accounts
 * keep their session tokens in a second http-only cookie, so switching needs
 * no password and the tokens never reach page scripts.
 */

const SAVED_COOKIE = "anoos_accounts";
const MAX_SAVED = 5;

export type SavedAccount = { token: string; userId: string; email: string; expires: Date };

function secure(): boolean {
  return getBaseUrl().startsWith("https://");
}

export function mainCookieName(): string {
  return sessionCookieName(getBaseUrl());
}

async function readSavedTokens(): Promise<string[]> {
  const raw = (await cookies()).get(SAVED_COOKIE)?.value;
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((t): t is string => typeof t === "string").slice(0, MAX_SAVED) : [];
  } catch {
    return [];
  }
}

/** The saved accounts whose sessions are still valid, one per user. */
export async function savedAccounts(excludeUserId?: string | null): Promise<SavedAccount[]> {
  const tokens = await readSavedTokens();
  if (tokens.length === 0) return [];
  const sessions = await prisma.session.findMany({
    where: { sessionToken: { in: tokens }, expires: { gt: new Date() } },
    select: { sessionToken: true, userId: true, expires: true, user: { select: { email: true } } },
  });
  const seen = new Set<string>();
  const result: SavedAccount[] = [];
  for (const token of tokens) {
    const session = sessions.find((s) => s.sessionToken === token);
    if (!session || seen.has(session.userId) || session.userId === excludeUserId) continue;
    seen.add(session.userId);
    result.push({ token, userId: session.userId, email: session.user.email ?? "", expires: session.expires });
  }
  return result;
}

/** Only valid in a Server Function or Route Handler, where cookies can be set. */
export async function writeSavedTokens(tokens: string[]): Promise<void> {
  const store = await cookies();
  const unique = [...new Set(tokens)].slice(0, MAX_SAVED);
  if (unique.length === 0) {
    store.set(SAVED_COOKIE, "", { httpOnly: true, sameSite: "lax", secure: secure(), path: "/", maxAge: 0 });
    return;
  }
  store.set(SAVED_COOKIE, JSON.stringify(unique), {
    httpOnly: true,
    sameSite: "lax",
    secure: secure(),
    path: "/",
    maxAge: 30 * 24 * 60 * 60,
  });
}

export async function currentToken(): Promise<string | null> {
  return (await cookies()).get(mainCookieName())?.value ?? null;
}

export async function setCurrentToken(token: string, expires: Date): Promise<void> {
  (await cookies()).set(mainCookieName(), token, {
    httpOnly: true,
    sameSite: "lax",
    secure: secure(),
    path: "/",
    expires,
  });
}

export async function clearCurrentToken(): Promise<void> {
  (await cookies()).set(mainCookieName(), "", {
    httpOnly: true,
    sameSite: "lax",
    secure: secure(),
    path: "/",
    maxAge: 0,
  });
}

/**
 * Makes the first saved account the active one, for after sign-out or account
 * deletion. Returns false when no other account is signed in.
 */
export async function activateNextSavedAccount(excludeUserId?: string | null): Promise<boolean> {
  const others = await savedAccounts(excludeUserId);
  const next = others[0];
  if (!next) {
    await clearCurrentToken();
    await writeSavedTokens([]);
    return false;
  }
  await setCurrentToken(next.token, next.expires);
  await writeSavedTokens(others.slice(1).map((a) => a.token));
  return true;
}
