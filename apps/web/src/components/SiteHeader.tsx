"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { useAuth } from "@/components/auth/AuthProvider";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ROLE_HOME } from "@/lib/auth/types";
import { useI18n } from "@/lib/i18n/I18nProvider";

const ROLE_LINK_LABEL = {
  CUSTOMER: "nav.myAccount",
  RESTAURANT_OWNER: "nav.myRestaurants",
  ADMIN: "nav.administration",
} as const;

const linkClass = "rounded-lg px-3 py-2 font-medium text-stone-700 hover:bg-stone-100";

export function SiteHeader() {
  const { status, user, logout } = useAuth();
  const { t, href } = useI18n();
  const router = useRouter();

  async function onSignOut() {
    await logout();
    router.replace(href("/"));
  }

  return (
    <header className="border-b border-stone-200 bg-white">
      <nav aria-label={t("nav.main")} className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={href("/")} className="py-1 font-serif text-xl tracking-tight text-stone-900">
            {t("app.name")}
          </Link>
          <Link href={href("/restaurants")} className={`${linkClass} text-sm`}>
            {t("nav.restaurants")}
          </Link>
        </div>
        <div className="flex flex-wrap items-center gap-1 text-sm">
          <LanguageSwitcher />
          {status === "authenticated" && user ? (
            <>
              {user.role === "CUSTOMER" && (
                <Link href={href("/account/reservations")} className={linkClass}>
                  {t("nav.myReservations")}
                </Link>
              )}
              <Link href={href(ROLE_HOME[user.role])} className={linkClass}>
                {t(ROLE_LINK_LABEL[user.role])}
              </Link>
              <button
                type="button"
                onClick={onSignOut}
                className="rounded-lg border border-stone-300 px-3 py-2 font-medium text-stone-900 hover:bg-stone-50"
              >
                {t("nav.signOut")}
              </button>
            </>
          ) : (
            // Hidden but taking their space while the session is checked, so the language links don't move under a click.
            <div className={`contents ${status === "loading" ? "invisible" : ""}`}>
              <Link href={href("/login")} className={linkClass}>
                {t("nav.signIn")}
              </Link>
              <Link href={href("/register")} className="rounded-lg bg-stone-900 px-3 py-2 font-semibold text-white hover:bg-stone-800">
                {t("nav.createAccount")}
              </Link>
            </div>
          )}
        </div>
      </nav>
    </header>
  );
}
