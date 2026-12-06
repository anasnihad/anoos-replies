// Fills in the app's internal secrets at server start; see
// lib/derived-secrets.ts for how and why.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  await import("@/lib/derived-secrets");
}
