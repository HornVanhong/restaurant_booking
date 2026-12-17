"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { ChevronDownIcon, GlobeIcon, LogoMark, MenuIcon } from "@/components/icons";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ROLE_HOME } from "@/lib/auth/types";
import { useI18n } from "@/lib/i18n/I18nProvider";

const ROLE_LINK_LABEL = {
  CUSTOMER: "nav.myAccount",
  RESTAURANT_OWNER: "nav.myRestaurants",
  ADMIN: "nav.administration",
} as const;

const linkClass =
  "rounded-full px-3.5 py-2 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-100 hover:text-stone-900 aria-[current=page]:bg-orange-700 aria-[current=page]:font-semibold aria-[current=page]:text-white aria-[current=page]:shadow-md aria-[current=page]:shadow-orange-700/25";
const menuLinkClass =
  "block rounded-xl px-3 py-2.5 text-sm font-medium text-stone-800 transition-colors hover:bg-stone-100 aria-[current=page]:bg-orange-50 aria-[current=page]:text-orange-700";
// On phones the menu opens as a full-width panel under the header: anchored to its button it would run off the
// screen, because the account button sits mid-header there.
const panelClass =
  "absolute right-0 top-full z-50 mt-2 w-[min(18rem,calc(100vw-2rem))] rounded-2xl border border-stone-200 bg-white p-2 shadow-lift max-sm:fixed max-sm:inset-x-3 max-sm:top-16 max-sm:w-auto";

type NavLinkProps = {
  to: string;
  exact?: boolean;
  className?: string;
  children: React.ReactNode;
};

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

/** Reads the path, so it sits in its own Suspense boundary and never blocks prerendering. */
function CloseOnNavigation({ target }: { target: React.RefObject<HTMLDetailsElement | null> }) {
  const pathname = usePathname();
  useEffect(() => {
    target.current?.removeAttribute("open");
  }, [pathname, target]);
  return null;
}

/**
 * A native disclosure: it opens without JavaScript. With JavaScript it also closes on a page change, on Escape and on a
 * click elsewhere.
 */
function Dropdown({
  summary,
  summaryClass,
  children,
}: {
  summary: React.ReactNode;
  summaryClass: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const away = (e: PointerEvent) => {
      if (ref.current?.open && !ref.current.contains(e.target as Node)) ref.current.removeAttribute("open");
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, []);
  return (
    <details
      ref={ref}
      className="relative"
      onKeyDown={(e) => {
        if (e.key === "Escape" && ref.current?.open) {
          ref.current.removeAttribute("open");
          ref.current.querySelector("summary")?.focus();
        }
      }}
    >
      <Suspense fallback={null}>
        <CloseOnNavigation target={ref} />
      </Suspense>
      <summary className={summaryClass}>{summary}</summary>
      <div className={panelClass}>{children}</div>
    </details>
  );
}

export function SiteHeader() {
  const { status, user, logout } = useAuth();
  const { t, href } = useI18n();
  const router = useRouter();
  const customer = user?.role === "CUSTOMER";

  async function onSignOut() {
    await logout();
    router.replace(href("/"));
  }

  const pageLinks = (className?: string) => (
    <>
      <NavLink to={href("/")} exact className={className}>
        {t("nav.home")}
      </NavLink>
      <NavLink to={href("/restaurants")} className={className}>
        {t("nav.restaurants")}
      </NavLink>
      {status === "authenticated" && customer && (
        <NavLink to={href("/account/reservations")} className={className}>
          {t("nav.myReservations")}
        </NavLink>
      )}
      <NavLink to={href("/about")} className={className}>
        {t("nav.about")}
      </NavLink>
    </>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-[#faf6f0]/95 backdrop-blur supports-[backdrop-filter]:bg-[#faf6f0]/88">
      <nav aria-label={t("nav.main")} className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 sm:px-6">
        <Link
          href={href("/")}
          className="mr-2 flex shrink-0 items-center gap-2 rounded-xl py-1 text-stone-900"
        >
          <LogoMark className="size-10 text-orange-500" />
          <span className="leading-tight max-sm:sr-only">
            <span className="block text-lg font-extrabold tracking-tight">{t("app.name")}</span>
            {/* Not part of the link's name, which stays the app's name. */}
            <span aria-hidden="true" className="block text-xs font-semibold text-orange-700">
              {t("home.titlePlace")}
            </span>
          </span>
        </Link>

        <div className="hidden flex-1 items-center justify-center gap-1 lg:flex">{pageLinks()}</div>

        <div className="ml-auto flex items-center gap-1.5 lg:ml-0">
          {status === "authenticated" && user ? (
            <Dropdown
              summaryClass="flex items-center gap-2 rounded-full border border-stone-200 py-1 pr-2.5 pl-1 text-sm font-medium text-stone-800 transition-colors hover:border-stone-300 hover:bg-stone-50"
              summary={
                <>
                  <span
                    aria-hidden="true"
                    className="flex size-8 items-center justify-center rounded-full bg-orange-500 font-bold text-white"
                  >
                    {[...user.displayName.trim()][0]?.toUpperCase()}
                  </span>
                  <span className="max-w-32 truncate max-md:sr-only">{user.displayName}</span>
                  <span className="sr-only">{t("nav.account")}</span>
                  <ChevronDownIcon className="size-4 text-stone-500" />
                </>
              }
            >
              <p className="px-3 pt-2 pb-1 text-sm font-semibold break-words text-stone-900">{user.displayName}</p>
              <p className="px-3 pb-2 text-sm break-all text-stone-600">{user.email}</p>
              <div className="border-t border-stone-100 pt-1">
                {customer && (
                  <NavLink to={href("/account/reservations")} className={menuLinkClass}>
                    {t("nav.myReservations")}
                  </NavLink>
                )}
                {/* A customer's account area contains their reservations, which have their own link. */}
                <NavLink to={href(ROLE_HOME[user.role])} exact={customer} className={menuLinkClass}>
                  {t(ROLE_LINK_LABEL[user.role])}
                </NavLink>
              </div>
              <div className="mt-1 border-t border-stone-100 pt-1">
                <button
                  type="button"
                  onClick={onSignOut}
                  className="block w-full rounded-xl px-3 py-2.5 text-left text-sm font-medium text-red-700 hover:bg-red-50"
                >
                  {t("nav.signOut")}
                </button>
              </div>
            </Dropdown>
          ) : (
            // Hidden but taking their space while the session is checked, so the language links don't move.
            <div className={`flex items-center gap-1.5 ${status === "loading" ? "invisible" : ""}`}>
              <NavLink to={href("/login")}>{t("nav.signIn")}</NavLink>
              <Link
                href={href("/register")}
                className="rounded-full bg-orange-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-orange-800 max-sm:hidden"
              >
                {t("nav.createAccount")}
              </Link>
            </div>
          )}
          <div className="ml-1 flex items-center gap-1.5 text-sm">
            <GlobeIcon className="size-5 text-stone-600 max-sm:hidden" />
            <LanguageSwitcher />
          </div>
          <div className="lg:hidden">
            <Dropdown
              summaryClass="flex size-10 items-center justify-center rounded-full border border-stone-200 text-stone-800 hover:bg-stone-50"
              summary={
                <>
                  <MenuIcon className="size-5" />
                  <span className="sr-only">{t("nav.menu")}</span>
                </>
              }
            >
              {pageLinks(menuLinkClass)}
              {status !== "authenticated" && (
                <div className="mt-1 border-t border-stone-100 pt-2 sm:hidden">
                  <Link
                    href={href("/register")}
                    className="block rounded-xl bg-orange-700 px-3 py-2.5 text-center text-sm font-semibold text-white hover:bg-orange-800"
                  >
                    {t("nav.createAccount")}
                  </Link>
                </div>
              )}
            </Dropdown>
          </div>
        </div>
      </nav>
    </header>
  );
}
