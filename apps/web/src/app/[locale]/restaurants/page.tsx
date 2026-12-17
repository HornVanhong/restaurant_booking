import Link from "next/link";

import { Pagination } from "@/components/discovery/Pagination";
import { RestaurantCard } from "@/components/discovery/RestaurantCard";
import { ResultsHeading } from "@/components/discovery/ResultsHeading";
import { SearchForm } from "@/components/discovery/SearchForm";
import { HoverGrid } from "@/components/motion/HoverGrid";
import { emptyClass, textLinkClass, warningClass } from "@/components/ui/styles";
import { toApiSearch } from "@/lib/api/search";
import { openStatus } from "@/lib/api/openStatus";
import { publicGet } from "@/lib/api/server";
import type { Cuisine, Page, RestaurantSummary } from "@/lib/api/types";
import { pageMetadata } from "@/lib/i18n/metadata";
import { getI18n } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/translate";

export const instant = false;

export function generateMetadata() {
  return pageMetadata("search.title", "/restaurants");
}

const FILTER_LABEL: Record<string, MessageKey> = {
  q: "search.name",
  cuisine: "search.cuisine",
  province: "search.province",
  priceLevel: "search.priceLevel",
  partySize: "search.partySize",
  sort: "search.sort",
};

export default async function RestaurantsPage({ searchParams }: PageProps<"/[locale]/restaurants">) {
  const { locale, t, href } = await getI18n();
  const { query, ignored } = toApiSearch(await searchParams);
  const [results, cuisines] = await Promise.all([
    publicGet<Page<RestaurantSummary>>(`/restaurants?${query}`),
    publicGet<Cuisine[]>("/cuisines"),
  ]);
  const open = await openStatus(results.items.map((r) => r.slug));
  const pageHref = (page: number) => {
    const next = new URLSearchParams(query);
    if (page > 0) next.set("page", String(page));
    else next.delete("page");
    return href(`/restaurants?${next}`);
  };

  return (
    <>
      <div className="border-b border-stone-800/40 bg-[radial-gradient(50rem_24rem_at_100%_0%,rgb(198_93_53/0.34),transparent_70%),linear-gradient(135deg,#24211e_0%,#342822_100%)]">
        <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6">
          <h1 className="font-editorial text-3xl text-white sm:text-4xl">{t("search.title")}</h1>
          <div className="mt-6">
            <SearchForm action={href("/restaurants")} locale={locale} t={t} values={query} cuisines={cuisines} />
          </div>
        </div>
      </div>
      <div className="mx-auto w-full max-w-7xl px-4 pb-10 sm:px-6">
        {ignored.length > 0 && (
          <p role="status" className={`mt-4 ${warningClass}`}>
            {t("search.ignored", {
              filters: ignored
                .map((name) => (FILTER_LABEL[name] ? t(FILTER_LABEL[name]) : name.slice(0, 30)))
                .join(", "),
            })}
          </p>
        )}
        <ResultsHeading signature={query.toString()}>
          {t("search.count", { count: results.totalElements })}
        </ResultsHeading>
        {results.items.length === 0 ? (
          <p className={`${emptyClass} mt-4`}>
            {t("search.empty")}{" "}
            <Link href={href("/restaurants")} className={textLinkClass}>
              {t("search.clear")}
            </Link>
          </p>
        ) : (
          <HoverGrid
            className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
            items={results.items.map((r, index) => ({
              key: r.id,
              className: "motion-pop",
              style: { "--i": Math.min(index, 8) } as React.CSSProperties,
              node: (
                <RestaurantCard
                  restaurant={r}
                  href={href(`/restaurants/${r.slug}`)}
                  locale={locale}
                  t={t}
                  open={open[r.slug]}
                />
              ),
            }))}
          />
        )}
        <Pagination page={results.page} totalPages={results.totalPages} hrefFor={pageHref} t={t} />
      </div>
    </>
  );
}
