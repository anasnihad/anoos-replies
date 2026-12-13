/**
 * The look of every email ANOOS SH R sends: dark navy like the site, Arabic,
 * one clear button. Plain text goes along for mail apps that hide HTML.
 */

type Email = { subject: string; text: string; html: string };

function layout(opts: { title: string; body: string; button: string; link: string; footer: string }): string {
  return `<!doctype html>
<html lang="ar" dir="rtl">
  <body style="margin:0;background:#03060d;font-family:Tahoma,Arial,sans-serif;color:#e8eefc">
    <div style="max-width:480px;margin:0 auto;padding:32px 20px;text-align:center">
      <p style="font-size:22px;letter-spacing:4px;color:#ffffff;margin:0 0 24px" dir="ltr">&#10022; ANOOS SH R</p>
      <div style="background:#08101f;border:1px solid #18284a;border-radius:20px;padding:28px 22px">
        <p style="font-size:20px;margin:0 0 12px;color:#ffffff">${opts.title}</p>
        <p style="font-size:15px;line-height:26px;margin:0 0 24px;color:#8ea2c4">${opts.body}</p>
        <a href="${opts.link}" style="display:inline-block;background:#2f7bf6;color:#ffffff;text-decoration:none;font-size:16px;padding:14px 32px;border-radius:999px">${opts.button}</a>
        <p style="font-size:13px;line-height:22px;margin:24px 0 0;color:#8ea2c4">${opts.footer}</p>
      </div>
    </div>
  </body>
</html>`;
}

/** The link that confirms a new account's email. */
export function confirmEmailMessage(link: string): Email {
  const footer = "الرابط صالح 24 ساعة. إذا ما أنشأت حسابا، تجاهل هذه الرسالة.";
  return {
    subject: "أكد بريدك في ANOOS SH R",
    text: ["أهلا،", "اضغط الرابط لتأكيد بريدك وتفعيل حسابك في ANOOS SH R:", link, footer].join("\n\n"),
    html: layout({
      title: "أكد بريدك",
      body: "اضغط الزر لتأكيد بريدك وتفعيل حسابك.",
      button: "تأكيد البريد",
      link,
      footer,
    }),
  };
}

/** The sign-in link for someone who forgot their password. */
export function signInLinkMessage(link: string): Email {
  const footer = "الرابط صالح ساعة واحدة ويعمل مرة واحدة. إذا لم تطلبه، تجاهل هذه الرسالة، فحسابك بأمان.";
  return {
    subject: "رابط الدخول إلى ANOOS SH R",
    text: [
      "أهلا،",
      "طلبت الدخول إلى حسابك في ANOOS SH R. اضغط الرابط للدخول، ثم غير كلمة السر من الإعدادات إن أردت:",
      link,
      footer,
    ].join("\n\n"),
    html: layout({
      title: "رابط الدخول",
      body: "طلبت الدخول إلى حسابك. اضغط الزر للدخول، ثم غير كلمة السر من الإعدادات إن أردت.",
      button: "الدخول إلى حسابي",
      link,
      footer,
    }),
  };
}
