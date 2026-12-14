import Link from "next/link";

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
    <article className="relative h-full overflow-hidden rounded-2xl border border-stone-200 bg-white">
      {r.coverImage ? (
        // Served by the API at its stored size; next/image would only add a second proxy hop.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={r.coverImage.url} alt={r.coverImage.altText ?? ""} loading="lazy" className="aspect-[4/3] w-full object-cover" />
      ) : (
        <div className="flex aspect-[4/3] w-full items-center justify-center bg-stone-100 text-sm text-stone-600">
          {t("search.noImage")}
        </div>
      )}
      <div className="p-4">
        <h3 className="font-serif text-lg">
          {/* The pseudo-element makes the whole card clickable while the link's name stays the restaurant. */}
          <Link href={href} className="after:absolute after:inset-0">
            {r.name}
          </Link>
        </h3>
        <p className="mt-1 text-sm text-stone-600">{r.cuisines.map((c) => cuisineName(c, locale)).join(", ")}</p>
        <p className="mt-1 text-sm text-stone-600">
          {[r.locality, r.province && t(provinceKey(r.province.code))].filter(Boolean).join(", ")}
          {r.priceLevel ? (
            <>
              {" · "}
              <PriceLevel level={r.priceLevel} t={t} />
            </>
          ) : null}
        </p>
      </div>
    </article>
  );
}
