import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, GOOGLE_ENABLED, signIn } from "@/lib/auth";
import { prisma } from "@/lib/db/client";
import { getI18n } from "@/lib/i18n/server";
import { BRAND_NAME } from "@/lib/i18n";
import { LogoMark } from "@/components/site/logo";
import { siteClass } from "@/components/site/shell";
import { MIN_PASSWORD_LENGTH, signUpWithPassword } from "@/lib/password-auth";
import { safeCallbackPath, startSession } from "@/lib/session-cookie";
import "../site.css";

export async function generateMetadata() {
  const { t } = await getI18n();
  return {
    title: t("Create your account"),
    robots: { index: false, follow: false },
  };
}

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ invite?: string; callbackUrl?: string; error?: string }>;
}) {
  const { t, locale } = await getI18n();
  const params = await searchParams;
  const inviteToken = params.invite?.trim() || null;
  const safeCallback = safeCallbackPath(
    params.callbackUrl ?? (inviteToken ? `/invite/${inviteToken}` : null)
  );

  const session = await auth();
  if (session?.user?.id) redirect(safeCallback);

  // The invite link fixes the address, so the person cannot pick another one.
  const invitation = inviteToken
    ? await prisma.workspaceInvitation.findUnique({
        where: { token: inviteToken },
        select: { email: true, status: true, expiresAt: true },
      })
    : null;
  const invitedEmail =
    invitation && invitation.status === "PENDING" && invitation.expiresAt > new Date()
      ? invitation.email
      : null;

  const backQuery = new URLSearchParams();
  if (inviteToken) backQuery.set("invite", inviteToken);
  if (params.callbackUrl) backQuery.set("callbackUrl", safeCallback);

  const notice =
    params.error === "short"
      ? t("The password must be at least {n} characters.", { n: String(MIN_PASSWORD_LENGTH) })
      : params.error === "mismatch"
        ? t("The two passwords do not match.")
        : params.error === "not_allowed"
          ? t("This email is not invited. Ask the owner for an invitation.")
          : params.error === "exists"
            ? t("This email already has an account. Sign in instead.")
            : null;

  async function createAccount(formData: FormData) {
    "use server";
    const fail = (reason: string) => {
      const query = new URLSearchParams(backQuery);
      query.set("error", reason);
      redirect(`/signup?${query.toString()}`);
    };
    const password = String(formData.get("password") ?? "");
    if (password.length < MIN_PASSWORD_LENGTH) fail("short");
    if (password !== String(formData.get("confirm") ?? "")) fail("mismatch");
    const email = invitedEmail ?? String(formData.get("email") ?? "");
    const result = await signUpWithPassword(email, password, inviteToken);
    if (!result.ok) {
      if (result.reason === "not_allowed") await new Promise((resolve) => setTimeout(resolve, 800));
      return fail(result.reason);
    }
    await startSession(result.userId);
    redirect(inviteToken ? "/dashboard" : safeCallback);
  }

  async function signUpWithGoogle() {
    "use server";
    await signIn("google", { redirectTo: inviteToken ? "/dashboard" : safeCallback });
  }

  const loginHref =
    safeCallback === "/dashboard" ? "/login" : `/login?callbackUrl=${encodeURIComponent(safeCallback)}`;

  return (
    <div className={`${siteClass} auth`}>
      <div style={{ width: "100%", maxWidth: 416 }}>
        <div className="auth-card">
          <div>
            <div className="auth-head">
              <p className="auth-chip caption-4">{t("Instagram auto-replies")}</p>
              <h1 className="wordmark" dir="ltr" style={{ fontSize: 30, lineHeight: "40px" }}>
                <LogoMark className="wordmark-mark" />
                <span>{BRAND_NAME[locale]}</span>
              </h1>
              <p className="heading-6" style={{ fontWeight: 300, marginTop: 12 }}>{t("Create your account")}</p>
              <p className="body-6 muted">{t("Only people the owner invited can create an account.")}</p>
            </div>

            {notice && <p className="notice body-6">{notice}</p>}

            {GOOGLE_ENABLED && (
              <form action={signUpWithGoogle}>
                <button type="submit" className="btn button-md" style={{ width: "100%" }}>
                  {t("Sign up with Google")}
                </button>
                <p className="caption-4 muted" style={{ textAlign: "center" }}>{t("or")}</p>
              </form>
            )}

            <form action={createAccount}>
              <div className="field">
                <label htmlFor="su-email">{t("Email")}</label>
                <input
                  id="su-email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  inputMode="email"
                  placeholder="you@company.com"
                  className="input"
                  dir="ltr"
                  defaultValue={invitedEmail ?? undefined}
                  readOnly={Boolean(invitedEmail)}
                />
              </div>
              <div className="field">
                <label htmlFor="su-password">{t("New password")}</label>
                <input id="su-password" name="password" type="password" required minLength={MIN_PASSWORD_LENGTH} autoComplete="new-password" className="input" dir="ltr" />
              </div>
              <div className="field">
                <label htmlFor="su-confirm">{t("Confirm password")}</label>
                <input id="su-confirm" name="confirm" type="password" required minLength={MIN_PASSWORD_LENGTH} autoComplete="new-password" className="input" dir="ltr" />
              </div>
              <button type="submit" className="btn btn-primary button-md">
                {t("Create account")}
              </button>
            </form>

            <p className="body-6" style={{ textAlign: "center" }}>
              {t("Already have an account?")}{" "}
              <Link href={loginHref} style={{ textDecoration: "underline" }}>
                {t("Sign in")}
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
