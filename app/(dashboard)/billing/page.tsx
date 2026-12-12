import Link from "next/link";
import { redirect } from "next/navigation";
import { getI18n } from "@/lib/i18n/server";
import { prisma } from "@/lib/db/client";
import { getCurrentWorkspaceContext } from "@/lib/workspace-access";
import { planOfWorkspace, PRO_PRICE_USD, WEEKLY_DM_LIMIT, weekStart } from "@/lib/billing/plan";

export const dynamic = "force-dynamic";

function Feature({ on, children }: { on: boolean; children: React.ReactNode }) {
  return (
    <li className={`flex items-start gap-3 text-sm ${on ? "text-foreground" : "text-muted line-through decoration-white/20"}`}>
      <span
        aria-hidden="true"
        className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${on ? "bg-white shadow-[0_0_8px_rgba(255,255,255,0.9)]" : "bg-white/20"}`}
      />
      <span>{children}</span>
    </li>
  );
}

export default async function BillingPage() {
  const { t, locale } = await getI18n();
  const context = await getCurrentWorkspaceContext();
  if (!context) redirect("/login");

  const workspace = await prisma.workspace.findUnique({
    where: { id: context.workspaceId },
    select: { ownerId: true, proUntil: true, proPeriod: true, usagePeriodStart: true, dmsSentThisPeriod: true },
  });
  if (!workspace) redirect("/dashboard");

  const plan = await planOfWorkspace(workspace);
  const used = workspace.usagePeriodStart >= weekStart() ? workspace.dmsSentThisPeriod : 0;
  const number = (value: number) => value.toLocaleString(locale === "ar" ? "ar-u-nu-latn" : "en-US");
  const percent = plan.plan === "OWNER" ? 0 : Math.min(100, Math.round((used / plan.weeklyLimit) * 100));
  const proUntil = plan.proUntil?.toLocaleDateString(locale === "ar" ? "ar-u-nu-latn" : "en-US", { dateStyle: "long" });
  const planName = plan.plan === "OWNER" ? t("Founder") : plan.plan === "PRO" ? t("Pro") : t("Free");

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <section className="panel p-5 sm:p-7">
        <p className="chip px-3 py-1 text-xs text-foreground">{t("Your plan")}</p>
        <h2 className="display mt-4 text-4xl text-foreground sm:text-5xl">{planName}</h2>
        {plan.plan === "OWNER" && (
          <p className="mt-3 text-sm text-muted">{t("Every feature is open for you, with no limit.")}</p>
        )}
        {plan.plan === "PRO" && proUntil && (
          <p className="mt-3 text-sm text-muted">{t("Pro until {date}", { date: proUntil })}</p>
        )}

        <div className="mt-6">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="text-muted">{t("DMs sent this week")}</span>
            <span className="font-light text-foreground">
              {plan.plan === "OWNER" ? `${number(used)} / ∞` : `${number(used)} / ${number(plan.weeklyLimit)}`}
            </span>
          </div>
          {plan.plan !== "OWNER" && (
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-accent to-accent-soft shadow-[0_0_14px_rgba(47,123,246,0.9)]"
                style={{ width: `${percent}%` }}
              />
            </div>
          )}
          <p className="mt-2 text-xs text-muted">{t("The count starts again every Saturday.")}</p>
        </div>
      </section>

      <div className="grid gap-5 md:grid-cols-2">
        <section className="panel flex flex-col p-5 sm:p-7">
          <h3 className="text-lg font-light text-foreground">{t("Free")}</h3>
          <p className="display mt-3 text-4xl text-foreground">$0</p>
          <ul className="mt-6 flex-1 space-y-3">
            <Feature on>{t("{n} DMs a week", { n: number(WEEKLY_DM_LIMIT.FREE) })}</Feature>
            <Feature on>{t("Auto-replies to comments and DMs")}</Feature>
            <Feature on={false}>{t("Follow gate: send the link only after a follow")}</Feature>
          </ul>
          {plan.plan === "FREE" && <p className="chip mt-6 self-start px-3 py-1 text-xs text-foreground">{t("Current plan")}</p>}
        </section>

        <section className="panel flex flex-col p-5 sm:p-7 shadow-[0_0_80px_-30px_rgba(47,123,246,0.9)]">
          <h3 className="text-lg font-light text-foreground">{t("Pro")}</h3>
          <p className="mt-3 flex items-baseline gap-2">
            <span className="display text-4xl text-foreground">${PRO_PRICE_USD.monthly}</span>
            <span className="text-sm text-muted">{t("a month")}</span>
          </p>
          <p className="mt-1 text-sm text-muted">{t("or ${price} a year", { price: String(PRO_PRICE_USD.yearly) })}</p>
          <ul className="mt-6 flex-1 space-y-3">
            <Feature on>{t("More than 30,000 DMs a week")}</Feature>
            <Feature on>{t("Auto-replies to comments and DMs")}</Feature>
            <Feature on>{t("Follow gate: send the link only after a follow")}</Feature>
          </ul>
          {plan.plan === "FREE" ? (
            <div className="mt-6">
              <button type="button" disabled className="w-full rounded bg-accent px-5 py-3 text-sm font-semibold text-white opacity-60">
                {t("Upgrade to Pro")}
              </button>
              <p className="mt-2 text-center text-xs text-muted">{t("Online payment is coming soon.")}</p>
            </div>
          ) : (
            <p className="chip mt-6 self-start px-3 py-1 text-xs text-foreground">
              {plan.plan === "OWNER" ? t("Included for you") : t("Current plan")}
            </p>
          )}
        </section>
      </div>

      {plan.plan === "OWNER" && (
        <p className="text-center text-sm">
          <Link href="/admin" className="text-accent-soft hover:underline">{t("Manage subscribers")}</Link>
        </p>
      )}
    </div>
  );
}
