import Link from "next/link";

import { PlateIcon } from "@/components/icons";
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

export function RestaurantCard({ restaurant: r, href, locale, t }: Props) {
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-card transition hover:border-orange-300 hover:shadow-lift">
      <div className="aspect-[16/10] w-full overflow-hidden bg-stone-100">
        {r.coverImage ? (
          // Served by the API at its stored size; next/image would only add a second proxy hop.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={r.coverImage.url}
            alt={r.coverImage.altText ?? ""}
            loading="lazy"
            className="size-full object-cover transition duration-300 motion-safe:group-hover:scale-105"
          />
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-2 bg-linear-to-br from-amber-50 to-orange-100 text-sm text-stone-700">
            <PlateIcon className="size-12 text-orange-800/70" />
            {t("search.noImage")}
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-serif text-xl tracking-tight break-words">
          {/* The pseudo-element makes the whole card clickable while the link's name stays the restaurant. */}
          <Link href={href} className="group-hover:text-orange-900 after:absolute after:inset-0">
            {r.name}
          </Link>
        </h3>
        <p className="mt-1 text-sm text-stone-600">
          {[r.locality, r.province && t(provinceKey(r.province.code))].filter(Boolean).join(", ")}
        </p>
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-3 text-sm">
          <p className="rounded-full bg-orange-50 px-2.5 py-0.5 text-orange-900">
            {r.cuisines.map((c) => cuisineName(c, locale)).join(", ")}
          </p>
          {r.priceLevel ? (
            <p className="rounded-full border border-stone-200 px-2.5 py-0.5 font-medium text-stone-700">
              <PriceLevel level={r.priceLevel} t={t} />
            </p>
          ) : null}
        </div>
      </div>
    </article>
  );
}
