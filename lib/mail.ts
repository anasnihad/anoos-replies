import nodemailer from "nodemailer";
import type SMTPTransport from "nodemailer/lib/smtp-transport";

/**
 * How ANOOS SH R sends email, in this order:
 * 1. A Gmail account with an app password (GMAIL_USER + GMAIL_APP_PASSWORD):
 *    free, needs no domain, and reaches any inbox (Gmail allows about 500 a day).
 * 2. Any SMTP server (EMAIL_SERVER).
 * 3. Resend (RESEND_API_KEY). Without a verified domain Resend only delivers
 *    to the Resend account's own address, so it is not enough for sign-ups.
 * With none of these, the message is written to the server log.
 */

const gmailUser = () => (process.env.GMAIL_USER ?? "").trim();
const gmailPassword = () => (process.env.GMAIL_APP_PASSWORD ?? "").replace(/\s+/g, "");

/** The SMTP server for magic links and confirmation emails, if one is set. */
export function smtpServer(): string | SMTPTransport.Options | null {
  if (gmailUser() && gmailPassword()) {
    return {
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user: gmailUser(), pass: gmailPassword() },
    };
  }
  return process.env.EMAIL_SERVER || null;
}

/** The sender shown on every email. Gmail only sends as the account itself. */
export function mailFrom(): string {
  if (gmailUser() && gmailPassword()) return `ANOOS SH R <${gmailUser()}>`;
  return process.env.EMAIL_FROM ?? "ANOOS SH R <onboarding@resend.dev>";
}

/**
 * Whether email can reach any address, so new accounts can be asked to
 * confirm theirs. Resend counts only once its domain is verified
 * (RESEND_DOMAIN_VERIFIED=1), since before that it reaches only its owner.
 */
export function canEmailAnyone(): boolean {
  return Boolean(smtpServer()) || (Boolean(process.env.RESEND_API_KEY) && process.env.RESEND_DOMAIN_VERIFIED === "1");
}

export type MailMessage = { to: string; subject: string; html: string; text: string };

/** Sends one email. Returns false when no service took it. */
export async function sendMail(message: MailMessage): Promise<boolean> {
  const server = smtpServer();
  try {
    if (server) {
      const transport = nodemailer.createTransport(server);
      await transport.sendMail({ from: mailFrom(), ...message });
      return true;
    }
    if (process.env.RESEND_API_KEY) {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ from: mailFrom(), ...message }),
      });
      if (response.ok) return true;
      console.error(`[anoos-mail] Resend refused the email to ${message.to}: ${response.status}`);
      return false;
    }
  } catch (error) {
    console.error(`[anoos-mail] sending to ${message.to} failed`, error);
    return false;
  }
  console.log(`[anoos-mail] no mail service; email to ${message.to}: ${message.text}`);
  return false;
}
