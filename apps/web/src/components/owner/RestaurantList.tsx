"use client";

import Link from "next/link";

import { RequireRole } from "@/components/auth/RequireRole";
import { ArrowIcon, PlateIcon, PlusIcon } from "@/components/icons";
import { primaryLinkClass } from "@/components/ui/styles";
import { listRestaurants } from "@/lib/api/owner";
import type { OwnerRestaurantSummary, RestaurantStatus } from "@/lib/api/types";
import { formatDateShort, localDateIn } from "@/lib/i18n/format";
import { useI18n } from "@/lib/i18n/I18nProvider";

import { Loaded } from "./Loaded";
import { RestaurantStatusBadge, STATUS_STYLE } from "./RestaurantStatusBadge";
import { useResource } from "./useResource";

/** The list carries no time zone of its own; the platform's default zone gives the calendar day. */
const ZONE = "Asia/Phnom_Penh";
const ORDER: RestaurantStatus[] = ["APPROVED", "PENDING_REVIEW", "DRAFT", "REJECTED", "SUSPENDED"];

export function RestaurantList() {
  return (
    <RequireRole roles={["RESTAURANT_OWNER"]}>
      <ListContent />
    </RequireRole>
  );
}

/** First letter of the first one or two words, whole graphemes so Khmer signs stay with their letter. */
function initials(name: string): string {
  const first = (word: string) =>
    typeof Intl.Segmenter === "function"
      ? ([...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(word)][0]?.segment ?? "")
      : (Array.from(word)[0] ?? "");
  return name.trim().split(/\s+/).slice(0, 2).map(first).join("").toUpperCase();
}

function ListContent() {
  const { t, href } = useI18n();
  const restaurants = useResource(listRestaurants, "restaurants");
  const items = restaurants.data;
  const waiting = items === null && restaurants.loading;
  const add = (
    <Link href={href("/owner/restaurants/new")} className={`${primaryLinkClass} max-md:min-h-11 max-sm:w-full`}>
      <PlusIcon className="size-4" />
      {t("owner.add")}
    </Link>
  );

  return (
    <>
      <div className="border-b border-stone-800/40 bg-[radial-gradient(48rem_22rem_at_100%_0%,rgb(198_93_53/0.34),transparent_70%),linear-gradient(135deg,#24211e_0%,#342822_100%)] text-white">
        <header className="mx-auto flex w-full max-w-5xl flex-wrap items-end justify-between gap-x-6 gap-y-4 px-4 py-8 sm:px-6 sm:py-10">
          <div className="min-w-0 flex-1 basis-80 space-y-2">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <h1 className="font-editorial text-3xl tracking-tight text-white break-words sm:text-4xl">
                {t("owner.title")}
              </h1>
              {items && items.length > 0 && (
                <span className="rounded-full bg-white/15 px-3 py-1 text-sm font-semibold text-peach ring-1 ring-white/15">
                  {t("owner.count", { count: items.length })}
                </span>
              )}
            </div>
            <p className="max-w-xl text-stone-300">{t("owner.subtitle")}</p>
          </div>
          {items && items.length > 0 && add}
        </header>
      </div>
      <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        {waiting ? (
          <Skeleton />
        ) : (
          <Loaded resource={restaurants}>{(list) => (list.length === 0 ? <Empty /> : <Directory items={list} />)}</Loaded>
        )}
      </div>
    </>
  );
}

function Skeleton() {
  const { t } = useI18n();
  return (
    <div aria-busy="true" className="grid gap-4 md:grid-cols-2">
      <span className="sr-only">{t("common.loading")}</span>
      {[0, 1].map((n) => (
        <div
          key={n}
          aria-hidden="true"
          className="h-44 rounded-2xl border border-line bg-white shadow-card motion-safe:animate-pulse"
        />
      ))}
    </div>
  );
}

function Empty() {
  const { t, href } = useI18n();
  return (
    <section className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-brand/40 bg-linear-to-b from-peach/50 to-white px-6 py-12 text-center">
      <span aria-hidden="true" className="grid size-16 place-items-center rounded-2xl bg-white text-brand shadow-card">
        <PlateIcon className="size-9" />
      </span>
      <div className="space-y-1">
        <p className="font-editorial text-xl">{t("owner.empty")}</p>
        <p className="mx-auto max-w-md text-ink-warm">{t("owner.emptyHelp")}</p>
      </div>
      <Link href={href("/owner/restaurants/new")} className={`${primaryLinkClass} max-md:min-h-11 max-sm:w-full`}>
        {t("owner.addFirst")}
      </Link>
    </section>
  );
}

function Directory({ items }: { items: OwnerRestaurantSummary[] }) {
  const { t } = useI18n();
  const counts = ORDER.map((status) => [status, items.filter((r) => r.status === status).length] as const).filter(
    ([, n]) => n > 0,
  );
  return (
    <>
      <div role="group" aria-label={t("owner.summaryLabel")} className="flex flex-wrap gap-2">
        {counts.map(([status, n]) => (
          <span
            key={status}
            className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1.5 text-sm shadow-card"
          >
            <span aria-hidden="true" className={`size-2 rounded-full ${STATUS_STYLE[status].dot}`} />
            <span className="text-ink-warm">{t(`owner.status.${status}`)}</span>
            <span className="font-semibold tabular-nums">{n}</span>
          </span>
        ))}
      </div>
      {items.length === 1 ? (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
          <ul className="grid gap-4">
            {items.map((r, index) => (
              <Card key={r.id} restaurant={r} index={index} />
            ))}
          </ul>
          <aside className="space-y-4 rounded-2xl border border-line bg-[linear-gradient(160deg,#ffffff_55%,#fff4ec)] p-5 shadow-soft sm:p-6">
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="grid size-10 shrink-0 place-items-center rounded-xl bg-peach text-brand-deep"
              >
                <PlateIcon className="size-5" />
              </span>
              <h2 className="font-editorial text-lg text-ink">{t("owner.guideTitle")}</h2>
            </div>
            <div className="space-y-3 text-sm text-ink-warm">
              {[t("owner.guideStep1"), t("owner.guideStep2"), t("owner.guideStep3")].map((step, i) => (
                <div key={step} className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-peach text-xs font-bold text-brand-deep"
                  >
                    {i + 1}
                  </span>
                  <p>{step}</p>
                </div>
              ))}
            </div>
          </aside>
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {items.map((r, index) => (
            <Card key={r.id} restaurant={r} index={index} />
          ))}
        </ul>
      )}
    </>
  );
}

function Card({ restaurant: r, index }: { restaurant: OwnerRestaurantSummary; index: number }) {
  const { t, locale, href } = useI18n();
  const style = STATUS_STYLE[r.status];
  const problem = (r.status === "REJECTED" || r.status === "SUSPENDED") && r.statusReason;
  return (
    <li
      style={{ animationDelay: `${Math.min(index, 5) * 60}ms` }}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-card transition duration-300 ease-(--ease-soft) motion-safe:animate-[rise_0.4s_var(--ease-soft)_both] hover:border-brand/40 hover:shadow-lift motion-safe:hover:-translate-y-0.5 has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-orange-700 has-[a:focus-visible]:ring-offset-2"
    >
      <div aria-hidden="true" className={`h-1 ${style.dot}`} />
      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="grid size-12 shrink-0 place-items-center rounded-xl bg-peach font-editorial text-lg text-brand-deep"
          >
            {initials(r.name)}
          </span>
          <div className="min-w-0 flex-1 space-y-1.5">
            <Link
              href={href(`/owner/restaurants/${r.id}`)}
              className="block font-editorial text-xl leading-snug break-words after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
            >
              {r.name}
            </Link>
            <RestaurantStatusBadge status={r.status} />
          </div>
        </div>
        <p className="text-sm text-ink-warm">{t(`owner.overview.statusText.${r.status}`)}</p>
        {problem && (
          <div className="rounded-xl border border-red-200 border-l-4 border-l-red-700 bg-red-50 px-3 py-2 text-sm text-red-900">
            <p className="font-semibold">{t("owner.overview.reason")}</p>
            <p className="break-words">{r.statusReason}</p>
          </div>
        )}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line pt-3 text-sm">
          <span className="text-ink-warm">
            {t("owner.updated", { date: formatDateShort(localDateIn(r.updatedAt, ZONE), locale) })}
          </span>
          <span className="flex flex-wrap items-center gap-x-4">
            {r.status === "APPROVED" && (
              <Link
                href={href(`/restaurants/${r.slug}`)}
                className="relative z-10 inline-flex items-center font-medium text-brand-deep underline decoration-brand-deep/40 underline-offset-4 hover:decoration-brand-deep max-md:min-h-11"
              >
                {t("owner.overview.viewPublic")}
              </Link>
            )}
            <span aria-hidden="true" className="inline-flex items-center gap-1 font-semibold text-brand-deep">
              {t("owner.manage")}
              <ArrowIcon className="size-4 transition-transform duration-300 group-hover:translate-x-1" />
            </span>
          </span>
        </div>
      </div>
    </li>
  );
}
