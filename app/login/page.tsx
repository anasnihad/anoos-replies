import { EMAIL_PROVIDER_ID, signIn } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { BRAND_NAME } from "@/lib/i18n";
import { getCampaignTemplate } from "@/lib/templates/campaign-templates";
import { DemoNotice } from "@/components/demo-notice";
import { isPublicDemoHost } from "@/lib/env";
import { LogoMark } from "@/components/site/logo";
import { siteClass } from "@/components/site/shell";
import Link from "next/link";
import { ArrowUpRightIcon, CaretLeftIcon } from "@/components/site/icons";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getBaseUrl } from "@/lib/env";
import {
  checkPasswordSignIn,
  createSessionForUser,
  firstPasswordPending,
  MIN_PASSWORD_LENGTH,
  setFirstPassword,
} from "@/lib/password-auth";
import { sessionCookieName } from "@/lib/meta/sign-in";
import "../site.css";

const GITHUB_URL = "https://github.com/diwenne/openreply";
const SETUP_DOCS_URL = `${GITHUB_URL}/blob/main/docs/setup.md`;

export async function generateMetadata() {
  const { t } = await getI18n();
  return {
    title: t("Login - OpenReply"),
    description: t("Sign in to manage Instagram comment-to-DM campaigns."),
  };
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{
    checkEmail?: string;
    callbackUrl?: string;
    template?: string;
    meta?: string;
    pw?: string;
  }>;
}) {
  const { t, locale } = await getI18n();
  if (await isPublicDemoHost()) {
    return (
      <div className={`${siteClass} auth`}>
        <Link href="/" className="auth-back body-5">
          <CaretLeftIcon /> Back to home
        </Link>
        <div className="auth-card">
          <div>
            <div className="auth-head">
              <h1 className="heading-5">{t("Sign-in is off on this demo")}</h1>
              <p className="body-6">
                {t("This is the public demo — it doesn’t create real accounts or send DMs. To use OpenReply for real, clone it and run your own instance with your own Meta app and domain.")}
              </p>
            </div>
            <a
              href={SETUP_DOCS_URL}
              target="_blank"
              rel="noreferrer"
              className="btn btn-primary button-md"
            >
              {t("Clone it yourself")} <ArrowUpRightIcon />
            </a>
          </div>
        </div>
      </div>
    );
  }

  const params = await searchParams;
  const checkEmail = params.checkEmail === "1";
  const selectedTemplate = getCampaignTemplate(params.template);
  const templateCallbackUrl = selectedTemplate
    ? `/campaigns/new?template=${selectedTemplate.slug}`
    : null;
  const callbackUrl = params.callbackUrl ?? templateCallbackUrl ?? "/dashboard";
  const metaNotice =
    params.meta === "not_connected"
      ? t("That Instagram account is not connected to this app yet.")
      : params.meta === "failed" || params.meta === "unavailable"
        ? t("Instagram sign-in did not work. Try again, or use email.")
        : null;

  const settingUp = await firstPasswordPending();
  const emailEnabled = Boolean(process.env.RESEND_API_KEY || process.env.EMAIL_SERVER);
  const pwNotice =
    params.pw === "wrong"
      ? t("Wrong email or password.")
      : params.pw === "short"
        ? t("The password must be at least {n} characters.", { n: String(MIN_PASSWORD_LENGTH) })
        : params.pw === "mismatch"
          ? t("The two passwords do not match.")
          : params.pw === "setup"
            ? t("This email cannot set a password here.")
            : null;
  const safeCallback = callbackUrl.startsWith("/") && !callbackUrl.startsWith("//") ? callbackUrl : "/dashboard";

  async function startSession(userId: string) {
    "use server";
    const created = await createSessionForUser(userId);
    const base = getBaseUrl();
    (await cookies()).set(sessionCookieName(base), created.sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: base.startsWith("https://"),
      path: "/",
      expires: created.expires,
    });
  }

  async function signInWithPassword(formData: FormData) {
    "use server";
    const userId = await checkPasswordSignIn(
      String(formData.get("email") ?? ""),
      String(formData.get("password") ?? "")
    );
    if (!userId) {
      await new Promise((resolve) => setTimeout(resolve, 800));
      redirect("/login?pw=wrong");
    }
    await startSession(userId);
    redirect(safeCallback);
  }

  async function createPassword(formData: FormData) {
    "use server";
    const password = String(formData.get("password") ?? "");
    if (password.length < MIN_PASSWORD_LENGTH) redirect("/login?pw=short");
    if (password !== String(formData.get("confirm") ?? "")) redirect("/login?pw=mismatch");
    const userId = await setFirstPassword(String(formData.get("email") ?? ""), password);
    if (!userId) redirect("/login?pw=setup");
    await startSession(userId);
    redirect("/dashboard");
  }

  async function sendMagicLink(formData: FormData) {
    "use server";
    await signIn(EMAIL_PROVIDER_ID, {
      email: String(formData.get("email") ?? ""),
      redirectTo: callbackUrl,
    });
  }

  return (
    <div className={`${siteClass} auth`}>
      <div style={{ width: "100%", maxWidth: 416 }}>
        <DemoNotice variant="panel" />
        <div className="auth-card">
          <div>
            <div className="auth-head">
              <h1 className={checkEmail ? "heading-5" : "wordmark"} style={checkEmail ? undefined : { fontSize: 32, lineHeight: "40px" }}>
                {checkEmail ? (
                  t("Check your email")
                ) : (
                  <>
                    <LogoMark className="wordmark-mark" />
                    <span>{BRAND_NAME[locale]}</span>
                  </>
                )}
              </h1>
              <p className="body-6">
                {checkEmail
                  ? t("We sent you a secure sign-in link. Open it on this device to continue.")
                  : selectedTemplate
                    ? t("Sign in to use the {name} template.", { name: selectedTemplate.title })
                    : settingUp
                      ? t("Create your password once, then sign in with your email and password on any device.")
                      : t("Sign in with your email and password.")}
              </p>
            </div>

            {selectedTemplate && !checkEmail && (
              <div className="notice body-6">
                <span className="caption-4 muted">{t("Template selected")}</span>
                <p className="body-4">{selectedTemplate.title}</p>
              </div>
            )}

            {!checkEmail && pwNotice && <p className="notice body-6">{pwNotice}</p>}

            {!checkEmail && (
              <form action={settingUp ? createPassword : signInWithPassword}>
                <div className="field">
                  <label htmlFor="pw-email">{t("Email")}</label>
                  <input id="pw-email" name="email" type="email" required autoComplete="email" inputMode="email" placeholder="you@company.com" className="input" dir="ltr" />
                </div>
                <div className="field">
                  <label htmlFor="pw-password">{settingUp ? t("New password") : t("Password")}</label>
                  <input id="pw-password" name="password" type="password" required minLength={settingUp ? MIN_PASSWORD_LENGTH : undefined} autoComplete={settingUp ? "new-password" : "current-password"} className="input" dir="ltr" />
                </div>
                {settingUp && (
                  <div className="field">
                    <label htmlFor="pw-confirm">{t("Confirm password")}</label>
                    <input id="pw-confirm" name="confirm" type="password" required minLength={MIN_PASSWORD_LENGTH} autoComplete="new-password" className="input" dir="ltr" />
                  </div>
                )}
                <button type="submit" className="btn btn-primary button-md">
                  {settingUp ? t("Create password and sign in") : t("Sign in")}
                </button>
              </form>
            )}

            {!checkEmail && emailEnabled && (
              <form action={sendMagicLink}>
                <p className="caption-4 muted" style={{ textAlign: "center" }}>{t("or")}</p>
                <div className="field">
                  <label htmlFor="email">{t("Work email")}</label>
                  <input id="email" name="email" type="email" required autoComplete="email" placeholder="you@company.com" className="input" dir="ltr" />
                </div>
                <button type="submit" className="btn button-md">
                  {t("Email me a magic link")}
                </button>
              </form>
            )}

            {!checkEmail && (
              <>
                {metaNotice && <p className="body-6 muted">{metaNotice}</p>}
                <a href="/api/instagram/login" className="caption-4 muted" style={{ textAlign: "center", display: "block" }}>
                  {t("Continue with Instagram")}
                </a>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
