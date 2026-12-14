"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { Loaded } from "@/components/owner/Loaded";
import { PageTitle, smallButtonClass } from "@/components/owner/ui";
import { useResource } from "@/components/owner/useResource";
import { Field, SelectField } from "@/components/ui/Field";
import { listAuditEvents } from "@/lib/api/admin";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { en } from "@/lib/i18n/messages/en";

import { AuditTable } from "./AuditTable";
import { Pager } from "./Pager";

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
      <PageTitle>{t("admin.nav.audit")}</PageTitle>
      <form onSubmit={(e) => e.preventDefault()} noValidate className="flex flex-wrap items-end gap-3">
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
              {names.actor && <span>{t("admin.audit.personFilter", { name: names.actor })}</span>}
              <button type="button" className={smallButtonClass} onClick={() => set({ actorId: "" })}>
                {t("admin.audit.clearPerson")}
              </button>
            </>
          )}
          {filter.restaurantId && (
            <>
              {names.restaurant && <span>{t("admin.audit.restaurantFilter", { name: names.restaurant })}</span>}
              <button type="button" className={smallButtonClass} onClick={() => set({ restaurantId: "" })}>
                {t("admin.audit.clearRestaurant")}
              </button>
            </>
          )}
        </div>
      )}
      <Loaded resource={list}>
        {(page) => (
          <>
            <p role="status" className="text-sm text-stone-600">
              {page.items.length === 0 ? t("admin.audit.none") : t("admin.audit.count", { count: page.totalElements })}
            </p>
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
      </Loaded>
    </>
  );
}
