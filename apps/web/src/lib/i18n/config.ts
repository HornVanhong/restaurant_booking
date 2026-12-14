/** Locale routing rules (SPEC-004 §2.2). Pure, so the proxy, server and client share them. */
export const LOCALES = ["en", "km"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en";
/** A language preference only: holds "en" or "km", nothing sensitive. */
export const LOCALE_COOKIE = "rb_locale";
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;
/** Query parameter of the language links a page has before it is interactive (BUG-004); the proxy resolves it. */
export const LOCALE_PARAM = "lang";

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

export function localeFromPath(path: string): Locale | undefined {
  const first = path.split(/[?#]/)[0].split("/")[1];
  return isLocale(first) ? first : undefined;
}

/** Order: path, cookie, first km/en entry of Accept-Language (by quality), English. */
export function resolveLocale(input: { pathLocale?: string; cookie?: string; acceptLanguage?: string | null }): Locale {
  if (isLocale(input.pathLocale)) return input.pathLocale;
  if (isLocale(input.cookie)) return input.cookie;
  const preferred = (input.acceptLanguage ?? "")
    .split(",")
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      return { language: tag.split("-")[0].toLowerCase(), q: q ? Number(q.slice(2)) : 1, index };
    })
    .filter((e) => e.q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index);
  return preferred.map((e) => e.language).find(isLocale) ?? DEFAULT_LOCALE;
}

/** "/account?x=1" → "/km/account?x=1"; an existing locale prefix is replaced. */
export function localizePath(path: string, locale: Locale): string {
  const match = /^([^?#]*)(.*)$/.exec(path)!;
  let [, pathname] = match;
  const suffix = match[2];
  const current = localeFromPath(pathname);
  if (current) pathname = pathname.slice(current.length + 1);
  return `/${locale}${pathname === "/" ? "" : pathname}${suffix}`;
}

/** Adds the locale only when the path has none (used for `next`, SPEC-004 §2.2). */
export function ensureLocale(path: string, locale: Locale): string {
  return localeFromPath(path) ? path : localizePath(path, locale);
}
