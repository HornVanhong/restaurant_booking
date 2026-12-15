"use client";

import Link from "next/link";
import { useId, useState } from "react";

import { Loaded } from "@/components/owner/Loaded";
import { PageTitle } from "@/components/owner/ui";
import { useResource } from "@/components/owner/useResource";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { cardClass, textLinkClass } from "@/components/ui/styles";
import { getStatistics, listAdminRestaurants, type Statistics } from "@/lib/api/admin";
import { formatDate } from "@/lib/i18n/format";
import { useI18n } from "@/lib/i18n/I18nProvider";

interface Range {
  from: string;
  to: string;
}

export function Overview() {
  const { t, href, locale } = useI18n();
  const [draft, setDraft] = useState<Range>({ from: "", to: "" });
  const [range, setRange] = useState<Range>({ from: "", to: "" });
  const [invalid, setInvalid] = useState(false);
  const statistics = useResource(
    () => getStatistics(range.from || undefined, range.to || undefined),
    `${range.from}/${range.to}`,
  );
  // Always the number waiting now, whatever range is shown.
  const waiting = useResource(() => listAdminRestaurants({ status: "PENDING_REVIEW", size: 1 }), "waiting");

  function apply(e: React.FormEvent) {
    e.preventDefault();
    const complete = draft.from !== "" && draft.to !== "" && draft.from <= draft.to;
    const empty = draft.from === "" && draft.to === "";
    setInvalid(!complete && !empty);
    if (complete || empty) setRange(draft);
  }

  return (
    <>
      <PageTitle>{t("admin.nav.overview")}</PageTitle>
      <Loaded resource={waiting}>
        {(page) =>
          page.totalElements === 0 ? (
            <p>{t("admin.overview.nothingWaiting")}</p>
          ) : (
            <p>
              <Link href={href("/admin/restaurants")} className={textLinkClass}>
                {t("admin.overview.waiting", { count: page.totalElements })}
              </Link>
            </p>
          )
        }
      </Loaded>
      <form onSubmit={apply} noValidate className="flex flex-wrap items-end gap-3">
        <Field
          label={t("admin.overview.from")}
          type="date"
          value={draft.from}
          onChange={(e) => setDraft((d) => ({ ...d, from: e.target.value }))}
        />
        <Field
          label={t("admin.overview.to")}
          type="date"
          value={draft.to}
          onChange={(e) => setDraft((d) => ({ ...d, to: e.target.value }))}
          error={invalid ? t("admin.overview.rangeError") : undefined}
        />
        <Button type="submit" variant="secondary">
          {t("admin.overview.apply")}
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() => {
            setDraft({ from: "", to: "" });
            setRange({ from: "", to: "" });
            setInvalid(false);
          }}
        >
          {t("admin.overview.all")}
        </Button>
      </form>
      <p role="status" className="text-sm text-stone-600">
        {range.from
          ? t("admin.overview.showingRange", {
              from: formatDate(range.from, locale),
              to: formatDate(range.to, locale),
            })
          : t("admin.overview.showingAll")}
      </p>
      <Loaded resource={statistics}>{(data) => <Counts data={data} />}</Loaded>
    </>
  );
}

function Counts({ data }: { data: Statistics }) {
  const { t } = useI18n();
  const groups = [
    {
      title: t("admin.overview.users"),
      total: data.users.total,
      rows: (["CUSTOMER", "RESTAURANT_OWNER", "ADMIN"] as const).map((k) => [t(`account.roleName.${k}`), data.users[k]] as const),
    },
    {
      title: t("admin.overview.restaurants"),
      total: data.restaurants.total,
      rows: (["DRAFT", "PENDING_REVIEW", "APPROVED", "REJECTED", "SUSPENDED"] as const).map(
        (k) => [t(`owner.status.${k}`), data.restaurants[k]] as const,
      ),
    },
    {
      title: t("admin.overview.reservations"),
      total: data.reservations.total,
      rows: (["CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"] as const).map(
        (k) => [t(`reservations.statusName.${k}`), data.reservations[k]] as const,
      ),
    },
  ];
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {groups.map((group) => (
        <Group key={group.title} {...group} />
      ))}
    </div>
  );
}

function Group({ title, total, rows }: { title: string; total: number; rows: (readonly [string, number])[] }) {
  const { t } = useI18n();
  const id = useId();
  return (
    <section aria-labelledby={id} className={`${cardClass} border-t-4 border-t-orange-500`}>
      <h2 id={id} className="text-sm font-medium text-stone-600">
        {title}
      </h2>
      <p className="mt-1 font-display text-4xl font-semibold tabular-nums">{total}</p>
      <table className="mt-3 w-full text-sm">
        <caption className="sr-only">{title}</caption>
        <thead className="sr-only">
          <tr>
            <th scope="col">{t("admin.overview.group")}</th>
            <th scope="col">{t("admin.overview.count")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, count]) => (
            <tr key={name} className="border-t border-stone-100">
              <th scope="row" className="py-1 text-left font-normal">
                {name}
              </th>
              <td className="py-1 text-right tabular-nums">{count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
