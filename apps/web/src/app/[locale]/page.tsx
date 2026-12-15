import Link from "next/link";

import { cuisineName } from "@/components/discovery/options";
import { RestaurantCard } from "@/components/discovery/RestaurantCard";
import { SearchForm } from "@/components/discovery/SearchForm";
import { Carousel } from "@/components/discovery/Carousel";
import { byFeatured, cuisinePhoto } from "@/components/discovery/cuisinePhoto";
import { ArrowIcon, BoltIcon, ChevronDownIcon, ListIcon, WalletIcon } from "@/components/icons";
import { emptyClass } from "@/components/ui/styles";
import { openStatus } from "@/lib/api/openStatus";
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

/** A section title with the orange bar in front. */
function SectionTitle({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="flex items-center gap-3 text-xl font-bold tracking-tight text-stone-900 sm:text-2xl">
      <span aria-hidden="true" className="reveal-bar h-6 w-1.5 rounded-full bg-orange-500" />
      {children}
    </h2>
  );
}

function MoreLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <Link
      href={to}
      className="group/more inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-orange-700 transition-colors duration-200 hover:bg-orange-50"
    >
      {children}
      <ArrowIcon className="size-4 transition-transform duration-200 ease-(--ease-soft) group-hover/more:translate-x-1" />
    </Link>
  );
}

export default async function HomePage() {
  const { locale, t, href } = await getI18n();
  const [newest, cuisines] = await Promise.all([
    publicGet<Page<RestaurantSummary>>("/restaurants?sort=newest&size=8"),
    publicGet<Cuisine[]>("/cuisines"),
  ]);
  const open = await openStatus(newest.items.map((r) => r.slug));
  const collator = new Intl.Collator(locale);
  const sorted = [...cuisines]
    .sort((a, b) => collator.compare(cuisineName(a, locale), cuisineName(b, locale)))
    .sort(byFeatured);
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
  // The place name is drawn in orange with a stroke under it; the heading's text stays one string for every language.
  const title = t("home.title");
  const place = t("home.titlePlace");
  const at = title.lastIndexOf(place);
  const benefits = [
    { key: "easy", Icon: BoltIcon },
    { key: "nopay", Icon: WalletIcon },
    { key: "manage", Icon: ListIcon },
  ] as const;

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
            className="motion-photo absolute inset-0 -z-10 size-full object-cover object-[70%_50%]"
          />
        </picture>
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-linear-to-r from-stone-950/85 via-stone-950/55 to-stone-950/10 max-lg:bg-stone-950/60"
        />
        {/* Decoration on wide screens only: soft lights and a few sparkles drift into place once, then stay still. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 hidden lg:block">
          <span className="motion-drift absolute top-[18%] right-[14%] size-40 rounded-full bg-orange-500/25 blur-3xl" />
          <span
            className="motion-drift absolute right-[30%] bottom-[22%] size-28 rounded-full bg-amber-300/20 blur-2xl"
            style={{ "--i": 1, "--dx": "-2rem" } as React.CSSProperties}
          />
          {[
            { at: "top-[22%] right-[24%] size-5", i: 1 },
            { at: "top-[40%] right-[9%] size-3", i: 2 },
            { at: "bottom-[30%] right-[40%] size-4", i: 3 },
          ].map(({ at, i }) => (
            <svg
              key={at}
              viewBox="0 0 24 24"
              className={`motion-drift absolute text-amber-200/80 ${at}`}
              style={{ "--i": i } as React.CSSProperties}
            >
              <path
                d="M12 0c.7 6.6 4.8 10.7 12 12-7.2 1.3-11.3 5.4-12 12-.7-6.6-4.8-10.7-12-12 7.2-1.3 11.3-5.4 12-12Z"
                fill="currentColor"
              />
            </svg>
          ))}
        </div>
        <div className="mx-auto w-full max-w-7xl px-4 pt-14 pb-24 sm:px-6 sm:pt-20 sm:pb-32 lg:pt-24">
          <div className="max-w-2xl">
            <h1 className="motion-enter text-4xl font-extrabold tracking-tight text-balance text-white sm:text-5xl lg:text-6xl">
              {at < 0 ? (
                title
              ) : (
                <>
                  {title.slice(0, at)}
                  <span className="relative inline-block text-orange-400">
                    {place}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 200 16"
                      preserveAspectRatio="none"
                      className="absolute -bottom-3 left-0 h-3 w-full text-orange-500"
                    >
                      <path
                        d="M3 12C60 3 140 1 197 6"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="4"
                        strokeLinecap="round"
                      />
                    </svg>
                  </span>
                  {title.slice(at + place.length)}
                </>
              )}
            </h1>
            <p
              className="motion-enter mt-6 max-w-xl text-lg font-medium text-stone-100 sm:text-xl"
              style={{ "--i": 1 } as React.CSSProperties}
            >
              {t("home.intro")}
            </p>
          </div>
          <div className="motion-enter mt-10 max-w-4xl" style={{ "--i": 2 } as React.CSSProperties}>
            <SearchForm action={href("/restaurants")} locale={locale} t={t} values={new URLSearchParams()} />
          </div>
        </div>
        {/* The page background rises over the photo's lower edge in a wave, with a translucent orange crest behind it. */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 140"
          preserveAspectRatio="none"
          className="absolute inset-x-0 -bottom-px h-14 w-full text-paper sm:h-20 lg:h-28"
        >
          <path
            d="M0 70C180 118 360 128 560 96C760 64 900 16 1100 22C1260 27 1370 60 1440 84V140H0Z"
            className="fill-orange-500"
            opacity="0.55"
          />
          <path
            d="M0 100C200 132 400 132 620 104C840 76 980 48 1160 54C1300 59 1390 82 1440 98V140H0Z"
            fill="currentColor"
          />
        </svg>
      </div>

      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6">
        {cuisines.length > 0 && (
          <div className="pt-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <SectionTitle id="cuisines-heading">{t("home.cuisines")}</SectionTitle>
              <MoreLink to={href("/restaurants")}>{t("home.viewAll")}</MoreLink>
            </div>
            <nav aria-labelledby="cuisines-heading" className="mt-5">
              <Carousel previous={t("home.scrollBack")} next={t("home.scrollOn")}>
                {sorted.slice(0, CUISINES_SHOWN).map((c) => {
                  const photo = cuisinePhoto(c.slug);
                  const name = cuisineName(c, locale);
                  return (
                    <li key={c.id} className="w-32 shrink-0 snap-start py-1.5 sm:w-[8.5rem] xl:w-[7.25rem]">
                      <Link
                        href={href(`/restaurants?cuisine=${c.slug}`)}
                        className="group flex h-full flex-col items-center gap-2 rounded-[1.75rem] bg-stone-100 px-3 pt-3 pb-3.5 text-center transition duration-300 ease-(--ease-spring) hover:-translate-y-1 hover:bg-orange-50 hover:shadow-lift active:scale-[0.97]"
                      >
                        <span className="block size-24 overflow-hidden rounded-full bg-white shadow-md ring-4 ring-white transition-shadow duration-300 group-hover:ring-orange-200 xl:size-[5.5rem]">
                          {photo ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={photo}
                              alt=""
                              loading="lazy"
                              className="size-full object-cover transition duration-500 motion-safe:group-hover:scale-110"
                            />
                          ) : (
                            <span
                              aria-hidden="true"
                              className="flex size-full items-center justify-center text-3xl font-extrabold text-orange-700"
                            >
                              {[...name][0]}
                            </span>
                          )}
                        </span>
                        <span className="text-sm font-bold break-words text-stone-900 group-hover:text-orange-700">
                          {name}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </Carousel>
              {sorted.length > CUISINES_SHOWN && (
                <details className="group mt-2">
                  <summary className="inline-flex items-center gap-1 rounded-full px-4 py-2 text-sm font-semibold text-orange-700 hover:bg-orange-50">
                    {t("home.moreCuisines", { count: sorted.length - CUISINES_SHOWN })}
                    <ChevronDownIcon className="size-4 transition group-open:rotate-180" />
                  </summary>
                  <div className="max-h-72 overflow-y-auto p-1">{chips(sorted.slice(CUISINES_SHOWN))}</div>
                </details>
              )}
            </nav>
          </div>
        )}

        <section aria-labelledby="newest-heading" className="pt-12">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SectionTitle id="newest-heading">{t("home.newest")}</SectionTitle>
            <MoreLink to={href("/restaurants")}>{t("home.seeAll")}</MoreLink>
          </div>
          {newest.items.length === 0 ? (
            <p className={`${emptyClass} mt-5`}>{t("home.none")}</p>
          ) : (
            <ul className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {newest.items.map((r, index) => (
                <li key={r.id} className="reveal" style={{ "--i": index % 4 } as React.CSSProperties}>
                  <RestaurantCard
                    restaurant={r}
                    href={href(`/restaurants/${r.slug}`)}
                    locale={locale}
                    t={t}
                    open={open[r.slug]}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="mt-14 grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <section
            aria-labelledby="owner-heading"
            className="group/offer reveal relative isolate overflow-hidden rounded-3xl bg-orange-50 ring-1 ring-orange-100"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/offer.jpg"
              alt=""
              loading="lazy"
              className="absolute inset-y-0 right-0 -z-10 hidden h-full w-3/5 object-cover transition-transform duration-[1200ms] ease-(--ease-soft) group-hover/offer:scale-105 sm:block"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 -z-10 hidden bg-linear-to-r from-orange-50 from-35% via-orange-50/60 via-50% to-transparent to-70% sm:block"
            />
            <div className="max-w-md px-6 py-10 sm:px-10">
              <p className="text-sm font-bold tracking-wide text-orange-700 uppercase">{t("footer.business")}</p>
              <h2 id="owner-heading" className="mt-2 text-3xl font-extrabold tracking-tight text-stone-900">
                {t("home.ownerTitle")}
              </h2>
              <p className="mt-3 text-stone-700">{t("home.ownerBody")}</p>
              <Link
                href={href("/register?type=owner")}
                className="group/cta motion-shine mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-orange-700 px-6 text-sm font-semibold text-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:bg-orange-800 hover:shadow-lg hover:shadow-orange-700/25 active:translate-y-0"
              >
                {t("home.listYourRestaurant")}
                <ArrowIcon className="size-4 transition-transform duration-200 group-hover/cta:translate-x-1" />
              </Link>
            </div>
          </section>

          <section
            aria-labelledby="why-heading"
            className="reveal rounded-3xl bg-white p-6 shadow-card ring-1 ring-stone-200"
            style={{ "--i": 1 } as React.CSSProperties}
          >
            <h2 id="why-heading" className="sr-only">
              {t("home.whyTitle")}
            </h2>
            <ul className="grid h-full gap-5 sm:grid-cols-3 lg:grid-cols-1">
              {benefits.map(({ key, Icon }) => (
                <li key={key} className="group/why flex gap-4">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-orange-50 text-orange-600 transition duration-300 ease-(--ease-spring) group-hover/why:-rotate-6 group-hover/why:bg-orange-100">
                    <Icon className="size-6" />
                  </span>
                  <span>
                    <span className="block font-bold text-stone-900">{t(`home.why.${key}.title`)}</span>
                    <span className="mt-0.5 block text-sm text-stone-600">{t(`home.why.${key}.body`)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </>
  );
}
