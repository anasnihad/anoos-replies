import { EMAIL_PROVIDER_ID, GOOGLE_ENABLED, signIn } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { BRAND_NAME } from "@/lib/i18n";
import { getCampaignTemplate } from "@/lib/templates/campaign-templates";
import { DemoNotice } from "@/components/demo-notice";
import { isPublicDemoHost } from "@/lib/env";
import { LogoMark } from "@/components/site/logo";
import { siteClass } from "@/components/site/shell";
import Link from "next/link";
import { ArrowUpRightIcon, CaretLeftIcon } from "@/components/site/icons";
import { redirect } from "next/navigation";
import { checkPasswordSignIn } from "@/lib/password-auth";
import { sendConfirmationEmail } from "@/lib/email-verification";
import { smtpServer } from "@/lib/mail";
import { savedAccounts } from "@/lib/account-sessions";
import { switchAccountAction } from "@/lib/account-actions";
import { safeCallbackPath, startSession } from "@/lib/session-cookie";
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
    pw?: string;
    error?: string;
    created?: string;
    verify?: string;
    email?: string;
    resent?: string;
    add?: string;
    deleted?: string;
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
  const safeCallback = safeCallbackPath(params.callbackUrl ?? templateCallbackUrl);
  const emailEnabled = Boolean(process.env.RESEND_API_KEY || smtpServer());
  const signupHref =
    safeCallback === "/dashboard" ? "/signup" : `/signup?callbackUrl=${encodeURIComponent(safeCallback)}`;

  const otherAccounts = await savedAccounts();
  const unconfirmedEmail =
    params.pw === "unverified" || params.verify === "invalid" ? (params.email ?? "") : "";
  const notice =
    params.deleted === "1"
      ? t("Your account and its data were deleted.")
      : params.add === "1"
      ? t("Sign in with another account. Your other account stays signed in.")
      : params.resent === "1"
      ? t("If this account still needs confirming, a new link is on its way.")
      : params.pw === "unverified"
      ? t("Confirm your email first: open the link we sent you.")
      : params.verify === "invalid"
      ? t("This confirmation link has expired or was already used.")
      : params.pw === "wrong"
      ? t("Wrong email or password.")
      : params.error === "AccessDenied"
        ? t("Only Gmail or iCloud emails can sign in.")
        : params.error
          ? t("Sign-in did not work. Try again.")
          : null;

  async function signInWithPassword(formData: FormData) {
    "use server";
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const result = await checkPasswordSignIn(email, String(formData.get("password") ?? ""));
    if (!result.ok) {
      if (result.reason === "unverified") {
        redirect(`/login?pw=unverified&email=${encodeURIComponent(email)}&callbackUrl=${encodeURIComponent(safeCallback)}`);
      }
      await new Promise((resolve) => setTimeout(resolve, 800));
      redirect(`/login?pw=wrong&callbackUrl=${encodeURIComponent(safeCallback)}`);
    }
    await startSession(result.userId);
    redirect(safeCallback);
  }

  // Answers the same for every address, so it reveals nothing about accounts.
  async function resendConfirmation(formData: FormData) {
    "use server";
    await sendConfirmationEmail(String(formData.get("email") ?? ""));
    redirect(`/login?resent=1&callbackUrl=${encodeURIComponent(safeCallback)}`);
  }

  async function signInWithGoogle() {
    "use server";
    await signIn("google", { redirectTo: safeCallback });
  }

  async function sendMagicLink(formData: FormData) {
    "use server";
    await signIn(EMAIL_PROVIDER_ID, {
      email: String(formData.get("email") ?? ""),
      redirectTo: safeCallback,
    });
  }

  return (
    <div className={`${siteClass} auth`}>
      <div style={{ width: "100%", maxWidth: 416 }}>
        <DemoNotice variant="panel" />
        <div className="auth-card">
          <div>
            <div className="auth-head">
              {!checkEmail && <p className="auth-chip caption-4">{t("Instagram auto-replies")}</p>}
              <h1 className={checkEmail ? "heading-5" : "wordmark"} dir={checkEmail ? undefined : "ltr"} style={checkEmail ? undefined : { fontSize: 30, lineHeight: "40px" }}>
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
                    : t("Sign in to your account.")}
              </p>
            </div>

            {params.created === "1" && !checkEmail && (
              <p className="notice body-6">{t("Your account is ready. Sign in.")}</p>
            )}
            {!checkEmail && notice && <p className="notice body-6">{notice}</p>}

            {!checkEmail && otherAccounts.length > 0 && (
              <div style={{ display: "grid", gap: 8 }}>
                <p className="caption-4 muted" style={{ textAlign: "center" }}>{t("Continue as")}</p>
                {otherAccounts.map((account) => (
                  <form key={account.userId} action={switchAccountAction.bind(null, account.userId)}>
                    <button type="submit" className="btn button-md" style={{ width: "100%" }} dir="ltr">
                      {account.email}
                    </button>
                  </form>
                ))}
              </div>
            )}

            {!checkEmail && unconfirmedEmail && (
              <form action={resendConfirmation}>
                <input type="hidden" name="email" value={unconfirmedEmail} />
                <button type="submit" className="btn button-md" style={{ width: "100%" }}>
                  {t("Send the confirmation link again")}
                </button>
              </form>
            )}

            {!checkEmail && GOOGLE_ENABLED && (
              <form action={signInWithGoogle}>
                <button type="submit" className="btn button-md" style={{ width: "100%" }}>
                  {t("Continue with Google")}
                </button>
                <p className="caption-4 muted" style={{ textAlign: "center" }}>{t("or")}</p>
              </form>
            )}

            {!checkEmail && (
              <form action={signInWithPassword}>
                <div className="field">
                  <label htmlFor="pw-email">{t("Email")}</label>
                  <input id="pw-email" name="email" type="email" required autoComplete="email" inputMode="email" placeholder="name@gmail.com" className="input" dir="ltr" />
                </div>
                <div className="field">
                  <label htmlFor="pw-password">{t("Password")}</label>
                  <input id="pw-password" name="password" type="password" required autoComplete="current-password" className="input" dir="ltr" />
                </div>
                <button type="submit" className="btn btn-primary button-md">
                  {t("Sign in")}
                </button>
              </form>
            )}

            {!checkEmail && (
              <p className="body-6" style={{ textAlign: "center" }}>
                {t("No account yet?")}{" "}
                <Link href={signupHref} style={{ textDecoration: "underline" }}>
                  {t("Create an account")}
                </Link>
              </p>
            )}

            {!checkEmail && emailEnabled && (
              <details>
                <summary className="caption-4 muted" style={{ textAlign: "center", cursor: "pointer" }}>
                  {t("Forgot your password? Get a sign-in link by email")}
                </summary>
                <form action={sendMagicLink}>
                  <div className="field">
                    <label htmlFor="email">{t("Email")}</label>
                    <input id="email" name="email" type="email" required autoComplete="email" placeholder="name@gmail.com" className="input" dir="ltr" />
                  </div>
                  <button type="submit" className="btn button-md">
                    {t("Email me a magic link")}
                  </button>
                </form>
              </details>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
