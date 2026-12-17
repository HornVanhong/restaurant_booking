"use client";

import Link from "next/link";
import { useState } from "react";

import { provinceKey } from "@/components/discovery/options";
import { SearchIcon, StoreIcon } from "@/components/icons";
import { RestaurantStatusBadge } from "@/components/owner/RestaurantStatusBadge";
import { useResource } from "@/components/owner/useResource";
import { Field, SelectField } from "@/components/ui/Field";
import { listAdminRestaurants } from "@/lib/api/admin";
import type { RestaurantStatus } from "@/lib/api/types";
import { formatDateShort, localDateIn } from "@/lib/i18n/format";
import { useI18n } from "@/lib/i18n/I18nProvider";

import { Pager } from "./Pager";
import {
  AdminHeader,
  AdminLoaded,
  Cell,
  EmptyState,
  ListCount,
  ListHead,
  Monogram,
  Row,
  Rows,
  toolbarClass,
  toolbarSubmitClass,
} from "./ui";

const COLUMNS = "md:grid-cols-[minmax(0,2.2fr)_minmax(0,1.2fr)_minmax(0,2fr)_minmax(0,1.3fr)_minmax(0,1fr)]";

const STATUSES: RestaurantStatus[] = ["PENDING_REVIEW", "APPROVED", "SUSPENDED", "REJECTED", "DRAFT"];

export function RestaurantList() {
  const { t, href, locale } = useI18n();
  const [filter, setFilter] = useState({
    status: "PENDING_REVIEW" as RestaurantStatus | "",
    q: "",
    page: 0,
  });
  const [search, setSearch] = useState("");
  const list = useResource(() => listAdminRestaurants({ ...filter, q: filter.q || undefined }), JSON.stringify(filter));
  return (
    <>
      <AdminHeader title={t("admin.nav.restaurants")} description={t("admin.restaurants.subtitle")} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setFilter((f) => ({ ...f, q: search.trim(), page: 0 }));
        }}
        className={toolbarClass}
      >
        <SelectField
          label={t("admin.restaurants.status")}
          value={filter.status}
          onChange={(e) =>
            setFilter((f) => ({
              ...f,
              status: e.target.value as RestaurantStatus | "",
              page: 0,
            }))
          }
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
        <button type="submit" className={toolbarSubmitClass}>
          <SearchIcon className="size-4" />
          {t("admin.restaurants.find")}
        </button>
      </form>
      <AdminLoaded resource={list}>
        {(page) => (
          <>
            {page.items.length === 0 ? (
              <EmptyState status title={t("admin.restaurants.none")} icon={<StoreIcon className="size-6" />} />
            ) : (
              <div className="space-y-3">
                <ListCount>{t("admin.restaurants.count", { count: page.totalElements })}</ListCount>
                <div>
                  <ListHead
                    columns={COLUMNS}
                    labels={[
                      t("admin.restaurants.name"),
                      t("admin.restaurants.location"),
                      t("admin.restaurants.owners"),
                      t("admin.restaurants.status"),
                      t("admin.restaurants.created"),
                    ]}
                  />
                  <Rows>
                    {page.items.map((r) => (
                      <Row key={r.id} columns={COLUMNS}>
                        <div className="flex min-w-0 items-center gap-3">
                          <Monogram name={r.name} />
                          <Link
                            href={href(`/admin/restaurants/${r.id}`)}
                            className="min-w-0 font-semibold break-words text-ink underline-offset-4 hover:text-brand-deep hover:underline"
                          >
                            {r.name}
                          </Link>
                        </div>
                        <Cell label={t("admin.restaurants.location")}>
                          {r.province ? t(provinceKey(r.province.code)) : t("admin.restaurants.noLocation")}
                        </Cell>
                        <Cell label={t("admin.restaurants.owners")}>
                          {r.owners.length === 0 ? (
                            t("admin.restaurants.noOwners")
                          ) : (
                            <span className="block space-y-0.5">
                              {r.owners.map((o) => (
                                <span key={o.userId} className="block">
                                  {o.displayName} <span className="block break-all text-ink-soft">({o.email})</span>
                                </span>
                              ))}
                            </span>
                          )}
                        </Cell>
                        <Cell label={t("admin.restaurants.status")}>
                          <RestaurantStatusBadge status={r.status} />
                        </Cell>
                        <Cell label={t("admin.restaurants.created")}>
                          {formatDateShort(localDateIn(r.createdAt, "Asia/Phnom_Penh"), locale)}
                        </Cell>
                      </Row>
                    ))}
                  </Rows>
                </div>
              </div>
            )}
            <Pager
              page={page.page}
              totalPages={page.totalPages}
              go={(next) => setFilter((f) => ({ ...f, page: next }))}
            />
          </>
        )}
      </AdminLoaded>
    </>
  );
}
