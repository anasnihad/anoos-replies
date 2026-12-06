import { createHmac } from "node:crypto";

// Fills in the app's own internal secrets when they are not set, so a
// deployment needs no hand-copied keys. Each one is derived from DATABASE_URL,
// which the database integration already stores as a secret: the values stay
// private and stay the same across deploys. A value set in the environment
// always wins, so an existing deployment is unaffected.
//
// This runs when the module is first imported, so any module that reads one of
// these values at load time (lib/auth.ts reads NEXTAUTH_SECRET) imports it
// first. instrumentation.ts imports it too, for routes that read them later.
//
// The webhook verify token only proves to Meta, once, that this address
// answers its subscription check; every webhook payload is still verified with
// the app secret's signature, so its default is a plain, non-secret word.
export function applyDerivedSecrets(): void {
  const base = process.env.DATABASE_URL;
  if (base) {
    const derive = (label: string) =>
      createHmac("sha256", base).update(`anoos:${label}`).digest("hex");

    process.env.NEXTAUTH_SECRET ||= derive("nextauth-secret");
    process.env.CRON_SECRET ||= derive("cron-secret").slice(0, 40);
    process.env.ENCRYPTION_KEY ||= derive("encryption-key");
  }

  process.env.WEBHOOK_VERIFY_TOKEN ||= "anoos-replies-webhook";

  // AUTH_URL is the address the app answers on, and Auth.js already prefers it
  // to NEXTAUTH_URL. Mirroring it here moves every link the app builds (sign-in,
  // Instagram callback, tracked links) to the same address with one variable.
  if (process.env.AUTH_URL) process.env.NEXTAUTH_URL = process.env.AUTH_URL;
}

applyDerivedSecrets();
