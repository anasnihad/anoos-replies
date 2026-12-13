"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { useI18n } from "@/lib/i18n/provider";
import { deleteAccountAction, type DeleteAccountState } from "@/lib/account-actions";

/** Settings section: what stays private, the privacy policy, and deleting the account. */
export default function AccountPrivacy() {
  const { t } = useI18n();
  const [confirming, setConfirming] = useState(false);
  const [state, formAction, pending] = useActionState<DeleteAccountState, FormData>(deleteAccountAction, null);

  return (
    <>
      <section className="panel rounded-2xl p-4 sm:p-6 space-y-3">
        <h2 className="text-base font-semibold">{t("Privacy")}</h2>
        <p className="text-sm text-muted">
          {t("Your account is yours alone: nobody else sees your Instagram accounts, campaigns or messages, unless you invite them to your team.")}
        </p>
        <p className="text-sm text-muted">
          {t("Instagram access tokens are stored encrypted, and are deleted when you disconnect or delete your account.")}
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <Link href="/privacy" className="border border-border text-muted px-4 py-2 rounded-full text-sm">
            {t("Privacy policy")}
          </Link>
          <Link href="/data-deletion" className="border border-border text-muted px-4 py-2 rounded-full text-sm">
            {t("How data deletion works")}
          </Link>
        </div>
      </section>

      <section className="panel rounded-2xl p-4 sm:p-6 space-y-3 border border-error/30">
        <h2 className="text-base font-semibold">{t("Delete account")}</h2>
        <p className="text-sm text-muted">
          {t("This deletes your account for good, with your connected Instagram accounts, campaigns and logs. It cannot be undone.")}
        </p>
        {!confirming ? (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="border border-error/50 text-error px-4 py-2 rounded-full text-sm"
          >
            {t("Delete my account")}
          </button>
        ) : (
          <form action={formAction} className="space-y-3">
            <label htmlFor="delete-confirm" className="block text-sm text-foreground">
              {t("Type your email to confirm")}
            </label>
            <input
              id="delete-confirm"
              name="confirm"
              type="email"
              required
              autoComplete="off"
              dir="ltr"
              className="w-full bg-surface border border-border rounded-xl px-3 py-2 text-sm"
            />
            {state?.error === "confirm" && (
              <p className="text-sm text-error">{t("The email does not match this account.")}</p>
            )}
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={pending}
                className="bg-error text-white px-4 py-2 rounded-full text-sm disabled:opacity-60"
              >
                {pending ? t("Deleting…") : t("Delete for good")}
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="border border-border text-muted px-4 py-2 rounded-full text-sm"
              >
                {t("Cancel")}
              </button>
            </div>
          </form>
        )}
      </section>
    </>
  );
}
