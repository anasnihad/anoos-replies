import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => ({ get: vi.fn(), set: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => store }));

import { setLocale } from "../lib/i18n/actions";
import { getI18n } from "../lib/i18n/server";
import { LOCALE_COOKIE } from "../lib/i18n";

beforeEach(() => vi.clearAllMocks());
afterEach(() => vi.unstubAllEnvs());

describe("language preference", () => {
  it("renders a saved language on the server before hydration", async () => {
    store.get.mockReturnValue({ value: "en" });
    const { locale, t } = await getI18n();
    expect(store.get).toHaveBeenCalledWith(LOCALE_COOKIE);
    expect(locale).toBe("en");
    expect(t("Settings")).toBe("Settings");
  });

  it("falls back to Arabic for an invalid cookie", async () => {
    store.get.mockReturnValue({ value: "unsupported" });
    const { locale, t } = await getI18n();
    expect(locale).toBe("ar");
    expect(t("Settings")).toBe("الإعدادات");
  });

  it("persists only the language cookie", async () => {
    vi.stubEnv("NODE_ENV", "production");
    await setLocale("ar");
    expect(store.set).toHaveBeenCalledExactlyOnceWith(LOCALE_COOKIE, "ar", {
      path: "/",
      maxAge: 31_536_000,
      sameSite: "lax",
      httpOnly: true,
      secure: true,
    });
  });

  it("rejects an unsupported locale without writing cookies", async () => {
    await expect(setLocale("en; path=/")).rejects.toThrow("Unsupported locale");
    expect(store.set).not.toHaveBeenCalled();
  });
});
