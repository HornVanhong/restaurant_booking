"use client";

import Link from "next/link";

import { RequireRole } from "@/components/auth/RequireRole";
import { cardClass, primaryLinkClass } from "@/components/ui/styles";
import { listRestaurants } from "@/lib/api/owner";
import { useI18n } from "@/lib/i18n/I18nProvider";

import { Loaded } from "./Loaded";
import { RestaurantStatusBadge } from "./RestaurantStatusBadge";
import { PageTitle } from "./ui";
import { useResource } from "./useResource";

export function RestaurantList() {
  return (
    <RequireRole roles={["RESTAURANT_OWNER"]}>
      <ListContent />
    </RequireRole>
  );
}

function ListContent() {
  const { t, href } = useI18n();
  const restaurants = useResource(listRestaurants, "restaurants");
  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-10 sm:px-6">
      <PageTitle>{t("owner.title")}</PageTitle>
      <Loaded resource={restaurants}>
        {(items) =>
          items.length === 0 ? (
            <div className={cardClass}>
              <p>{t("owner.empty")}</p>
              <p className="mt-4">
                <Link href={href("/owner/restaurants/new")} className={primaryLinkClass}>
                  {t("owner.addFirst")}
                </Link>
              </p>
            </div>
          ) : (
            <>
              <p>
                <Link href={href("/owner/restaurants/new")} className={primaryLinkClass}>
                  {t("owner.add")}
                </Link>
              </p>
              <ul className="space-y-3">
                {items.map((r) => (
                  <li key={r.id} className={`${cardClass} flex flex-wrap items-center justify-between gap-3`}>
                    <Link href={href(`/owner/restaurants/${r.id}`)} className="font-display text-lg underline">
                      {r.name}
                    </Link>
                    <RestaurantStatusBadge status={r.status} />
                  </li>
                ))}
              </ul>
            </>
          )
        }
      </Loaded>
    </div>
  );
}
