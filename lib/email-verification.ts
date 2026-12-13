import { createHash, randomBytes } from "crypto";
import { prisma } from "@/lib/db/client";
import { getBaseUrl } from "@/lib/env";
import { canEmailAnyone, sendMail } from "@/lib/mail";

/**
 * Confirming the address of an account made with a password. The link carries
 * a random token; only its hash is stored, in the same table Auth.js uses for
 * magic links, under its own identifier prefix so the two never mix.
 */

const PREFIX = "verify-email:";
const LIFETIME_MS = 24 * 60 * 60 * 1000;
const RESEND_GAP_MS = 60 * 1000;

const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const normalize = (email: string) => email.trim().toLowerCase();

/** New password accounts must confirm their email whenever email can reach them. */
export function emailConfirmationRequired(): boolean {
  return canEmailAnyone();
}

export function confirmationLink(email: string, token: string): string {
  const query = new URLSearchParams({ email: normalize(email), token });
  return `${getBaseUrl()}/verify-email?${query.toString()}`;
}

function messageFor(link: string) {
  const subject = "أكد بريدك في ANOOS SH R";
  const text = [
    "أهلا،",
    "اضغط الرابط لتأكيد بريدك وتفعيل حسابك في ANOOS SH R:",
    link,
    "الرابط صالح 24 ساعة. إذا ما أنشأت حسابا، تجاهل هذه الرسالة.",
  ].join("\n\n");
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
  <body style="margin:0;background:#03060d;font-family:Tahoma,Arial,sans-serif;color:#e8eefc">
    <div style="max-width:480px;margin:0 auto;padding:32px 20px;text-align:center">
      <p style="font-size:22px;letter-spacing:4px;color:#ffffff;margin:0 0 24px" dir="ltr">&#10022; ANOOS SH R</p>
      <div style="background:#08101f;border:1px solid #18284a;border-radius:20px;padding:28px 22px">
        <p style="font-size:20px;margin:0 0 12px;color:#ffffff">أكد بريدك</p>
        <p style="font-size:15px;line-height:26px;margin:0 0 24px;color:#8ea2c4">اضغط الزر لتأكيد بريدك وتفعيل حسابك.</p>
        <a href="${link}" style="display:inline-block;background:#2f7bf6;color:#ffffff;text-decoration:none;font-size:16px;padding:14px 32px;border-radius:999px">تأكيد البريد</a>
        <p style="font-size:13px;line-height:22px;margin:24px 0 0;color:#8ea2c4">الرابط صالح 24 ساعة. إذا ما أنشأت حسابا، تجاهل هذه الرسالة.</p>
      </div>
    </div>
  </body>
</html>`;
  return { subject, text, html };
}

/**
 * Emails a fresh confirmation link to an account that still needs one. Does
 * nothing for an unknown or already confirmed address, or within a minute of
 * the last link, so it cannot be used to flood an inbox.
 */
export async function sendConfirmationEmail(email: string): Promise<boolean> {
  const address = normalize(email);
  const user = await prisma.user.findFirst({
    where: { email: { equals: address, mode: "insensitive" } },
    select: { emailVerified: true, passwordHash: true },
  });
  if (!user || user.emailVerified || !user.passwordHash) return false;

  const identifier = PREFIX + address;
  const latest = await prisma.verificationToken.findFirst({
    where: { identifier },
    orderBy: { expires: "desc" },
    select: { expires: true },
  });
  if (latest && latest.expires.getTime() - LIFETIME_MS > Date.now() - RESEND_GAP_MS) return false;

  const token = randomBytes(32).toString("hex");
  await prisma.$transaction([
    prisma.verificationToken.deleteMany({ where: { identifier } }),
    prisma.verificationToken.create({
      data: { identifier, token: hash(token), expires: new Date(Date.now() + LIFETIME_MS) },
    }),
  ]);
  return sendMail({ to: address, ...messageFor(confirmationLink(address, token)) });
}

/** Confirms the address for a valid link and returns the user id, else null. */
export async function confirmEmail(email: string, token: string): Promise<string | null> {
  const address = normalize(email);
  if (!address || !/^[a-f0-9]{64}$/.test(token)) return null;
  const identifier = PREFIX + address;
  const record = await prisma.verificationToken.findUnique({
    where: { identifier_token: { identifier, token: hash(token) } },
  });
  if (!record || record.expires.getTime() < Date.now()) return null;
  const user = await prisma.user.findFirst({
    where: { email: { equals: address, mode: "insensitive" } },
    select: { id: true, emailVerified: true },
  });
  if (!user) return null;
  await prisma.$transaction([
    prisma.verificationToken.deleteMany({ where: { identifier } }),
    ...(user.emailVerified
      ? []
      : [prisma.user.update({ where: { id: user.id }, data: { emailVerified: new Date() } })]),
  ]);
  return user.id;
}
