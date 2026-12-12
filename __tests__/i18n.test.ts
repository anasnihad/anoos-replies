import { describe, expect, it } from "vitest";
import { createI18n, localeDir, resolveLocale } from "../lib/i18n";
import ar from "../lib/i18n/ar.json";

describe("interface translations", () => {
  it("defaults to Arabic for absent or unsupported preferences", () => {
    for (const value of [undefined, null, "", "fr", "zh-TW", "ar-JO", "en-US"]) {
      expect(resolveLocale(value)).toBe("ar");
    }
    expect(resolveLocale("en")).toBe("en");
    expect(resolveLocale("ar")).toBe("ar");
  });

  it("renders both interface languages from the same keys", () => {
    expect(createI18n("en").t("Campaigns")).toBe("Campaigns");
    expect(createI18n("ar").t("Campaigns")).toBe("الحملات");
  });

  it("uses the ANOOS SH R brand name in both languages", () => {
    expect(createI18n("en").t("Powered by OpenReply")).toBe("Powered by ANOOS SH R");
    expect(createI18n("ar").t("Powered by OpenReply")).toBe("يعمل بواسطة ANOOS SH R");
  });

  it("sets right-to-left direction for Arabic only", () => {
    expect(localeDir("ar")).toBe("rtl");
    expect(localeDir("en")).toBe("ltr");
  });

  it("preserves interpolation values verbatim, including zero", () => {
    const { t } = createI18n("ar");
    expect(t("Hello, {name}!", { name: "{count} <b>Alex</b> $&" })).toBe(
      "أهلا {count} <b>Alex</b> $&!",
    );
    expect(t("{count} campaigns", { count: 0 })).toBe("0 حملات");
  });

  it("translates display labels without changing unknown values", () => {
    const { label } = createI18n("ar");
    expect(["SENT", "OWNER", "CUSTOM_STATUS"].map(label)).toEqual([
      "مرسلة",
      "مالك",
      "CUSTOM_STATUS",
    ]);
    expect(label("__proto__")).toBe("__proto__");
  });

  it("has complete, plain-text translations with matching interpolation fields", () => {
    const placeholders = (text: string) =>
      [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
    for (const [source, translation] of Object.entries(ar)) {
      expect(translation.trim(), source).not.toBe("");
      expect(placeholders(translation), source).toEqual(placeholders(source));
      expect(source, source).not.toMatch(/&(?:[a-z]+|#\d+);/i);
    }
  });
});
