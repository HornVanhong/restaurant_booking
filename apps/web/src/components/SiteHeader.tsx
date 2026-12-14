"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { PlateIcon } from "@/components/icons";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ROLE_HOME } from "@/lib/auth/types";
import { useI18n } from "@/lib/i18n/I18nProvider";

const ROLE_LINK_LABEL = {
  CUSTOMER: "nav.myAccount",
  RESTAURANT_OWNER: "nav.myRestaurants",
  ADMIN: "nav.administration",
} as const;

const linkClass =
  "rounded-lg px-3 py-2 font-medium text-stone-700 transition-colors hover:bg-orange-50 hover:text-orange-900 aria-[current=page]:bg-orange-50 aria-[current=page]:text-orange-900 aria-[current=page]:shadow-[inset_0_-2px_0_var(--color-orange-800)]";

type NavLinkProps = { to: string; exact?: boolean; className?: string; children: React.ReactNode };

function CurrentNavLink({ to, exact, className = linkClass, children }: NavLinkProps) {
  const pathname = usePathname();
  const current = pathname === to || (!exact && pathname.startsWith(`${to}/`));
  return (
    <Link href={to} aria-current={current ? "page" : undefined} className={className}>
      {children}
    </Link>
  );
}

/** The fallback is the same link without the mark, so hydration never moves anything (BUG-004). */
function NavLink(props: NavLinkProps) {
  const { to, className = linkClass, children } = props;
  return (
    <Suspense
      fallback={
        <Link href={to} className={className}>
          {children}
        </Link>
      }
    >
      <CurrentNavLink {...props} />
    </Suspense>
  );
}

export function SiteHeader() {
  const { status, user, logout } = useAuth();
  const { t, href } = useI18n();
  const router = useRouter();

  async function onSignOut() {
    await logout();
    router.replace(href("/"));
  }

  return (
    <header className="border-b border-stone-200 bg-white shadow-card">
      <nav aria-label={t("nav.main")} className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={href("/")} className="flex items-center gap-2 py-1 font-serif text-lg tracking-tight text-stone-900 sm:pr-2 sm:text-xl">
            <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-lg bg-orange-800 text-white max-[24rem]:hidden">
              <PlateIcon className="size-6" />
            </span>
            {t("app.name")}
          </Link>
          <NavLink to={href("/restaurants")} className={`${linkClass} text-sm`}>
            {t("nav.restaurants")}
          </NavLink>
        </div>
        <div className="flex flex-wrap items-center gap-1 text-sm">
          <LanguageSwitcher />
          {status === "authenticated" && user ? (
            <>
              {user.role === "CUSTOMER" && (
                <NavLink to={href("/account/reservations")}>{t("nav.myReservations")}</NavLink>
              )}
              {/* A customer's account area contains their reservations, which have their own link. */}
              <NavLink to={href(ROLE_HOME[user.role])} exact={user.role === "CUSTOMER"}>
                {t(ROLE_LINK_LABEL[user.role])}
              </NavLink>
              <button
                type="button"
                onClick={onSignOut}
                className="rounded-lg border border-stone-300 px-3 py-2 font-medium text-stone-900 hover:border-stone-400 hover:bg-orange-50"
              >
                {t("nav.signOut")}
              </button>
            </>
          ) : (
            // Hidden but taking their space while the session is checked, so the language links don't move under a click.
            <div className={`contents ${status === "loading" ? "invisible" : ""}`}>
              <NavLink to={href("/login")}>{t("nav.signIn")}</NavLink>
              <Link href={href("/register")} className="rounded-lg bg-orange-800 px-3 py-2 font-semibold text-white hover:bg-orange-900">
                {t("nav.createAccount")}
              </Link>
            </div>
          )}
        </div>
      </nav>
    </header>
  );
}
