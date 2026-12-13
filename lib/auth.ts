import "@/lib/derived-secrets";
import NextAuth, { type NextAuthConfig } from "next-auth";
import Nodemailer from "next-auth/providers/nodemailer";
import Resend from "next-auth/providers/resend";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/db/client";
import { ensureWorkspaceForUser, getPrimaryWorkspace } from "@/lib/workspace";
import { mayEnter } from "@/lib/access";
import { mailFrom, sendMail, smtpServer as smtpServerFor } from "@/lib/mail";
import { signInLinkMessage } from "@/lib/mail-templates";

/**
 * Sign-up with a password does not prove the address belongs to the person.
 * When the real owner of the address arrives through Google, which does prove
 * it, a password set by someone else on that unverified account is removed
 * and its sessions end, before Google joins the account.
 */
async function claimUnverifiedAccount(email: string): Promise<void> {
  const existing = await prisma.user.findFirst({
    where: { email: { equals: email.trim(), mode: "insensitive" } },
    select: { id: true, passwordHash: true, emailVerified: true },
  });
  if (!existing) return;
  if (existing.passwordHash && !existing.emailVerified) {
    await prisma.$transaction([
      prisma.user.update({
        where: { id: existing.id },
        data: { passwordHash: null, emailVerified: new Date() },
      }),
      prisma.session.deleteMany({ where: { userId: existing.id } }),
    ]);
  } else if (!existing.emailVerified) {
    await prisma.user.update({ where: { id: existing.id }, data: { emailVerified: new Date() } });
  }
}

type AdapterPrismaClient = Parameters<typeof PrismaAdapter>[0];

// Magic links go out through Gmail (GMAIL_USER + GMAIL_APP_PASSWORD) or any
// SMTP server when one is set (see lib/mail.ts), otherwise through Resend.
const emailFrom = mailFrom();
const smtpServer = smtpServerFor();

/** Sends the sign-in link as the Arabic ANOOS SH R email instead of Auth.js's default. */
async function sendSignInLink({ identifier, url }: { identifier: string; url: string }): Promise<void> {
  const sent = await sendMail({ to: identifier, ...signInLinkMessage(url) });
  if (!sent) throw new Error("The sign-in email could not be sent.");
}

/**
 * Provider id the login form has to sign in with. It differs per transport,
 * so it is derived here rather than hardcoded at the call site.
 */
export const EMAIL_PROVIDER_ID = smtpServer ? "nodemailer" : "resend";

const googleId = process.env.AUTH_GOOGLE_ID;
const googleSecret = process.env.AUTH_GOOGLE_SECRET;

/** The Google button shows only once a Google OAuth client is configured. */
export const GOOGLE_ENABLED = Boolean(googleId && googleSecret);

export const authConfig = {
  adapter: PrismaAdapter(prisma as unknown as AdapterPrismaClient),
  providers: [
    smtpServer
      ? Nodemailer({ server: smtpServer, from: emailFrom, sendVerificationRequest: sendSignInLink })
      : process.env.RESEND_API_KEY
        ? Resend({ apiKey: process.env.RESEND_API_KEY, from: emailFrom, sendVerificationRequest: sendSignInLink })
        : // No mail service yet: the sign-in link is written to the server
          // log instead of an inbox. Only the deployment's owner can read
          // those logs, and ALLOWED_EMAILS still decides who may ask for one.
          {
            id: "resend",
            type: "email" as const,
            name: "Email",
            from: emailFrom,
            maxAge: 60 * 60,
            options: {},
            async sendVerificationRequest({ identifier, url }: { identifier: string; url: string }) {
              console.log(`[anoos-login] sign-in link for ${identifier}: ${url}`);
            },
          },
    ...(GOOGLE_ENABLED
      ? [
          Google({
            clientId: googleId,
            clientSecret: googleSecret,
            // Google has verified the address, so it may join the account
            // that the same address already made with a password.
            allowDangerousEmailAccountLinking: true,
          }),
        ]
      : []),
  ],
  callbacks: {
    // Runs before the magic link is sent, so a blocked address never receives
    // one, and again when the link is verified.
    // With Google it runs before the account is created, so an address the
    // owner did not choose never gets one.
    async signIn({ user, account, profile }) {
      if (account?.provider === "google" && profile?.email_verified === false) {
        return false;
      }
      const email = user?.email ?? profile?.email;
      if (!(await mayEnter(email))) return false;
      if (account?.provider === "google" && email) {
        await claimUnverifiedAccount(email);
      }
      return true;
    },
    async session({ session, user }) {
      if (session.user) {
        session.user.id = user.id;
      }
      return session;
    },
  },
  events: {
    async createUser({ user }) {
      if (user.id) {
        await ensureWorkspaceForUser(user.id, user.email);
      }
    },
  },
  pages: {
    signIn: "/login",
    error: "/login",
    verifyRequest: "/verify-request",
  },
  session: {
    strategy: "database",
  },
  trustHost: true,
  secret: process.env.NEXTAUTH_SECRET,
} satisfies NextAuthConfig;

export const { handlers, auth, signIn, signOut } = NextAuth(authConfig);

export async function getCurrentUserId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}

export async function getCurrentWorkspaceId(): Promise<string | null> {
  const userId = await getCurrentUserId();
  if (!userId) return null;

  const workspace = await getPrimaryWorkspace(userId);
  if (workspace) return workspace.id;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true },
  });

  const createdWorkspace = await ensureWorkspaceForUser(userId, user?.email);
  return createdWorkspace.id;
}
