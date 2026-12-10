import { randomBytes } from "crypto";
import { prisma } from "@/lib/db/client";
import { isUnifiedLogin } from "@/lib/env";
import {
  getAssignedInstagramAccounts,
  getLongLivedToken,
  getUserInfo,
} from "@/lib/meta/client";
import { exchangeCodeForToken } from "@/lib/meta/oauth";

/** OAuth state marker for "Sign in with Instagram" instead of connecting. */
export const META_SIGN_IN_STATE = "__meta_sign_in__";

const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

/** The cookie Auth.js reads for a database session on this host. */
export function sessionCookieName(baseUrl: string): string {
  return baseUrl.startsWith("https://")
    ? "__Secure-authjs.session-token"
    : "authjs.session-token";
}

/**
 * Turns a Meta login code into an Auth.js session for the owner of the
 * workspace that already has one of the chosen Instagram accounts connected.
 * Returns null when none of those accounts is connected here, so this can
 * never create a user or a workspace.
 */
export async function createSessionFromMetaCode(
  code: string,
  redirectUri: string
): Promise<{ sessionToken: string; expires: Date } | null> {
  const unifiedLogin = isUnifiedLogin();
  const { accessToken: codeToken } = await exchangeCodeForToken(code, redirectUri);

  let accessToken = codeToken;
  let accountIds: (string | undefined)[] = [undefined];
  if (unifiedLogin) {
    accountIds = (await getAssignedInstagramAccounts(accessToken)).map(
      (account) => account.id
    );
  } else {
    accessToken = (await getLongLivedToken(codeToken)).accessToken;
  }

  const auth = { accessToken, unifiedLogin };
  const instagramIds: string[] = [];
  for (const accountId of accountIds) {
    const info = await getUserInfo(auth, accountId);
    instagramIds.push(info.user_id ?? info.id);
  }
  if (instagramIds.length === 0) return null;

  const account = await prisma.instagramAccount.findFirst({
    where: { instagramId: { in: instagramIds } },
    select: { workspaceId: true },
  });
  if (!account) return null;

  const owner = await prisma.workspaceMember.findFirst({
    where: { workspaceId: account.workspaceId, role: "OWNER" },
    orderBy: { createdAt: "asc" },
    select: { userId: true },
  });
  if (!owner) return null;

  const sessionToken = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + SESSION_MAX_AGE_MS);
  await prisma.session.create({
    data: { sessionToken, userId: owner.userId, expires },
  });
  return { sessionToken, expires };
}
