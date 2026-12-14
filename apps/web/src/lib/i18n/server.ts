import { notFound } from "next/navigation";
import { locale as localeParam } from "next/root-params";

import { getMessages } from "./catalog";
import { isLocale, localizePath, type Locale } from "./config";
import { translate, type Translate } from "./translate";

/** The locale and translator for Server Components, taken from the `[locale]` root segment. */
export async function getI18n(): Promise<{ locale: Locale; t: Translate; href: (path: string) => string }> {
  const locale = await localeParam();
  if (!isLocale(locale)) notFound();
  const messages = getMessages(locale);
  return {
    locale,
    t: (key, values) => translate(messages, key, values, locale),
    href: (path) => localizePath(path, locale),
  };
}
