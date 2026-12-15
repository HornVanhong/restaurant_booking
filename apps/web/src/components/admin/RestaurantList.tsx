"use client";

import Link from "next/link";
import { useState } from "react";

import { provinceKey } from "@/components/discovery/options";
import { Loaded } from "@/components/owner/Loaded";
import { RestaurantStatusBadge } from "@/components/owner/RestaurantStatusBadge";
import { PageTitle } from "@/components/owner/ui";
import { useResource } from "@/components/owner/useResource";
import { Button } from "@/components/ui/Button";
import { Field, SelectField } from "@/components/ui/Field";
import { cardClass, textLinkClass } from "@/components/ui/styles";
import { listAdminRestaurants } from "@/lib/api/admin";
import type { RestaurantStatus } from "@/lib/api/types";
import { useI18n } from "@/lib/i18n/I18nProvider";

import { Pager } from "./Pager";

const STATUSES: RestaurantStatus[] = ["PENDING_REVIEW", "APPROVED", "SUSPENDED", "REJECTED", "DRAFT"];

export function RestaurantList() {
  const { t, href } = useI18n();
  const [filter, setFilter] = useState({ status: "PENDING_REVIEW" as RestaurantStatus | "", q: "", page: 0 });
  const [search, setSearch] = useState("");
  const list = useResource(
    () => listAdminRestaurants({ ...filter, q: filter.q || undefined }),
    JSON.stringify(filter),
  );
  return (
    <>
      <PageTitle>{t("admin.nav.restaurants")}</PageTitle>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setFilter((f) => ({ ...f, q: search.trim(), page: 0 }));
        }}
        className="flex flex-wrap items-end gap-3"
      >
        <SelectField
          label={t("admin.restaurants.status")}
          value={filter.status}
          onChange={(e) => setFilter((f) => ({ ...f, status: e.target.value as RestaurantStatus | "", page: 0 }))}
        >
          <option value="">{t("admin.restaurants.all")}</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`owner.status.${s}`)}
            </option>
          ))}
        </SelectField>
        <Field
          label={t("admin.restaurants.search")}
          type="search"
          maxLength={100}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Button type="submit" variant="secondary">
          {t("admin.restaurants.find")}
        </Button>
      </form>
      <Loaded resource={list}>
        {(page) => (
          <>
            <p role="status" className="text-sm text-stone-600">
              {page.items.length === 0
                ? t("admin.restaurants.none")
                : t("admin.restaurants.count", { count: page.totalElements })}
            </p>
            <ul className="space-y-3">
              {page.items.map((r) => (
                <li key={r.id} className={`${cardClass} space-y-1`}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <Link href={href(`/admin/restaurants/${r.id}`)} className={`${textLinkClass} font-display text-lg break-words`}>
                      {r.name}
                    </Link>
                    <RestaurantStatusBadge status={r.status} />
                  </div>
                  {r.province && <p className="text-sm text-stone-600">{t(provinceKey(r.province.code))}</p>}
                  <p className="text-sm break-words text-stone-600">
                    {r.owners.length === 0
                      ? t("admin.restaurants.noOwners")
                      : `${t("admin.restaurants.owners")}: ${r.owners.map((o) => `${o.displayName} (${o.email})`).join(", ")}`}
                  </p>
                </li>
              ))}
            </ul>
            <Pager page={page.page} totalPages={page.totalPages} go={(next) => setFilter((f) => ({ ...f, page: next }))} />
          </>
        )}
      </Loaded>
    </>
  );
}
