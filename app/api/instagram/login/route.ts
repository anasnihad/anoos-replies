import { NextResponse } from "next/server";
import { getBaseUrl, getMissingInstagramOAuthEnv } from "@/lib/env";
import { createOAuthState, getAuthorizationUrl } from "@/lib/meta/oauth";
import { META_SIGN_IN_STATE } from "@/lib/meta/sign-in";

// Starts "Sign in with Instagram": the same Meta login used to connect an
// account, sent back to the same registered callback. The callback signs the
// person in only if the Instagram account they choose is already connected to
// a workspace here, so it adds no new way to create an account.
export async function GET() {
  if (getMissingInstagramOAuthEnv().length > 0) {
    return NextResponse.redirect(`${getBaseUrl()}/login?meta=unavailable`);
  }
  const redirectUri = `${getBaseUrl()}/api/instagram/callback`;
  const state = createOAuthState(META_SIGN_IN_STATE);
  return NextResponse.redirect(getAuthorizationUrl(redirectUri, state));
}
