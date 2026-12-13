import type { Metadata } from "next";
import LegalShell from "@/components/legal-shell";

export const metadata: Metadata = {
  title: "سياسة الخصوصية - ANOOS SH R",
  description: "كيف يجمع ANOOS SH R بياناتك ويستخدمها ويحميها، وكيف تحذفها.",
};

const CONTACT = "anasabusneineh7@gmail.com";

export default function PrivacyPage() {
  return (
    <div dir="rtl" lang="ar">
      <LegalShell
        title="سياسة الخصوصية"
        description="ANOOS SH R أداة يملكها ويديرها أنس نهاد أبو سنينة، ترسل ردودا خاصة تلقائية لمن يعلق على منشورات إنستغرام المربوطة. توضح هذه الصفحة البيانات التي نجمعها وكيف نستخدمها ونحميها."
        updatedLabel="آخر تحديث:"
        updatedAt="13 كانون الأول/ديسمبر 2026"
      >
        <section>
          <h2 className="text-xl font-bold text-white">البيانات التي نجمعها</h2>
          <ul className="mt-3">
            <li>بريدك الإلكتروني، وكلمة السر محفوظة بتجزئة لا يمكن استرجاعها، أو الاسم والبريد والصورة من حساب Google إذا سجلت به.</li>
            <li>حسابات إنستغرام التي تربطها بنفسك: المعرف واسم المستخدم ورمز الوصول، والرمز محفوظ مشفرا.</li>
            <li>إعدادات حملاتك، والتعليقات والرسائل اللازمة لتشغيلها، وسجلات الإرسال والنقرات.</li>
            <li>بيانات تشغيلية تساعدنا على تشخيص الأعطال.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-bold text-white">كيف نستخدمها</h2>
          <p className="mt-3">
            نستخدم بياناتك لتسجيل دخولك وتأكيد بريدك، ولتشغيل حملاتك والرد على التعليقات
            وإرسال الرسائل الخاصة نيابة عنك، ولعرض الإحصاءات في لوحة التحكم، وللحماية من
            إساءة الاستخدام. لا نبيع بياناتك، ولا نستخدمها للإعلانات.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold text-white">من يرى بياناتك</h2>
          <p className="mt-3">
            كل حساب مستقل عن غيره: لا يرى أحد حسابات إنستغرام التي ربطتها، ولا حملاتك ولا
            رسائلك، إلا من تدعوه بنفسك إلى فريقك. نرسل إلى Meta فقط ما يلزم لإرسال الرسائل
            عبر واجهة إنستغرام الرسمية. يستضيف الموقع Vercel، وقاعدة البيانات لدى Neon،
            وطابور المهام لدى Redis Cloud، وتصل رسائل البريد عبر Gmail.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold text-white">الأمان</h2>
          <p className="mt-3">
            كلمات السر محفوظة بتجزئة scrypt، ورموز وصول إنستغرام مشفرة، وكل الاتصال يمر
            عبر HTTPS.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold text-white">الاحتفاظ والحذف</h2>
          <p className="mt-3">
            نحتفظ ببياناتك ما دام حسابك قائما. من الإعدادات تستطيع فصل أي حساب إنستغرام
            فيحذف رمز وصوله، أو حذف حسابك نهائيا من «الإعدادات ← حذف الحساب»، فتحذف معه كل
            حسابات إنستغرام المربوطة والحملات والسجلات فورا.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold text-white">التواصل</h2>
          <p className="mt-3">
            لأي سؤال عن خصوصيتك، راسلنا على <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
          </p>
        </section>
      </LegalShell>
    </div>
  );
}
