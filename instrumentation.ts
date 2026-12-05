// Fills in the app's own internal secrets when they are not set, so a
// deployment needs no hand-copied keys. Each one is derived from DATABASE_URL,
// which the database integration already stores as a secret: the values stay
// private and stay the same across deploys. A value set in the environment
// always wins, so an existing deployment is unaffected.
//
// The webhook verify token only proves to Meta, once, that this address
// answers its subscription check; every webhook payload is still verified with
// the app secret's signature, so its default is a plain, non-secret word.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const base = process.env.DATABASE_URL;
  if (base) {
    const { createHmac } = await import("node:crypto");
    const derive = (label: string) =>
      createHmac("sha256", base).update(`anoos:${label}`).digest("hex");

    process.env.NEXTAUTH_SECRET ||= derive("nextauth-secret");
    process.env.CRON_SECRET ||= derive("cron-secret").slice(0, 40);
    process.env.ENCRYPTION_KEY ||= derive("encryption-key");
  }

  process.env.WEBHOOK_VERIFY_TOKEN ||= "anoos-replies-webhook";
}
