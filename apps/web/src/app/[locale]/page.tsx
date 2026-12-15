import Link from "next/link";

import { cuisineName } from "@/components/discovery/options";
import { RestaurantCard } from "@/components/discovery/RestaurantCard";
import { SearchForm } from "@/components/discovery/SearchForm";
import { Carousel } from "@/components/discovery/Carousel";
import { cuisinePhoto } from "@/components/discovery/cuisinePhoto";
import { ArrowIcon, CalendarIcon, ChevronDownIcon, ListIcon, MapPinIcon, WalletIcon } from "@/components/icons";
import { emptyClass, primaryLinkClass } from "@/components/ui/styles";
import { publicGet } from "@/lib/api/server";
import type { Cuisine, Page, RestaurantSummary } from "@/lib/api/types";
import { pageMetadata } from "@/lib/i18n/metadata";
import { getI18n } from "@/lib/i18n/server";

// Rendered fully on the server for every request, so it is current and works without JavaScript (SPEC-004 §9.1 #5).
export const instant = false;

const CUISINES_SHOWN = 12;

export async function generateMetadata() {
  const { t } = await getI18n();
  return {
    ...(await pageMetadata("app.fullName", "")),
    title: { absolute: t("app.fullName") },
  };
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
    <ul className="mt-3 flex flex-wrap gap-2">
      {list.map((c) => (
        <li key={c.id}>
          <Link
            href={href(`/restaurants?cuisine=${c.slug}`)}
            className="inline-block rounded-full border border-stone-200 bg-white px-4 py-2 text-sm font-medium transition-colors hover:border-orange-700 hover:text-orange-700"
          >
            {cuisineName(c, locale)}
          </Link>
        </li>
      ))}
    </ul>
  );
  const benefits = [
    { key: "easy", Icon: CalendarIcon },
    { key: "local", Icon: MapPinIcon },
    { key: "nopay", Icon: WalletIcon },
    { key: "manage", Icon: ListIcon },
  ] as const;
  const sectionTitle = "text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl";

  return (
    <>
      <div className="relative isolate overflow-hidden bg-stone-900">
        {/* Decoration: the alt text is empty and the dark layer keeps the white text above 4.5:1. */}
        <picture>
          <source media="(min-width: 48rem)" srcSet="/images/hero.jpg" />
          <img
            src="/images/hero-sm.jpg"
            alt=""
            fetchPriority="high"
            className="absolute inset-0 -z-10 size-full object-cover"
          />
        </picture>
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-linear-to-b from-stone-950/75 via-stone-950/60 to-stone-950/80"
        />
        <div className="mx-auto w-full max-w-7xl px-4 pt-16 pb-12 sm:px-6 sm:pt-24 sm:pb-16 lg:pt-32">
          <div className="max-w-3xl">
            <h1 className="text-4xl font-extrabold tracking-tight text-balance text-white sm:text-5xl lg:text-6xl">
              {t("home.title")}
            </h1>
            <p className="mt-5 max-w-2xl text-lg text-stone-100 sm:text-xl">{t("home.intro")}</p>
          </div>
          <div className="mt-10 max-w-5xl">
            <SearchForm action={href("/restaurants")} locale={locale} t={t} values={new URLSearchParams()} />
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6">
        {cuisines.length > 0 && (
          <nav aria-labelledby="cuisines-heading" className="pt-14">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 id="cuisines-heading" className={sectionTitle}>
                {t("home.cuisines")}
              </h2>
            </div>
            <div className="mt-6">
              <Carousel previous={t("home.scrollBack")} next={t("home.scrollOn")}>
                {sorted.slice(0, CUISINES_SHOWN).map((c) => {
                  const photo = cuisinePhoto(c.slug);
                  const name = cuisineName(c, locale);
                  return (
                    <li key={c.id} className="w-40 shrink-0 snap-start sm:w-48">
                      <Link href={href(`/restaurants?cuisine=${c.slug}`)} className="group block rounded-2xl">
                        <span className="block aspect-square overflow-hidden rounded-2xl bg-orange-50">
                          {photo ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={photo}
                              alt=""
                              loading="lazy"
                              className="size-full object-cover transition duration-500 motion-safe:group-hover:scale-105"
                            />
                          ) : (
                            <span
                              aria-hidden="true"
                              className="flex size-full items-center justify-center text-5xl font-extrabold text-orange-700/70"
                            >
                              {[...name][0]}
                            </span>
                          )}
                        </span>
                        <span className="mt-2.5 block font-semibold break-words text-stone-900 group-hover:text-orange-700">
                          {name}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </Carousel>
            </div>
            {sorted.length > CUISINES_SHOWN && (
              <details className="group mt-3">
                <summary className="inline-flex items-center gap-1 rounded-full px-4 py-2 text-sm font-semibold text-orange-700 hover:bg-orange-50">
                  {t("home.moreCuisines", { count: sorted.length - CUISINES_SHOWN })}
                  <ChevronDownIcon className="size-4 transition group-open:rotate-180" />
                </summary>
                <div className="max-h-72 overflow-y-auto p-1">{chips(sorted.slice(CUISINES_SHOWN))}</div>
              </details>
            )}
          </nav>
        )}

        <section aria-labelledby="newest-heading" className="pt-14">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="newest-heading" className={sectionTitle}>
              {t("home.newest")}
            </h2>
            <Link
              href={href("/restaurants")}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-orange-700 hover:bg-orange-50"
            >
              {t("home.seeAll")}
              <ArrowIcon className="size-4" />
            </Link>
          </div>
          {newest.items.length === 0 ? (
            <p className={`${emptyClass} mt-6`}>{t("home.none")}</p>
          ) : (
            <ul className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {newest.items.map((r) => (
                <li key={r.id}>
                  <RestaurantCard restaurant={r} href={href(`/restaurants/${r.slug}`)} locale={locale} t={t} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="why-heading" className="pt-16">
          <h2 id="why-heading" className={sectionTitle}>
            {t("home.whyTitle")}
          </h2>
          <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {benefits.map(({ key, Icon }) => (
              <li key={key} className="rounded-3xl border border-stone-200 bg-white p-6 shadow-card">
                <span className="flex size-12 items-center justify-center rounded-2xl bg-orange-50 text-orange-700">
                  <Icon className="size-6" />
                </span>
                <h3 className="mt-4 text-lg font-bold text-stone-900">{t(`home.why.${key}.title`)}</h3>
                <p className="mt-2 text-sm leading-relaxed text-stone-600">{t(`home.why.${key}.body`)}</p>
              </li>
            ))}
          </ul>
        </section>

        <section
          aria-labelledby="owner-heading"
          className="relative isolate mt-16 overflow-hidden rounded-3xl bg-stone-900"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/terrace.jpg"
            alt=""
            loading="lazy"
            className="absolute inset-0 -z-10 size-full object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-linear-to-r from-stone-950/90 via-stone-950/75 to-stone-950/40"
          />
          <div className="max-w-xl px-6 py-12 sm:px-10 sm:py-16">
            <h2 id="owner-heading" className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {t("home.ownerTitle")}
            </h2>
            <p className="mt-3 text-stone-100">{t("home.ownerBody")}</p>
            <Link href={href("/register?type=owner")} className={`${primaryLinkClass} mt-6 min-h-11`}>
              {t("home.listYourRestaurant")}
            </Link>
          </div>
        </section>
      </div>
    </>
  );
}
