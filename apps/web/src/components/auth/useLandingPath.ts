import { useRouter } from "next/navigation";

import { ROLE_HOME, type User } from "@/lib/auth/types";
import { ensureLocale, isLocale, LOCALE_COOKIE, localeFromPath, localizePath } from "@/lib/i18n/config";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { replacePage } from "@/lib/navigation";

/**
 * Goes where the visitor belongs after signing in or registering: the safe `next` path, else the role's home. A browser
 * with no language choice yet takes the account's preferred language (SPEC-004 §2.2, §9.1 #13).
 */
export function useGoToLanding() {
  const { locale } = useI18n();
  const router = useRouter();

  return (user: User, next: string | null): void => {
    const destination = next ?? ROLE_HOME[user.role];
    const chosen = document.cookie.split("; ").some((c) => c.startsWith(`${LOCALE_COOKIE}=`));
    const path =
      !chosen && isLocale(user.preferredLocale) && user.preferredLocale !== locale
        ? localizePath(destination, user.preferredLocale)
        : ensureLocale(destination, locale);
    if (localeFromPath(path) === locale) router.replace(path);
    else replacePage(path);
  };
}
