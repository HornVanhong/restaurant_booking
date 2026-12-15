import Link from "next/link";

import { ArrowIcon, MapPinIcon, PlateIcon } from "@/components/icons";
import type { RestaurantSummary } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import type { Translate } from "@/lib/i18n/translate";

import { cuisinePhoto, cuisineTone } from "./cuisinePhoto";
import { cuisineName, provinceKey } from "./options";

export function PriceLevel({ level, t }: { level: number; t: Translate }) {
  return (
    <span>
      <span aria-hidden="true">{"$".repeat(level)}</span>
      <span className="sr-only">{t("search.priceLevelValue", { level })}</span>
    </span>
  );
}

interface Props {
  restaurant: RestaurantSummary;
  href: string;
  locale: Locale;
  t: Translate;
  /** Open right now, from the restaurant's own hours; leave out when unknown. */
  open?: boolean;
}

/**
 * Shows only data the platform has. There are no ratings, favourites or logos: the round badge is the photo of the
 * restaurant's first cuisine, as decoration.
 */
export function RestaurantCard({ restaurant: r, href, locale, t, open }: Props) {
  const province = r.province && t(provinceKey(r.province.code));
  const badge = r.cuisines.map((c) => cuisinePhoto(c.slug)).find(Boolean);
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-card transition duration-300 ease-(--ease-soft) hover:-translate-y-1.5 hover:border-orange-200 hover:shadow-lift has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-orange-700 has-[a:focus-visible]:ring-offset-2">
      <div className="relative aspect-[2/1] w-full overflow-hidden bg-stone-100">
        {r.coverImage ? (
          // Served by the API at its stored size; next/image would only add a second proxy hop.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={r.coverImage.url}
            alt={r.coverImage.altText ?? ""}
            loading="lazy"
            className="size-full object-cover transition-transform duration-700 ease-(--ease-soft) group-hover:scale-110"
          />
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-2 bg-stone-100 text-sm text-stone-600">
            <PlateIcon className="size-10 text-stone-400" />
            {t("search.noImage")}
          </div>
        )}
        {/* Decoration: a warm shade and an arrow come in on hover; the whole card is already the link. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-linear-to-t from-stone-950/45 via-transparent to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100"
        />
        <span
          aria-hidden="true"
          className="absolute right-3 bottom-3 flex size-10 translate-y-3 scale-75 items-center justify-center rounded-full bg-white text-orange-700 opacity-0 shadow-lg transition duration-300 ease-(--ease-spring) group-hover:translate-y-0 group-hover:scale-100 group-hover:opacity-100"
        >
          <ArrowIcon className="size-5" />
        </span>
        {open !== undefined && (
          <p
            className={`glass-dark absolute top-3 left-3 rounded-full px-3 py-1 text-xs font-bold text-white shadow-md ${
              open ? "glass-open" : "glass-closed"
            }`}
          >
            {t(open ? "search.openNow" : "search.closedNow")}
          </p>
        )}
      </div>
      <div className="relative flex flex-1 flex-col px-5 pt-3 pb-5">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="-mt-9 flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-orange-50 shadow-md ring-4 ring-white transition duration-300 ease-(--ease-spring) group-hover:-translate-y-1 group-hover:-rotate-6 group-hover:ring-orange-100"
          >
            {badge ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={badge} alt="" loading="lazy" className="size-full object-cover" />
            ) : (
              <PlateIcon className="size-8 text-orange-700" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-lg leading-snug font-bold tracking-tight break-words text-stone-900">
              {/* The pseudo-element makes the whole card clickable while the link's name stays the restaurant. */}
              <Link
                href={href}
                className="transition-colors duration-200 after:absolute after:inset-0 group-hover:text-orange-700"
              >
                {r.name}
              </Link>
            </h3>
            {(r.locality || province) && (
              <p className="mt-1 flex items-start gap-1.5 text-sm">
                <MapPinIcon className="mt-0.5 size-4 shrink-0 text-orange-600" />
                <span className="min-w-0">
                  <span className="font-semibold text-stone-800">{r.locality ?? province}</span>
                  {r.locality && province && province !== r.locality && (
                    <span className="text-stone-500">, {province}</span>
                  )}
                </span>
              </p>
            )}
          </div>
        </div>
        <div className="mt-auto flex items-end justify-between gap-3 pt-4">
          {r.cuisines.length > 0 ? (
            <ul className="flex flex-wrap gap-1.5 text-sm">
              {r.cuisines.map((c) => (
                <li key={c.id} className={`rounded-full px-3 py-0.5 font-semibold ${cuisineTone(c.slug)}`}>
                  {cuisineName(c, locale)}
                </li>
              ))}
            </ul>
          ) : (
            <span />
          )}
          {r.priceLevel ? (
            <p className="shrink-0 text-base font-extrabold text-stone-900">
              <PriceLevel level={r.priceLevel} t={t} />
            </p>
          ) : null}
        </div>
      </div>
    </article>
  );
}
