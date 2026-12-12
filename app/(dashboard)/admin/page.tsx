import { notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { prisma } from "@/lib/db/client";
import { grantPro, isOwnerEmail, planFor, revokePro, weekStart, WEEKLY_DM_LIMIT } from "@/lib/billing/plan";

export const dynamic = "force-dynamic";

/** Only the founder may see this page or run its actions. */
async function requireFounder() {
  const session = await auth();
  if (!isOwnerEmail(session?.user?.email)) notFound();
}

export default async function AdminPage() {
  await requireFounder();
  const { t, locale } = await getI18n();

  const workspaces = await prisma.workspace.findMany({
    orderBy: { createdAt: "desc" },
    take: 500,
    select: {
      id: true,
      name: true,
      createdAt: true,
      proUntil: true,
      proPeriod: true,
      usagePeriodStart: true,
      dmsSentThisPeriod: true,
      owner: { select: { email: true } },
      _count: { select: { instagramAccounts: true, automations: true } },
    },
  });

  async function changePlan(formData: FormData) {
    "use server";
    await requireFounder();
    const workspaceId = String(formData.get("workspaceId") ?? "");
    const action = String(formData.get("action") ?? "");
    if (!workspaceId) return;
    if (action === "monthly" || action === "yearly") await grantPro(workspaceId, action);
    else if (action === "revoke") await revokePro(workspaceId);
    revalidatePath("/admin");
  }

  const now = new Date();
  const thisWeek = weekStart(now);
  const dateFormat = (date: Date) =>
    date.toLocaleDateString(locale === "ar" ? "ar-u-nu-latn" : "en-US", { dateStyle: "medium" });
  const rows = workspaces.map((workspace) => ({
    ...workspace,
    plan: planFor(workspace.owner.email, workspace.proUntil, now),
    used: workspace.usagePeriodStart >= thisWeek ? workspace.dmsSentThisPeriod : 0,
  }));
  const proCount = rows.filter((row) => row.plan === "PRO").length;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <section className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <div className="panel p-5">
          <p className="text-sm text-muted">{t("Accounts")}</p>
          <p className="mt-2 text-3xl font-light">{rows.length}</p>
        </div>
        <div className="panel p-5">
          <p className="text-sm text-muted">{t("Pro subscribers")}</p>
          <p className="mt-2 text-3xl font-light">{proCount}</p>
        </div>
      </section>

      <p className="text-sm text-muted">
        {t("Turn Pro on by hand, for example after a CliQ transfer. Extending adds the time to the current end date.")}
      </p>

      <div className="space-y-3">
        {rows.map((row) => (
          <section key={row.id} className="panel p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm text-foreground" dir="ltr">{row.owner.email ?? row.name}</p>
                <p className="mt-1 text-xs text-muted">
                  {t("Joined {date}", { date: dateFormat(row.createdAt) })} ·{" "}
                  {t("{n} Instagram accounts", { n: String(row._count.instagramAccounts) })} ·{" "}
                  {t("{n} campaigns", { n: String(row._count.automations) })}
                </p>
                <p className="mt-1 text-xs text-muted">
                  {t("DMs this week")}: {row.used.toLocaleString("en-US")}
                  {row.plan !== "OWNER" && ` / ${WEEKLY_DM_LIMIT[row.plan].toLocaleString("en-US")}`}
                </p>
              </div>
              <span className="chip px-3 py-1 text-xs text-foreground">
                {row.plan === "OWNER" ? t("Founder") : row.plan === "PRO" ? t("Pro") : t("Free")}
                {row.plan === "PRO" && row.proUntil ? ` · ${dateFormat(row.proUntil)}` : ""}
              </span>
            </div>
            {row.plan !== "OWNER" && (
              <form action={changePlan} className="mt-4 flex flex-wrap gap-2">
                <input type="hidden" name="workspaceId" value={row.id} />
                <button name="action" value="monthly" className="rounded bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover">
                  {t("+1 month Pro")}
                </button>
                <button name="action" value="yearly" className="rounded border border-border px-4 py-2 text-xs font-medium text-muted hover:text-foreground">
                  {t("+1 year Pro")}
                </button>
                {row.plan === "PRO" && (
                  <button name="action" value="revoke" className="rounded border border-border px-4 py-2 text-xs font-medium text-muted hover:text-foreground">
                    {t("End Pro")}
                  </button>
                )}
              </form>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
