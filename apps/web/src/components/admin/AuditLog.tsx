"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { HistoryIcon } from "@/components/icons";
import { useResource } from "@/components/owner/useResource";
import { Field, SelectField } from "@/components/ui/Field";
import { listAuditEvents } from "@/lib/api/admin";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { en } from "@/lib/i18n/messages/en";

import { AuditTable } from "./AuditTable";
import { Pager } from "./Pager";
import { adminButtonClass, AdminHeader, AdminLoaded, EmptyState, ListCount, toolbarClass } from "./ui";

const ACTIONS = Object.keys(en.admin.audit.actions) as (keyof typeof en.admin.audit.actions)[];

export function AuditLog() {
  const params = useSearchParams();
  const restaurantId = params.get("restaurantId") ?? "";
  const actorId = params.get("actorId") ?? "";
  // A new filter from a link starts the page again.
  return <Log key={`${restaurantId}/${actorId}`} restaurantId={restaurantId} actorId={actorId} />;
}

function Log({ restaurantId, actorId }: { restaurantId: string; actorId: string }) {
  const { t } = useI18n();
  const [filter, setFilter] = useState({ action: "", restaurantId, actorId, from: "", to: "", page: 0 });
  const [names, setNames] = useState({ restaurant: "", actor: "" });
  const set = (change: Partial<typeof filter>) => setFilter((f) => ({ ...f, page: 0, ...change }));
  const valid = filter.from === "" || filter.to === "" || filter.from <= filter.to;
  const [applied, setApplied] = useState(filter);
  if (valid && applied !== filter) setApplied(filter);
  const list = useResource(() => listAuditEvents(applied), JSON.stringify(applied));

  return (
    <>
      <AdminHeader title={t("admin.nav.audit")} description={t("admin.audit.subtitle")} />
      <form onSubmit={(e) => e.preventDefault()} noValidate className={toolbarClass}>
        <SelectField
          label={t("admin.audit.action")}
          value={filter.action}
          onChange={(e) => set({ action: e.target.value })}
        >
          <option value="">{t("admin.audit.allActions")}</option>
          {ACTIONS.map((action) => (
            <option key={action} value={action}>
              {t(`admin.audit.actions.${action}`)}
            </option>
          ))}
        </SelectField>
        <Field label={t("admin.audit.from")} type="date" value={filter.from} onChange={(e) => set({ from: e.target.value })} />
        <Field
          label={t("admin.audit.to")}
          type="date"
          value={filter.to}
          onChange={(e) => set({ to: e.target.value })}
          error={valid ? undefined : t("admin.audit.rangeError")}
        />
      </form>
      {(filter.actorId || filter.restaurantId) && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          {filter.actorId && (
            <>
              {names.actor && (
                <span className="rounded-full bg-peach px-3 py-1 font-medium text-brand-deep">
                  {t("admin.audit.personFilter", { name: names.actor })}
                </span>
              )}
              <button type="button" className={adminButtonClass} onClick={() => set({ actorId: "" })}>
                {t("admin.audit.clearPerson")}
              </button>
            </>
          )}
          {filter.restaurantId && (
            <>
              {names.restaurant && (
                <span className="rounded-full bg-peach px-3 py-1 font-medium text-brand-deep">
                  {t("admin.audit.restaurantFilter", { name: names.restaurant })}
                </span>
              )}
              <button type="button" className={adminButtonClass} onClick={() => set({ restaurantId: "" })}>
                {t("admin.audit.clearRestaurant")}
              </button>
            </>
          )}
        </div>
      )}
      <AdminLoaded resource={list}>
        {(page) => (
          <>
            {page.items.length === 0 ? (
              <EmptyState status title={t("admin.audit.none")} icon={<HistoryIcon className="size-6" />} />
            ) : (
              <ListCount>{t("admin.audit.count", { count: page.totalElements })}</ListCount>
            )}
            <AuditTable
              events={page.items}
              onActor={
                filter.actorId
                  ? undefined
                  : (event) => {
                      setNames((n) => ({ ...n, actor: event.actorName }));
                      set({ actorId: event.actorUserId });
                    }
              }
              onRestaurant={
                filter.restaurantId
                  ? undefined
                  : (event) => {
                      setNames((n) => ({ ...n, restaurant: event.restaurantName ?? "" }));
                      set({ restaurantId: event.restaurantId! });
                    }
              }
            />
            <Pager page={page.page} totalPages={page.totalPages} go={(next) => setFilter((f) => ({ ...f, page: next }))} />
          </>
        )}
      </AdminLoaded>
    </>
  );
}
