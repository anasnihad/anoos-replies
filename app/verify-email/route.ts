import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { confirmEmail } from "@/lib/email-verification";
import { startSession } from "@/lib/session-cookie";

/**
 * The link in the confirmation email lands here. A valid link confirms the
 * address, signs the person in and opens the dashboard; an expired or used
 * one returns to the sign-in page, which offers to send a new link.
 */
export async function GET(request: NextRequest) {
  const email = request.nextUrl.searchParams.get("email") ?? "";
  const token = request.nextUrl.searchParams.get("token") ?? "";
  const userId = await confirmEmail(email, token);
  if (!userId) {
    redirect(`/login?verify=invalid&email=${encodeURIComponent(email)}`);
  }
  await startSession(userId);
  redirect("/dashboard?welcome=1");
}
