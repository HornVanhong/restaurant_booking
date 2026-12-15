"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { cardClass } from "@/components/ui/styles";
import { getAnalytics } from "@/lib/api/owner";
import type { Analytics as Figures, ReservationStatus } from "@/lib/api/types";
import { addDays, formatDate, formatMonth, todayIn } from "@/lib/i18n/format";
import { useI18n } from "@/lib/i18n/I18nProvider";

import { buckets, MAX_RANGE_DAYS, validRange } from "./analyticsModel";
import { CoversChart } from "./CoversChart";
import { Loaded } from "./Loaded";
import { useResource } from "./useResource";

const STATUSES: ReservationStatus[] = ["CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"];
const DEFAULT_DAYS = 30;

export function Analytics({ restaurantId, timeZone }: { restaurantId: string; timeZone: string }) {
  const { t } = useI18n();
  const [draft, setDraft] = useState(() => {
    const to = todayIn(timeZone);
    return { from: addDays(to, 1 - DEFAULT_DAYS), to };
  });
  const [range, setRange] = useState(draft);
  const [invalid, setInvalid] = useState(false);
  const figures = useResource(() => getAnalytics(restaurantId, range.from, range.to), `${range.from}|${range.to}`);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const ok = validRange(draft.from, draft.to, MAX_RANGE_DAYS);
    setInvalid(!ok);
    if (!ok) return;
    if (draft.from === range.from && draft.to === range.to) figures.reload();
    else setRange(draft);
  }

  return (
    <>
      <form onSubmit={onSubmit} noValidate className="flex flex-wrap items-end gap-3">
        <Field
          label={t("owner.reservations.from")}
          type="date"
          value={draft.from}
          onChange={(e) => setDraft((d) => ({ ...d, from: e.target.value }))}
        />
        <Field
          label={t("owner.reservations.to")}
          type="date"
          value={draft.to}
          onChange={(e) => setDraft((d) => ({ ...d, to: e.target.value }))}
          error={invalid ? t("owner.analytics.rangeError") : undefined}
        />
        <Button type="submit">{t("owner.analytics.show")}</Button>
      </form>
      <Loaded resource={figures}>{(data) => <Results data={data} />}</Loaded>
    </>
  );
}

function Tile({ label, value, note }: { label: string; value: number; note?: string }) {
  return (
    <div className="rounded-2xl border border-stone-200 border-t-4 border-t-orange-500 bg-white p-4 shadow-card">
      <dt className="text-sm text-stone-600">{label}</dt>
      <dd className="mt-1 font-display text-3xl font-semibold tabular-nums">{value}</dd>
      {note && <dd className="mt-1 text-sm text-stone-600">{note}</dd>}
    </div>
  );
}

function Results({ data }: { data: Figures }) {
  const { t, locale } = useI18n();
  const { unit, rows } = buckets(data.days);
  const label = (key: string) => (unit === "month" ? formatMonth(key, locale) : formatDate(key, locale));
  const period = t(unit === "month" ? "owner.analytics.month" : "owner.analytics.date");

  return (
    <>
      <dl className="grid gap-3 sm:grid-cols-2">
        <Tile label={t("owner.analytics.reservations")} value={data.totals.reservations} />
        <Tile
          label={t("owner.analytics.covers")}
          value={data.totals.covers}
          note={t("owner.analytics.coversHint")}
        />
      </dl>
      {data.totals.reservations === 0 ? (
        <p>{t("owner.analytics.empty")}</p>
      ) : (
        <>
          <section>
            <h2 className="mb-2 font-semibold">{t("owner.analytics.byStatus")}</h2>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {STATUSES.map((status) => (
                <Tile
                  key={status}
                  label={t(`reservations.statusName.${status}`)}
                  value={data.byStatus[status].reservations}
                  note={t("owner.analytics.guests", { count: data.byStatus[status].covers })}
                />
              ))}
            </dl>
          </section>
          <section className={cardClass}>
            <h2 className="mb-3 font-semibold">
              {t(unit === "month" ? "owner.analytics.chartMonth" : "owner.analytics.chartDay")}
            </h2>
            <CoversChart
              title={t(unit === "month" ? "owner.analytics.chartMonth" : "owner.analytics.chartDay")}
              bars={rows.map((row) => ({ key: row.key, label: label(row.key), value: row.covers }))}
            />
          </section>
          {/* The same numbers as the chart, for reading and for screen readers. Scrolls on narrow screens. */}
          <div
            role="region"
            aria-label={t(unit === "month" ? "owner.analytics.tableMonth" : "owner.analytics.tableDay")}
            tabIndex={0}
            className="relative max-h-96 overflow-auto rounded-2xl border border-stone-200 bg-white shadow-card"
          >
            <table className="w-full text-sm">
              <caption className="px-3 py-2 text-left font-semibold">
                {t(unit === "month" ? "owner.analytics.tableMonth" : "owner.analytics.tableDay")}
              </caption>
              <thead>
                <tr className="border-b border-stone-200 bg-stone-100 text-left">
                  <th scope="col" className="px-3 py-2">
                    {period}
                  </th>
                  {STATUSES.map((status) => (
                    <th key={status} scope="col" className="px-3 py-2 text-right">
                      {t(`reservations.statusName.${status}`)}
                    </th>
                  ))}
                  <th scope="col" className="px-3 py-2 text-right">
                    {t("owner.analytics.covers")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.key} className="border-b border-stone-100 even:bg-stone-50 hover:bg-orange-50">
                    <th scope="row" className="px-3 py-1.5 text-left font-normal">
                      {label(row.key)}
                    </th>
                    {[row.confirmed, row.completed, row.cancelled, row.noShow, row.covers].map((value, i) => (
                      <td key={i} className="px-3 py-1.5 text-right tabular-nums">
                        {value}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
