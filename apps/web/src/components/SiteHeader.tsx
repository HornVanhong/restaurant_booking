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
  "rounded-full px-3.5 py-2 font-medium text-stone-700 transition-colors hover:bg-stone-100 hover:text-stone-900 aria-[current=page]:bg-orange-100 aria-[current=page]:text-orange-900 aria-[current=page]:shadow-[inset_0_0_0_1px_var(--color-orange-300)]";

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
    <header className="border-t-4 border-b border-t-orange-800 border-b-stone-200 bg-white shadow-card">
      {/* Narrow: name and language on the first row, links below. Wide: one row. The language switcher is at the far
          end in both, so it never moves when the session check changes the links beside it (BUG-005). */}
      <nav
        aria-label={t("nav.main")}
        className="mx-auto grid max-w-6xl grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-4 py-2.5 sm:px-6 md:flex"
      >
        <Link href={href("/")} className="flex items-center gap-2.5 py-1 font-serif text-lg tracking-tight text-stone-900 max-[24rem]:text-base sm:text-xl">
          <span
            aria-hidden="true"
            className="flex size-9 items-center justify-center rounded-xl bg-linear-to-br from-orange-700 to-orange-900 text-white shadow-sm max-[24rem]:hidden"
          >
            <PlateIcon className="size-6" />
          </span>
          {t("app.name")}
        </Link>
        <div className="col-span-2 row-start-2 flex flex-wrap items-center gap-1 text-sm md:ml-4 md:flex-1">
          <NavLink to={href("/restaurants")}>{t("nav.restaurants")}</NavLink>
          <div className="contents md:ml-auto md:flex md:items-center md:gap-1">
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
                  className="rounded-full border border-stone-300 px-4 py-2 font-medium text-stone-900 transition-colors hover:border-orange-700 hover:bg-orange-50 hover:text-orange-900 md:ml-2"
                >
                  {t("nav.signOut")}
                </button>
              </>
            ) : (
              // Hidden but taking their space while the session is checked, so nothing jumps.
              <div className={`contents ${status === "loading" ? "invisible" : ""}`}>
                <NavLink to={href("/login")}>{t("nav.signIn")}</NavLink>
                <Link
                  href={href("/register")}
                  className="rounded-full bg-orange-800 px-4 py-2 font-semibold text-white shadow-sm transition-colors hover:bg-orange-900 md:ml-2"
                >
                  {t("nav.createAccount")}
                </Link>
              </div>
            )}
          </div>
        </div>
        <div className="col-start-2 row-start-1 text-sm md:border-l md:border-stone-200 md:pl-4">
          <LanguageSwitcher />
        </div>
      </nav>
    </header>
  );
}
