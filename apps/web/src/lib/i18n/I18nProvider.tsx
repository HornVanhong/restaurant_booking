"use client";

import { createContext, useContext, useMemo } from "react";

import { localizePath, type Locale } from "./config";
import { translate, type Messages, type Translate } from "./translate";

export interface I18n {
  locale: Locale;
  t: Translate;
  /** Prefixes an app path with the current locale. */
  href: (path: string) => string;
}

const I18nContext = createContext<I18n | null>(null);

export function I18nProvider({
  locale,
  messages,
  children,
}: {
  locale: Locale;
  messages: Messages;
  children: React.ReactNode;
}) {
  const value = useMemo<I18n>(
    () => ({
      locale,
      t: (key, values) => translate(messages, key, values, locale),
      href: (path) => localizePath(path, locale),
    }),
    [locale, messages],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside <I18nProvider>");
  return ctx;
}
