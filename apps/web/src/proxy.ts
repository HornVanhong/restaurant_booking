import { NextResponse, type NextRequest } from "next/server";

import {
  isLocale,
  LOCALE_COOKIE,
  LOCALE_COOKIE_MAX_AGE,
  LOCALE_PARAM,
  localeFromPath,
  localizePath,
  resolveLocale,
} from "@/lib/i18n/config";

/**
 * Locale routing (SPEC-004 §2.2). Prefixed paths pass through and remember the language; every other path redirects to
 * its localized form, which also keeps the pre-Phase-5 links working. `?lang=` asks for this page in another language:
 * it is what a language link does before the page is interactive, when it cannot know the page's path (BUG-004).
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const pathLocale = localeFromPath(pathname);

  if (pathLocale) {
    const chosen = request.nextUrl.searchParams.get(LOCALE_PARAM);
    if (isLocale(chosen)) {
      const url = request.nextUrl.clone();
      url.pathname = localizePath(pathname, chosen);
      url.searchParams.delete(LOCALE_PARAM);
      const redirect = NextResponse.redirect(url, 307);
      // An explicit choice, so it is remembered on the sign-in and register pages too.
      redirect.cookies.set(LOCALE_COOKIE, chosen, { path: "/", sameSite: "lax", maxAge: LOCALE_COOKIE_MAX_AGE });
      return redirect;
    }

    const response = NextResponse.next();
    // Only real page loads record a choice: link prefetches must not flip the language. The sign-in and register pages
    // don't record one either, so a browser with no choice yet can take the account's language (§9.1 #13).
    const isPageLoad = request.headers.get("sec-fetch-dest") === "document";
    const isAuthPage = /^\/(en|km)\/(login|register)$/.test(pathname);
    if (isPageLoad && !isAuthPage && request.cookies.get(LOCALE_COOKIE)?.value !== pathLocale) {
      response.cookies.set(LOCALE_COOKIE, pathLocale, { path: "/", sameSite: "lax", maxAge: LOCALE_COOKIE_MAX_AGE });
    }
    return response;
  }

  const locale = resolveLocale({
    cookie: request.cookies.get(LOCALE_COOKIE)?.value,
    acceptLanguage: request.headers.get("accept-language"),
  });
  const url = request.nextUrl.clone();
  url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url, 307);
}

export const config = {
  // Not the API rewrite, Next internals, health checks, or anything that looks like a file.
  matcher: ["/((?!api/|_next/|healthz|.*\\..*).*)"],
};
