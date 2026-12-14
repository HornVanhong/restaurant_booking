"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import {
  LOCALES,
  LOCALE_COOKIE,
  LOCALE_COOKIE_MAX_AGE,
  LOCALE_PARAM,
  localizePath,
  type Locale,
} from "@/lib/i18n/config";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { loadPage } from "@/lib/navigation";

export function rememberLocale(locale: Locale): void {
  document.cookie = `${LOCALE_COOKIE}=${locale}; Path=/; Max-Age=${LOCALE_COOKIE_MAX_AGE}; SameSite=Lax`;
}

function Links({ hrefFor }: { hrefFor: (locale: Locale) => string }) {
  const { locale: current, t } = useI18n();
  const { status, updateProfile } = useAuth();

  async function choose(e: React.MouseEvent, locale: Locale) {
    // Leave new-tab clicks alone.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    rememberLocale(locale);
    if (status !== "authenticated" || locale === current) return;
    // Save the preference first: loading the other language would abort the request.
    e.preventDefault();
    await updateProfile({ preferredLocale: locale }).catch(() => undefined);
    loadPage(hrefFor(locale));
  }

  return (
    <ul aria-label={t("nav.language")} className="flex gap-1">
      {LOCALES.map((locale) => (
        <li key={locale}>
          {/* A plain link: changing language loads a new document (see lib/navigation). */}
          <a
            href={hrefFor(locale)}
            hrefLang={locale}
            lang={locale}
            aria-current={locale === current ? "true" : undefined}
            onClick={(e) => choose(e, locale)}
            className="inline-block rounded-lg px-2 py-2 text-stone-700 hover:bg-orange-50 aria-[current=true]:font-semibold aria-[current=true]:underline aria-[current=true]:underline-offset-4"
          >
            {t(`nav.switchTo.${locale}`)}
          </a>
        </li>
      ))}
    </ul>
  );
}

function CurrentLinks() {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const path = query ? `${pathname}?${query}` : pathname;
  return <Links hrefFor={(locale) => localizePath(path, locale)} />;
}

export function LanguageSwitcher() {
  return (
    // The server-rendered fallback does not know the path; a query-only link stays on whatever page it is.
    <Suspense fallback={<Links hrefFor={(locale) => `?${LOCALE_PARAM}=${locale}`} />}>
      <CurrentLinks />
    </Suspense>
  );
}
