"use client";

import { createContext, useContext, useEffect, useMemo } from "react";
import { createI18n, localeDir, type Locale } from "./index";

// Shared components on the English marketing pages work without a provider.
const I18nContext = createContext(createI18n("en"));

export function I18nProvider({
  locale,
  children,
}: {
  locale: Locale;
  children: React.ReactNode;
}) {
  const value = useMemo(() => createI18n(locale), [locale]);

  useEffect(() => {
    const html = document.documentElement;
    const previous = { lang: html.lang, dir: html.dir };
    html.lang = locale;
    html.dir = localeDir(locale);
    return () => {
      html.lang = previous.lang;
      html.dir = previous.dir;
    };
  }, [locale]);

  return (
    <I18nContext.Provider value={value}>
      <div lang={locale} dir={localeDir(locale)} className="contents">
        {children}
      </div>
    </I18nContext.Provider>
  );
}

export function useI18n() {
  return useContext(I18nContext);
}
