import Link from "next/link";

import { cuisineName, provinceKey } from "@/components/discovery/options";
import { RestaurantCard } from "@/components/discovery/RestaurantCard";
import { SearchForm } from "@/components/discovery/SearchForm";
import { Carousel } from "@/components/discovery/Carousel";
import { HeroSlideshow } from "@/components/discovery/HeroSlideshow";
import { byFeatured, cuisinePhoto } from "@/components/discovery/cuisinePhoto";
import { ArrowIcon, BoltIcon, ChevronDownIcon, ListIcon, WalletIcon } from "@/components/icons";
import { HeroTitle } from "@/components/motion/HeroTitle";
import { HoverGrid } from "@/components/motion/HoverGrid";
import { Spotlight } from "@/components/motion/Spotlight";
import { TiltCard } from "@/components/motion/TiltCard";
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

function HeroIntro({ text }: { text: string }) {
  return (
    <p
      className="motion-enter mt-6 max-w-xl text-lg font-medium text-stone-100 sm:text-xl"
      style={{ "--i": 1 } as React.CSSProperties}
    >
      {text}
    </p>
  );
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
  // The words the place name flips through: the country, then four well-known provinces, in the visitor's language.
  const words = [place, ...(["KH-12", "KH-17", "KH-2", "KH-7"] as const).map((code) => t(provinceKey(code)))];
  const benefits = [
    { key: "easy", Icon: BoltIcon },
    { key: "nopay", Icon: WalletIcon },
    { key: "manage", Icon: ListIcon },
  ] as const;

  return (
    <>
      <div className="relative isolate overflow-hidden bg-stone-900">
        {/* Decoration: the alt text is empty and the dark layer keeps the white text above 4.5:1. */}
        <HeroSlideshow />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-linear-to-r from-stone-950/85 via-stone-950/55 to-stone-950/10 max-lg:bg-stone-950/60"
        />
        {/* Decoration: a cone of light sweeps in from the top right, away from the headline. Wide screens only. */}
        <Spotlight className="-top-24 -right-40 hidden h-[130%] w-[78%] opacity-90 lg:block" />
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
            {at < 0 ? (
              <>
                <h1 className="motion-enter text-4xl font-extrabold tracking-tight text-balance text-white sm:text-5xl lg:text-6xl">
                  {title}
                </h1>
                <HeroIntro text={t("home.intro")} />
              </>
            ) : (
              <HeroTitle before={title.slice(0, at)} after={title.slice(at + place.length)} words={words}>
                <HeroIntro text={t("home.intro")} />
              </HeroTitle>
            )}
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
            <HoverGrid
              // Phones: one row to swipe, with the next card peeking in, instead of eight cards stacked.
              className="snap-row mt-5 grid gap-6 max-sm:-mx-4 max-sm:flex max-sm:snap-x max-sm:snap-mandatory max-sm:scroll-px-4 max-sm:gap-4 max-sm:overflow-x-auto max-sm:px-4 max-sm:pb-3 max-sm:[scrollbar-width:none] sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
              items={newest.items.map((r, index) => ({
                key: r.id,
                className: "reveal max-sm:w-[80%] max-sm:shrink-0 max-sm:snap-start",
                style: { "--i": index % 4 } as React.CSSProperties,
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
        </section>

        <section
          aria-labelledby="owner-heading"
          className="group/offer reveal relative isolate mt-14 overflow-hidden rounded-[2rem] bg-stone-900 text-white shadow-lift"
        >
          {/* Decoration: soft orange light in two corners. */}
          <span
            aria-hidden="true"
            className="absolute -top-28 -left-20 -z-10 size-80 rounded-full bg-orange-600/30 blur-3xl"
          />
          <span
            aria-hidden="true"
            className="absolute -right-24 -bottom-32 -z-10 size-96 rounded-full bg-amber-500/15 blur-3xl"
          />
          <div className="grid lg:grid-cols-[1.05fr_0.95fr]">
            <div className="order-last px-6 pt-6 pb-8 sm:px-10 lg:order-first lg:px-12 lg:py-14">
              <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-sm font-bold tracking-wide text-orange-300 uppercase ring-1 ring-white/15">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-orange-400" />
                {t("footer.business")}
              </p>
              <h2
                id="owner-heading"
                className="mt-4 max-w-md text-3xl font-extrabold tracking-tight text-balance sm:text-4xl"
              >
                {t("home.ownerTitle")}
              </h2>
              <p className="mt-4 max-w-md text-lg text-stone-300">{t("home.ownerBody")}</p>
              <Link
                href={href("/register?type=owner")}
                className="group/cta motion-shine mt-8 inline-flex min-h-12 items-center gap-2 rounded-full bg-orange-500 px-7 font-bold text-stone-950 shadow-lg shadow-orange-950/40 transition duration-200 hover:-translate-y-0.5 hover:bg-orange-400 active:translate-y-0"
              >
                {t("home.listYourRestaurant")}
                <ArrowIcon className="size-4 transition-transform duration-200 group-hover/cta:translate-x-1" />
              </Link>
            </div>
            <div className="relative order-first h-48 overflow-hidden sm:h-64 lg:order-last lg:h-auto">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/offer.jpg"
                alt=""
                loading="lazy"
                className="absolute inset-0 size-full object-cover [-webkit-mask-image:linear-gradient(to_bottom,black_60%,transparent)] [mask-image:linear-gradient(to_bottom,black_60%,transparent)] transition-transform duration-[1200ms] ease-(--ease-soft) group-hover/offer:scale-105 lg:[-webkit-mask-image:linear-gradient(to_right,transparent,black_30%)] lg:[mask-image:linear-gradient(to_right,transparent,black_30%)]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 hidden h-1/3 bg-linear-to-t from-stone-900 lg:block"
              />
            </div>
          </div>

          <h3 id="why-heading" className="sr-only">
            {t("home.whyTitle")}
          </h3>
          {/* Bento grid: the first benefit is the large tile; the other two stack beside it. Each tile leans a few degrees
              toward the pointer (mouse only, not with reduced motion). */}
          <ul
            aria-labelledby="why-heading"
            className="grid gap-3 px-6 pb-6 sm:grid-cols-2 sm:px-10 lg:grid-cols-[1.25fr_1fr] lg:grid-rows-2 lg:px-12 lg:pb-12"
          >
            {benefits.map(({ key, Icon }, index) => (
              <li
                key={key}
                className={`reveal ${index === 0 ? "sm:col-span-2 lg:col-span-1 lg:row-span-2" : ""}`}
                style={{ "--i": index } as React.CSSProperties}
              >
                <TiltCard
                  className={`group/why flex h-full gap-4 rounded-2xl bg-white/6 ring-1 ring-white/10 transition-[background-color,box-shadow] duration-300 ease-(--ease-soft) hover:bg-white/10 hover:ring-orange-400/40 ${
                    index === 0 ? "flex-col justify-end p-6 lg:p-8" : "p-5"
                  }`}
                >
                  <span
                    className={`flex shrink-0 items-center justify-center rounded-xl bg-orange-500/15 text-orange-300 ring-1 ring-orange-400/30 transition duration-300 ease-(--ease-spring) group-hover/why:scale-110 group-hover/why:bg-orange-500/25 ${
                      index === 0 ? "size-14" : "size-11"
                    }`}
                  >
                    <Icon className={index === 0 ? "size-7" : "size-6"} />
                  </span>
                  <span>
                    <span className={`block font-bold ${index === 0 ? "text-xl lg:text-2xl" : ""}`}>
                      {t(`home.why.${key}.title`)}
                    </span>
                    <span className={`mt-1 block text-stone-300 ${index === 0 ? "max-w-sm text-base" : "text-sm"}`}>
                      {t(`home.why.${key}.body`)}
                    </span>
                  </span>
                </TiltCard>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
