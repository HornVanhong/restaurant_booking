import Link from "next/link";

import { cuisineName } from "@/components/discovery/options";
import { RestaurantCard } from "@/components/discovery/RestaurantCard";
import { SearchForm } from "@/components/discovery/SearchForm";
import { secondaryLinkClass, textLinkClass } from "@/components/ui/styles";
import { publicGet } from "@/lib/api/server";
import type { Cuisine, Page, RestaurantSummary } from "@/lib/api/types";
import { pageMetadata } from "@/lib/i18n/metadata";
import { getI18n } from "@/lib/i18n/server";

// Rendered fully on the server for every request, so it is current and works without JavaScript (SPEC-004 §9.1 #5).
export const instant = false;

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

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="font-serif text-4xl tracking-tight sm:text-5xl">{t("home.title")}</h1>
      <p className="mt-3 text-lg text-stone-600">{t("home.intro")}</p>
      <div className="mt-8">
        <SearchForm action={href("/restaurants")} locale={locale} t={t} values={new URLSearchParams()} />
      </div>

      {cuisines.length > 0 && (
        <nav aria-labelledby="cuisines-heading" className="mt-10">
          <h2 id="cuisines-heading" className="text-lg font-semibold">
            {t("home.cuisines")}
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {[...cuisines]
              .sort((a, b) => collator.compare(cuisineName(a, locale), cuisineName(b, locale)))
              .map((c) => (
                <li key={c.id}>
                  <Link href={href(`/restaurants?cuisine=${c.slug}`)} className={secondaryLinkClass}>
                    {cuisineName(c, locale)}
                  </Link>
                </li>
              ))}
          </ul>
        </nav>
      )}

      <section aria-labelledby="newest-heading" className="mt-10">
        <h2 id="newest-heading" className="text-lg font-semibold">
          {t("home.newest")}
        </h2>
        {newest.items.length === 0 ? (
          <p className="mt-3 text-stone-600">{t("home.none")}</p>
        ) : (
          <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {newest.items.map((r) => (
              <li key={r.id}>
                <RestaurantCard restaurant={r} href={href(`/restaurants/${r.slug}`)} locale={locale} t={t} />
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4">
          <Link href={href("/restaurants")} className={textLinkClass}>
            {t("home.seeAll")}
          </Link>
        </p>
      </section>

      <p className="mt-10">
        <Link href={href("/register?type=owner")} className={textLinkClass}>
          {t("home.listYourRestaurant")}
        </Link>
      </p>
    </div>
  );
}
