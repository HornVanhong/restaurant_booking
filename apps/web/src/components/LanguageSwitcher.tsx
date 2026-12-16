"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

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
    <ul aria-label={t("nav.language")} className="flex gap-0.5 rounded-full bg-stone-100 p-1">
      {LOCALES.map((locale) => (
        <li key={locale}>
          {/* A plain link: changing language loads a new document (see lib/navigation). */}
          <a
            href={hrefFor(locale)}
            hrefLang={locale}
            lang={locale}
            aria-current={locale === current ? "true" : undefined}
            onClick={(e) => choose(e, locale)}
            className="inline-block rounded-full px-2.5 py-1 text-stone-700 transition-colors hover:text-orange-800 aria-[current=true]:bg-white aria-[current=true]:font-semibold aria-[current=true]:text-stone-900 aria-[current=true]:underline aria-[current=true]:underline-offset-4 aria-[current=true]:shadow-sm"
          >
            {t(`nav.switchTo.${locale}`)}
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Reports the current page. In its own Suspense boundary: during prerendering only this leaf waits for the URL. */
function CurrentPath({ onPath }: { onPath: (path: string) => void }) {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const path = query ? `${pathname}?${query}` : pathname;
  useEffect(() => onPath(path), [path, onPath]);
  return null;
}

export function LanguageSwitcher() {
  // The server-rendered page does not know the path; a query-only link stays on whatever page it is.
  // The links are never swapped for new elements once the path is known: only their href changes. A click whose
  // press and release straddled such a swap was lost, because the browser fires no click on a removed element (BUG-005).
  const [path, setPath] = useState<string | null>(null);
  return (
    <>
      <Links hrefFor={(locale) => (path === null ? `?${LOCALE_PARAM}=${locale}` : localizePath(path, locale))} />
      <Suspense>
        <CurrentPath onPath={setPath} />
      </Suspense>
    </>
  );
}
