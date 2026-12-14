"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { createContext, useContext } from "react";

import { RequireRole } from "@/components/auth/RequireRole";
import { Loading } from "@/components/ui/Loading";
import { textLinkClass } from "@/components/ui/styles";
import { getOwnerRestaurant } from "@/lib/api/owner";
import type { OwnerRestaurant } from "@/lib/api/types";
import { useI18n } from "@/lib/i18n/I18nProvider";

import { RestaurantStatusBadge } from "./RestaurantStatusBadge";
import { useResource } from "./useResource";

export interface RestaurantContextValue {
  restaurant: OwnerRestaurant;
  setRestaurant: (restaurant: OwnerRestaurant) => void;
  reload: () => void;
}

const RestaurantContext = createContext<RestaurantContextValue | null>(null);

export function useRestaurant(): RestaurantContextValue {
  const value = useContext(RestaurantContext);
  if (!value) throw new Error("useRestaurant must be used inside <RestaurantShell>");
  return value;
}

const SECTIONS = [
  ["overview", ""],
  ["reservations", "/reservations"],
  ["analytics", "/analytics"],
  ["profile", "/profile"],
  ["hours", "/hours"],
  ["photos", "/photos"],
  ["menu", "/menu"],
  ["tables", "/tables"],
  ["booking", "/booking"],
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
  const pathname = usePathname();
  const resource = useResource(() => getOwnerRestaurant(id), id);
  const restaurant = resource.data;
  const missing = resource.status === 404 || resource.status === 400;

  const back = (
    <Link href={href("/owner")} className={textLinkClass}>
      {t("owner.back")}
    </Link>
  );

  if (!restaurant || missing) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-10 sm:px-6">
        {missing ? (
          <>
            <h1 className="font-serif text-2xl">{t("owner.notFound")}</h1>
            <p>{back}</p>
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
    <RestaurantContext.Provider value={{ restaurant, setRestaurant: resource.setData, reload: resource.reload }}>
      <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6">
        <p className="text-sm">{back}</p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <p className="font-serif text-xl break-words">{restaurant.name}</p>
          <RestaurantStatusBadge status={restaurant.status} />
        </div>
        <nav aria-label={t("owner.sections")} className="mt-4 border-b border-stone-200">
          <ul className="flex flex-wrap">
            {SECTIONS.map(([name, path]) => {
              const target = href(`/owner/restaurants/${id}${path}`);
              return (
                <li key={name}>
                  <Link
                    href={target}
                    aria-current={pathname === target ? "page" : undefined}
                    className="block border-b-2 border-transparent px-3 py-2 text-sm font-medium text-stone-700 aria-[current=page]:border-amber-800 aria-[current=page]:text-stone-900"
                  >
                    {t(`owner.nav.${name}`)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="mt-6 space-y-6">{children}</div>
      </div>
    </RestaurantContext.Provider>
  );
}
