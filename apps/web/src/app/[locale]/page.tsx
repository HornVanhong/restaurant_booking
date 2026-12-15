import Link from "next/link";

import { cuisineName } from "@/components/discovery/options";
import { RestaurantCard } from "@/components/discovery/RestaurantCard";
import { SearchForm } from "@/components/discovery/SearchForm";
import { PlateIcon } from "@/components/icons";
import { emptyClass, secondaryLinkClass, textLinkClass } from "@/components/ui/styles";
import { publicGet } from "@/lib/api/server";
import type { Cuisine, Page, RestaurantSummary } from "@/lib/api/types";
import { pageMetadata } from "@/lib/i18n/metadata";
import { getI18n } from "@/lib/i18n/server";

// Rendered fully on the server for every request, so it is current and works without JavaScript (SPEC-004 §9.1 #5).
export const instant = false;

const CUISINES_SHOWN = 12;

export async function generateMetadata() {
  const { t } = await getI18n();
  return { ...(await pageMetadata("app.fullName", "")), title: { absolute: t("app.fullName") } };
}

export default async function HomePage() {
  const { locale, t, href } = await getI18n();
  const [newest, cuisines] = await Promise.all([
    publicGet<Page<RestaurantSummary>>("/restaurants?sort=newest&size=6"),
    publicGet<Cuisine[]>("/cuisines"),
  ]);
  const collator = new Intl.Collator(locale);
  const sorted = [...cuisines].sort((a, b) => collator.compare(cuisineName(a, locale), cuisineName(b, locale)));
  const chips = (list: Cuisine[]) => (
    <ul className="mt-4 flex flex-wrap gap-2">
      {list.map((c) => (
        <li key={c.id}>
          <Link
            href={href(`/restaurants?cuisine=${c.slug}`)}
            className="inline-block rounded-full border border-stone-300 bg-white px-4 py-2 text-sm font-medium transition-colors hover:border-orange-700 hover:bg-orange-50 hover:text-orange-900"
          >
            {cuisineName(c, locale)}
          </Link>
        </li>
      ))}
    </ul>
  );

  return (
    <>
      <div className="border-b border-orange-100 bg-linear-to-br from-amber-100 via-orange-50 to-paper">
        <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-16">
          <div className="flex items-center justify-between gap-8">
            <div className="max-w-2xl">
              <h1 className="font-serif text-4xl tracking-tight text-balance sm:text-6xl">{t("home.title")}</h1>
              <p className="mt-4 text-lg text-stone-700 sm:text-xl">{t("home.intro")}</p>
            </div>
            <PlateIcon className="hidden size-44 shrink-0 text-orange-800/25 lg:block" />
          </div>
          <div className="mt-8">
            <SearchForm action={href("/restaurants")} locale={locale} t={t} values={new URLSearchParams()} />
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
        {cuisines.length > 0 && (
          <nav aria-labelledby="cuisines-heading">
            <h2 id="cuisines-heading" className="font-serif text-2xl tracking-tight">
              {t("home.cuisines")}
            </h2>
            {chips(sorted.slice(0, CUISINES_SHOWN))}
            {sorted.length > CUISINES_SHOWN && (
              <details className="group mt-3">
                <summary className="inline-block rounded-full px-4 py-2 text-sm font-medium text-orange-800 hover:bg-orange-50">
                  {t("home.moreCuisines", { count: sorted.length - CUISINES_SHOWN })}{" "}
                  <span aria-hidden="true" className="inline-block transition group-open:rotate-180">
                    ▾
                  </span>
                </summary>
                <div className="max-h-72 overflow-y-auto p-1">
                  {chips(sorted.slice(CUISINES_SHOWN))}
                </div>
              </details>
            )}
          </nav>
        )}

        <section aria-labelledby="newest-heading" className="mt-12">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="newest-heading" className="font-serif text-2xl tracking-tight">
              {t("home.newest")}
            </h2>
            <Link href={href("/restaurants")} className={textLinkClass}>
              {t("home.seeAll")}
            </Link>
          </div>
          {newest.items.length === 0 ? (
            <p className={`${emptyClass} mt-4`}>{t("home.none")}</p>
          ) : (
            <ul className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {newest.items.map((r) => (
                <li key={r.id}>
                  <RestaurantCard restaurant={r} href={href(`/restaurants/${r.slug}`)} locale={locale} t={t} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <p className="mt-12 flex flex-col items-center gap-3 rounded-3xl border border-orange-200 bg-linear-to-br from-orange-50 to-amber-100 px-6 py-8">
          <PlateIcon className="size-10 text-orange-800/70" />
          <Link href={href("/register?type=owner")} className={`${secondaryLinkClass} min-h-11`}>
            {t("home.listYourRestaurant")}
          </Link>
        </p>
      </div>
    </>
  );
}
