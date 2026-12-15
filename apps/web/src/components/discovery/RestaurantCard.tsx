import Link from "next/link";

import { MapPinIcon, PlateIcon } from "@/components/icons";
import type { RestaurantSummary } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import type { Translate } from "@/lib/i18n/translate";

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
}

/** Shows only what the API returns: no ratings, opening status or favourites, which the platform does not have. */
export function RestaurantCard({ restaurant: r, href, locale, t }: Props) {
  const place = [r.locality, r.province && t(provinceKey(r.province.code))].filter(Boolean).join(", ");
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-card transition duration-200 hover:-translate-y-0.5 hover:shadow-lift motion-reduce:hover:translate-y-0">
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-stone-100">
        {r.coverImage ? (
          // Served by the API at its stored size; next/image would only add a second proxy hop.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={r.coverImage.url}
            alt={r.coverImage.altText ?? ""}
            loading="lazy"
            className="size-full object-cover transition duration-500 motion-safe:group-hover:scale-105"
          />
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-2 bg-stone-100 text-sm text-stone-600">
            <PlateIcon className="size-12 text-stone-400" />
            {t("search.noImage")}
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-lg font-bold tracking-tight break-words text-stone-900">
          {/* The pseudo-element makes the whole card clickable while the link's name stays the restaurant. */}
          <Link href={href} className="after:absolute after:inset-0 group-hover:text-orange-700">
            {r.name}
          </Link>
        </h3>
        <div className="mt-1.5 flex items-start justify-between gap-3 text-sm">
          <p className="flex min-w-0 items-start gap-1.5 text-stone-600">
            {place && (
              <>
                <MapPinIcon className="mt-0.5 size-4 shrink-0 text-orange-600" />
                {place}
              </>
            )}
          </p>
          {r.priceLevel ? (
            <p className="shrink-0 font-bold text-stone-900">
              <PriceLevel level={r.priceLevel} t={t} />
            </p>
          ) : null}
        </div>
        {r.cuisines.length > 0 && (
          <ul className="mt-auto flex flex-wrap gap-1.5 pt-4 text-sm">
            {r.cuisines.map((c) => (
              <li key={c.id} className="rounded-full bg-orange-50 px-2.5 py-0.5 font-medium text-orange-800">
                {cuisineName(c, locale)}
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}
