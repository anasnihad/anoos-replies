import { cookies } from "next/headers";
import { getBaseUrl } from "@/lib/env";
import { sessionCookieName } from "@/lib/meta/sign-in";
import { createSessionForUser } from "@/lib/password-auth";

/**
 * Signs a user in by creating the same database session Auth.js uses. Call it
 * only from a Server Function, where cookies can be set.
 */
export async function startSession(userId: string): Promise<void> {
  const created = await createSessionForUser(userId);
  const base = getBaseUrl();
  (await cookies()).set(sessionCookieName(base), created.sessionToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: base.startsWith("https://"),
    path: "/",
    expires: created.expires,
  });
}

/** A callback that stays on this site: a relative path, never "//host". */
export function safeCallbackPath(value: string | null | undefined, fallback = "/dashboard"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return fallback;
  }
  return value;
}
