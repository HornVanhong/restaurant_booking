"use client";

import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

import { Avatar } from "@/components/admin/ui";
import { useAuth } from "@/components/auth/AuthProvider";
import { RequireRole } from "@/components/auth/RequireRole";
import {
  AlertIcon,
  BellIcon,
  BowlIcon,
  CalendarIcon,
  ChartIcon,
  ClockIcon,
  ExternalIcon,
  GridIcon,
  ImageIcon,
  LogOutIcon,
  LogoMark,
  SlidersIcon,
  StoreIcon,
  TableIcon,
} from "@/components/icons";
import { Loading } from "@/components/ui/Loading";
import { primaryLinkClass, textLinkClass } from "@/components/ui/styles";
import { getOwnerRestaurant, getWeeklyHours, listTables } from "@/lib/api/owner";
import type { OwnerRestaurant } from "@/lib/api/types";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { MessageKey } from "@/lib/i18n/translate";

import { RestaurantStatusBadge, STATUS_STYLE } from "./RestaurantStatusBadge";
import { useResource } from "./useResource";

/** What the restaurant still lacks to take bookings, read from the weekly hours and the tables. */
export interface Setup {
  hours: boolean;
  table: boolean;
}

export interface RestaurantContextValue {
  restaurant: OwnerRestaurant;
  setRestaurant: (restaurant: OwnerRestaurant) => void;
  reload: () => void;
  /** Read again for the page now open; `null` until it has arrived, and when it could not be read. */
  setup: Setup | null;
  setupError: MessageKey | null;
  reloadSetup: () => void;
}

const RestaurantContext = createContext<RestaurantContextValue | null>(null);

export function useRestaurant(): RestaurantContextValue {
  const value = useContext(RestaurantContext);
  if (!value) throw new Error("useRestaurant must be used inside <RestaurantShell>");
  return value;
}

const SECTIONS = [
  ["overview", "", GridIcon],
  ["reservations", "/reservations", CalendarIcon],
  ["analytics", "/analytics", ChartIcon],
  ["profile", "/profile", StoreIcon],
  ["hours", "/hours", ClockIcon],
  ["photos", "/photos", ImageIcon],
  ["menu", "/menu", BowlIcon],
  ["tables", "/tables", TableIcon],
  ["booking", "/booking", SlidersIcon],
  ["alerts", "/alerts", BellIcon],
] as const;

/** Frame of every page of one restaurant: admin-style sidebar, status header, and section links (SPEC-005 §2.1, CHORE-058). */
export function RestaurantShell({ children }: { children: React.ReactNode }) {
  const { id } = useParams<{ id: string }>();
  return (
    <div data-owner-workspace className="flex flex-1 flex-col">
      <RequireRole roles={["RESTAURANT_OWNER"]}>
        <Frame key={id} id={id}>
          {children}
        </Frame>
      </RequireRole>
    </div>
  );
}

function Frame({ id, children }: { id: string; children: React.ReactNode }) {
  const { t, href } = useI18n();
  const resource = useResource(() => getOwnerRestaurant(id), id);
  const restaurant = resource.data;
  const missing = resource.status === 404 || resource.status === 400;

  if (!restaurant || missing) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-10 sm:px-6">
        {missing ? (
          <>
            <h1 className="font-display text-2xl">{t("owner.notFound")}</h1>
            <p>
              <Link href={href("/owner")} className={textLinkClass}>
                {t("owner.back")}
              </Link>
            </p>
          </>
        ) : resource.error ? (
          <p role="alert">{t(resource.error)}</p>
        ) : (
          <Loading />
        )}
      </div>
    );
  }

  return (
    <Workspace id={id} restaurant={restaurant} setRestaurant={resource.setData} reload={resource.reload}>
      {children}
    </Workspace>
  );
}

interface WorkspaceProps {
  id: string;
  restaurant: OwnerRestaurant;
  setRestaurant: (restaurant: OwnerRestaurant) => void;
  reload: () => void;
  children: React.ReactNode;
}

/**
 * Hours and tables are read once here for the page now open, so the section links and the Overview share one answer
 * (no second request). While it loads again the last answer stays on the links, but the Overview waits for the
 * fresh one; an error is "unknown", never "incomplete".
 */
function Workspace({ id, restaurant, setRestaurant, reload, children }: WorkspaceProps) {
  const { t, href } = useI18n();
  const { user, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const setup = useResource<Setup>(async () => {
    const [hours, tables] = await Promise.all([getWeeklyHours(id), listTables(id)]);
    return { hours: hours.weekly.length > 0, table: tables.some((x) => x.active) };
  }, `${id}|${pathname}`);
  const style = STATUS_STYLE[restaurant.status];
  const showReason = restaurant.statusReason && (restaurant.status === "REJECTED" || restaurant.status === "SUSPENDED");

  async function signOut() {
    await logout();
    router.replace(href("/"));
  }

  return (
    <RestaurantContext.Provider
      value={{
        restaurant,
        setRestaurant,
        reload,
        setup: setup.loading ? null : setup.data,
        setupError: setup.error,
        reloadSetup: setup.reload,
      }}
    >
      <div className="mx-auto grid w-full max-w-[100rem] flex-1 grid-cols-[minmax(0,1fr)] content-start gap-4 px-3 pt-3 sm:px-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-6 lg:px-6 lg:pt-6">
        <aside className="min-w-0 rounded-3xl border border-line bg-cream shadow-soft lg:sticky lg:top-22 lg:flex lg:h-[calc(100dvh-7rem)] lg:flex-col">
          <p className="hidden items-center gap-3 px-6 pt-6 pb-4 lg:flex">
            <span className="grid size-10 place-items-center rounded-2xl bg-white shadow-soft">
              <LogoMark className="size-6 text-brand" />
            </span>
            <span className="leading-tight">
              <span className="block font-editorial text-lg text-ink">{t("app.name")}</span>
              <span className="block text-xs font-medium tracking-[0.12em] text-ink-warm uppercase">
                {t("owner.title")}
              </span>
            </span>
          </p>
          <SidebarNav id={id} setup={setup.data} />
          {user && (
            <div className="m-3 hidden rounded-2xl border border-line bg-white p-3 lg:block">
              <div className="flex items-center gap-3">
                <Avatar name={user.displayName} />
                <p className="min-w-0 text-sm leading-tight">
                  <span className="sr-only">{t("admin.shell.signedInAs")} </span>
                  <span className="block truncate font-semibold text-ink">{user.displayName}</span>
                  <span className="block truncate text-xs text-ink-soft">{t("account.roleName.RESTAURANT_OWNER")}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={signOut}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-full border border-line px-3 py-2 text-sm font-medium text-ink-soft transition-colors duration-200 hover:border-coral hover:bg-peach hover:text-brand-deep"
              >
                <LogOutIcon className="size-4" />
                {t("nav.signOut")}
              </button>
            </div>
          )}
        </aside>
        <div className="min-w-0 space-y-6 pb-10 sm:px-2 lg:px-2 lg:pt-2">
          <p className="text-sm">
            <Link href={href("/owner")} className={textLinkClass}>
              {t("owner.back")}
            </Link>
          </p>
          <header className="overflow-hidden rounded-3xl border border-line bg-[linear-gradient(160deg,#ffffff_55%,#fff7f1)] shadow-soft">
            <div aria-hidden="true" className={`h-1 transition-colors duration-500 ${style.dot}`} />
            <div className="space-y-4 p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
                <div className="min-w-0 flex-1 basis-72">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <p className="font-editorial text-2xl tracking-tight text-ink break-words sm:text-3xl">
                      {restaurant.name}
                    </p>
                    <RestaurantStatusBadge status={restaurant.status} />
                  </div>
                  <p className="mt-2 max-w-2xl text-ink-warm">{t(`owner.overview.statusText.${restaurant.status}`)}</p>
                </div>
                {restaurant.status === "APPROVED" && (
                  <Link
                    href={href(`/restaurants/${restaurant.slug}`)}
                    className={`${primaryLinkClass} max-md:min-h-11 max-sm:w-full`}
                  >
                    {t("owner.overview.viewPublic")}
                    <ExternalIcon className="size-4" />
                  </Link>
                )}
              </div>
              {showReason && (
                <div className="flex gap-3 rounded-xl border border-red-200 border-l-4 border-l-red-700 bg-red-50 px-4 py-3 text-red-900">
                  <AlertIcon className="mt-0.5 size-5 shrink-0" />
                  <div className="min-w-0">
                    <p className="font-semibold">{t("owner.overview.reason")}</p>
                    <p className="break-words">{restaurant.statusReason}</p>
                  </div>
                </div>
              )}
            </div>
          </header>
          <div className="space-y-6">{children}</div>
        </div>
      </div>
    </RestaurantContext.Provider>
  );
}

// The current section has a peach pill, deep terracotta text and a bar on lg+, so it is not told by colour alone.
const linkClass =
  "group relative flex min-h-11 shrink-0 items-center gap-3 rounded-full px-4 py-2 text-sm font-medium whitespace-nowrap text-ink-warm transition-[background-color,color,box-shadow] duration-200 hover:bg-white/80 hover:text-ink focus-visible:-outline-offset-2 aria-[current=page]:bg-peach aria-[current=page]:font-semibold aria-[current=page]:text-brand-deep aria-[current=page]:shadow-[inset_0_0_0_1px_var(--color-coral)] lg:min-h-10 lg:aria-[current=page]:before:absolute lg:aria-[current=page]:before:inset-y-2 lg:aria-[current=page]:before:-left-3 lg:aria-[current=page]:before:w-1 lg:aria-[current=page]:before:rounded-r-full lg:aria-[current=page]:before:bg-brand";

/**
 * The ten sections: a floating vertical sidebar from lg up, and a scrolling pill strip below lg. A dot, with text
 * for screen readers, marks hours and tables that are not set up (once that is known).
 */
function SidebarNav({ id, setup }: { id: string; setup: Setup | null }) {
  const { t, href } = useI18n();
  const pathname = usePathname();
  const list = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({ start: false, end: false });

  const measure = useCallback(() => {
    const el = list.current;
    if (!el) return;
    setEdge({ start: el.scrollLeft > 1, end: el.scrollLeft < el.scrollWidth - el.clientWidth - 1 });
  }, []);

  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const current = el.querySelector<HTMLElement>("[aria-current='page']");
    if (current && el.scrollWidth > el.clientWidth) {
      el.scrollLeft = current.offsetLeft - (el.clientWidth - current.offsetWidth) / 2;
    }
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [pathname, measure]);

  const incomplete = (name: string) =>
    (name === "hours" && setup?.hours === false) || (name === "tables" && setup?.table === false);
  const fade = "pointer-events-none absolute inset-y-0 z-10 w-10 transition-opacity duration-300 lg:hidden";

  return (
    <nav aria-label={t("owner.sections")} className="relative p-2 lg:flex-1 lg:overflow-y-auto lg:px-3 lg:py-1">
      <ul
        ref={list}
        onScroll={measure}
        className="relative flex gap-1 overflow-x-auto [scrollbar-width:none] lg:flex-col lg:gap-1.5 lg:overflow-visible [&::-webkit-scrollbar]:hidden"
      >
        {SECTIONS.map(([name, path, Icon]) => {
          const target = href(`/owner/restaurants/${id}${path}`);
          return (
            <li key={name} className="shrink-0">
              <Link href={target} aria-current={pathname === target ? "page" : undefined} className={linkClass}>
                <Icon className="size-5 shrink-0 text-ink-warm/70 transition-colors duration-200 group-hover:text-brand group-aria-[current=page]:text-brand" />
                <span className="flex-1">{t(`owner.nav.${name}`)}</span>
                {incomplete(name) && (
                  <>
                    <span
                      aria-hidden="true"
                      title={t("owner.setupIncomplete")}
                      className="size-2 shrink-0 rounded-full bg-amber-500 ring-2 ring-white"
                    />
                    <span className="sr-only">{t("owner.setupIncomplete")}</span>
                  </>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
      <span
        aria-hidden="true"
        className={`${fade} left-0 rounded-l-3xl bg-linear-to-r from-cream ${edge.start ? "opacity-100" : "opacity-0"}`}
      />
      <span
        aria-hidden="true"
        className={`${fade} right-0 rounded-r-3xl bg-linear-to-l from-cream ${edge.end ? "opacity-100" : "opacity-0"}`}
      />
    </nav>
  );
}
