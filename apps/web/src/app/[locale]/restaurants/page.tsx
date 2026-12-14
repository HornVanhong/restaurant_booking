import Link from "next/link";

import { Pagination } from "@/components/discovery/Pagination";
import { RestaurantCard } from "@/components/discovery/RestaurantCard";
import { ResultsHeading } from "@/components/discovery/ResultsHeading";
import { SearchForm } from "@/components/discovery/SearchForm";
import { textLinkClass } from "@/components/ui/styles";
import { toApiSearch } from "@/lib/api/search";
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
  const pageHref = (page: number) => {
    const next = new URLSearchParams(query);
    if (page > 0) next.set("page", String(page));
    else next.delete("page");
    return href(`/restaurants?${next}`);
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="font-serif text-3xl tracking-tight">{t("search.title")}</h1>
      <div className="mt-6">
        <SearchForm action={href("/restaurants")} locale={locale} t={t} values={query} cuisines={cuisines} />
      </div>
      {ignored.length > 0 && (
        <p role="status" className="mt-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {t("search.ignored", {
            filters: ignored.map((name) => (FILTER_LABEL[name] ? t(FILTER_LABEL[name]) : name.slice(0, 30))).join(", "),
          })}
        </p>
      )}
      <ResultsHeading signature={query.toString()}>{t("search.count", { count: results.totalElements })}</ResultsHeading>
      {results.items.length === 0 ? (
        <p className="mt-3">
          {t("search.empty")}{" "}
          <Link href={href("/restaurants")} className={textLinkClass}>
            {t("search.clear")}
          </Link>
        </p>
      ) : (
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {results.items.map((r) => (
            <li key={r.id}>
              <RestaurantCard restaurant={r} href={href(`/restaurants/${r.slug}`)} locale={locale} t={t} />
            </li>
          ))}
        </ul>
      )}
      <Pagination page={results.page} totalPages={results.totalPages} hrefFor={pageHref} t={t} />
    </div>
  );
}
