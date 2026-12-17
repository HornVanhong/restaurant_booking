"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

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

/** Frame of every page of one restaurant: name, status and section links (SPEC-005 §2.1). */
export function RestaurantShell({ children }: { children: React.ReactNode }) {
  const { id } = useParams<{ id: string }>();
  return (
    <RequireRole roles={["RESTAURANT_OWNER"]}>
      <Frame key={id} id={id}>
        {children}
      </Frame>
    </RequireRole>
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
  const pathname = usePathname();
  const setup = useResource<Setup>(async () => {
    const [hours, tables] = await Promise.all([getWeeklyHours(id), listTables(id)]);
    return { hours: hours.weekly.length > 0, table: tables.some((x) => x.active) };
  }, `${id}|${pathname}`);
  const style = STATUS_STYLE[restaurant.status];
  const showReason = restaurant.statusReason && (restaurant.status === "REJECTED" || restaurant.status === "SUSPENDED");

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
      <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
        <p className="text-sm">
          <Link href={href("/owner")} className={textLinkClass}>
            {t("owner.back")}
          </Link>
        </p>
        <header className="mt-3 overflow-hidden rounded-2xl border border-line bg-white shadow-card">
          <div aria-hidden="true" className={`h-1 transition-colors duration-500 ${style.dot}`} />
          <div className="space-y-4 px-5 pt-5 pb-4 sm:px-6 sm:pt-6">
            <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
              <div className="min-w-0 flex-1 basis-72">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <p className="font-editorial text-2xl tracking-tight break-words sm:text-3xl">{restaurant.name}</p>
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
          <Tabs id={id} setup={setup.data} />
        </header>
        <div className="mt-6 space-y-6">{children}</div>
      </div>
    </RestaurantContext.Provider>
  );
}

/**
 * The ten sections as a scrolling strip. Soft edges show that more lies beyond; the open section is brought into
 * view. A dot, with a text for screen readers, marks hours and tables that are not set up (once that is known).
 */
function Tabs({ id, setup }: { id: string; setup: Setup | null }) {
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
    if (current) el.scrollLeft = current.offsetLeft - (el.clientWidth - current.offsetWidth) / 2;
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [pathname, measure]);

  const incomplete = (name: string) =>
    (name === "hours" && setup?.hours === false) || (name === "tables" && setup?.table === false);
  const fade = "pointer-events-none absolute inset-y-0 z-10 w-10 transition-opacity duration-300";

  return (
    <nav aria-label={t("owner.sections")} className="relative border-t border-line">
      <ul
        ref={list}
        onScroll={measure}
        className="relative flex gap-1 overflow-x-auto px-3 py-1.5 [scrollbar-width:none] sm:px-4 [&::-webkit-scrollbar]:hidden"
      >
        {SECTIONS.map(([name, path, Icon]) => {
          const target = href(`/owner/restaurants/${id}${path}`);
          return (
            <li key={name} className="shrink-0">
              <Link
                href={target}
                aria-current={pathname === target ? "page" : undefined}
                className="group relative flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium whitespace-nowrap text-ink-warm transition-colors duration-200 hover:bg-cream hover:text-ink focus-visible:-outline-offset-2 aria-[current=page]:text-brand-deep after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:origin-center after:scale-x-0 after:rounded-full after:bg-brand after:transition-transform after:duration-300 aria-[current=page]:after:scale-x-100"
              >
                <Icon className="size-[1.125rem] shrink-0 transition-transform duration-200 group-hover:scale-110" />
                {t(`owner.nav.${name}`)}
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
        className={`${fade} left-0 bg-linear-to-r from-white ${edge.start ? "opacity-100" : "opacity-0"}`}
      />
      <span
        aria-hidden="true"
        className={`${fade} right-0 bg-linear-to-l from-white ${edge.end ? "opacity-100" : "opacity-0"}`}
      />
    </nav>
  );
}
