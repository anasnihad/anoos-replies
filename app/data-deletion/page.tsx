import type { Metadata } from "next";
import LegalShell from "@/components/legal-shell";

export const metadata: Metadata = {
  title: "حذف البيانات - ANOOS SH R",
  description: "كيف تفصل إنستغرام وتحذف حسابك وبياناتك من ANOOS SH R.",
};

const CONTACT = "anasabusneineh7@gmail.com";

export default function DataDeletionPage() {
  return (
    <div dir="rtl" lang="ar">
      <LegalShell
        title="حذف البيانات"
        description="تستطيع حذف بياناتك من ANOOS SH R بنفسك في أي وقت، من داخل الموقع."
        updatedLabel="آخر تحديث:"
        updatedAt="13 كانون الأول/ديسمبر 2026"
      >
        <section>
          <h2 className="text-xl font-bold text-white">فصل حساب إنستغرام</h2>
          <p className="mt-3">
            سجل الدخول، وافتح «الإعدادات»، واضغط «فصل» بجانب الحساب. يحذف ذلك رمز الوصول
            المحفوظ، وتتوقف حملات هذا الحساب عن إرسال الرسائل.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold text-white">حذف الحساب وكل بياناته</h2>
          <p className="mt-3">
            افتح «الإعدادات ← حذف الحساب»، واكتب بريدك للتأكيد، ثم اضغط «احذف نهائيا». يحذف
            ذلك فورا حسابك وكل حسابات إنستغرام المربوطة به، والحملات والسجلات والنقرات.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold text-white">طلب الحذف بالبريد</h2>
          <p className="mt-3">
            إذا لم تستطع الدخول، راسلنا من البريد المسجل على <a href={`mailto:${CONTACT}`}>{CONTACT}</a>{" "}
            وسنحذف بياناتك خلال 30 يوما.
          </p>
        </section>
      </LegalShell>
    </div>
  );
}
