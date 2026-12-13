"use server";

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db/client";
import {
  activateNextSavedAccount,
  clearCurrentToken,
  currentToken,
  savedAccounts,
  setCurrentToken,
  writeSavedTokens,
} from "@/lib/account-sessions";

/** Ends the active account's session; another signed-in account takes over if there is one. */
export async function signOutAction(): Promise<void> {
  const session = await auth();
  const token = await currentToken();
  if (token) await prisma.session.deleteMany({ where: { sessionToken: token } });
  const switched = await activateNextSavedAccount(session?.user?.id);
  redirect(switched ? "/dashboard" : "/login");
}

/** Keeps the active account signed in and opens the sign-in page for another one. */
export async function addAccountAction(): Promise<void> {
  const token = await currentToken();
  const others = await savedAccounts();
  await writeSavedTokens([...(token ? [token] : []), ...others.map((a) => a.token)]);
  await clearCurrentToken();
  redirect("/login?add=1");
}

/** Switches to another account that is already signed in on this browser. */
export async function switchAccountAction(userId: string): Promise<void> {
  const session = await auth();
  const token = await currentToken();
  const others = await savedAccounts();
  const target = others.find((a) => a.userId === userId);
  if (!target) redirect(session?.user?.id ? "/dashboard" : "/login");
  const keep = others.filter((a) => a.userId !== userId).map((a) => a.token);
  await writeSavedTokens([...(session?.user?.id && token ? [token] : []), ...keep]);
  await setCurrentToken(target.token, target.expires);
  redirect("/dashboard");
}

export type DeleteAccountState = { error?: "confirm" } | null;

/**
 * Deletes the active account for good. The database cascades the rest: the
 * workspaces it owns, their Instagram connections (with their stored tokens),
 * campaigns, logs and sessions. The person confirms by typing their email.
 */
export async function deleteAccountAction(
  _previous: DeleteAccountState,
  formData: FormData
): Promise<DeleteAccountState> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect("/login");
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
  const typed = String(formData.get("confirm") ?? "").trim().toLowerCase();
  if (!user?.email || typed !== user.email.trim().toLowerCase()) return { error: "confirm" };

  await prisma.user.delete({ where: { id: userId } });
  const switched = await activateNextSavedAccount(userId);
  redirect(switched ? "/dashboard?deleted=1" : "/login?deleted=1");
}
