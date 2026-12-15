import Link from "next/link";
import { Suspense } from "react";

import { CountUp } from "@/components/about/CountUp";
import { ArrowIcon, CalendarIcon, PlateIcon, SearchIcon } from "@/components/icons";
import { publicGet } from "@/lib/api/server";
import type { Page, RestaurantSummary } from "@/lib/api/types";
import { pageMetadata } from "@/lib/i18n/metadata";
import { getI18n } from "@/lib/i18n/server";

export const instant = false;

export function generateMetadata() {
  return pageMetadata("about.title", "/about");
}

/** Shared by the three buttons below: a 44 px target, the same shape as the rest of the site. */
const button =
  "group/btn inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-7 py-3 text-base font-semibold transition duration-300 ease-(--ease-soft) focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-forest";

/** Concentric rings: a quiet nod to temple and lotus patterns. Decoration only. */
function Rings({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 200 200" fill="none" stroke="currentColor" className={className}>
      <circle cx="100" cy="100" r="96" strokeWidth="1" />
      <circle cx="100" cy="100" r="76" strokeWidth="1" />
      <circle cx="100" cy="100" r="56" strokeWidth="1" />
      <circle cx="100" cy="100" r="36" strokeWidth="1" />
    </svg>
  );
}

/**
 * The number of published restaurants, which is public. Guests and reservations are not public, so they are not shown
 * (no invented figures). Nothing is rendered when the count is unavailable or zero.
 */
async function RestaurantStat({ locale, label }: { locale: string; label: string }) {
  let total = 0;
  try {
    total = (await publicGet<Page<RestaurantSummary>>("/restaurants?size=1")).totalElements;
  } catch {
    return null;
  }
  if (!(total > 0)) return null;
  return (
    <div className="reveal flex items-center gap-6 sm:gap-10">
      <span aria-hidden="true" className="h-px flex-1 bg-forest/15" />
      <div className="text-center">
        <p className="font-editorial text-6xl leading-none text-forest sm:text-7xl">
          <CountUp value={total} locale={locale} />
        </p>
        <p className="eyebrow mt-3 text-sm font-semibold text-taupe">{label}</p>
      </div>
      <span aria-hidden="true" className="h-px flex-1 bg-forest/15" />
    </div>
  );
}

export default async function AboutPage() {
  const { locale, t, href } = await getI18n();
  const features = [
    { key: "discover", Icon: SearchIcon },
    { key: "reserve", Icon: CalendarIcon },
    { key: "enjoy", Icon: PlateIcon },
  ] as const;

  return (
    <div data-ivory className="bg-ivory text-charcoal">
      {/* A. Hero */}
      <section aria-labelledby="about-title" className="relative isolate overflow-hidden">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <Rings className="absolute -top-24 -left-24 size-96 text-forest/10" />
          <span className="absolute top-1/3 right-[-6rem] size-80 rounded-full bg-terracotta/10 blur-3xl" />
        </div>
        <div className="mx-auto grid w-full max-w-7xl items-center gap-12 px-4 pt-10 pb-16 sm:px-6 sm:pt-14 lg:grid-cols-[1.02fr_0.98fr] lg:gap-8 lg:pt-20 lg:pb-20">
          <div>
            <p className="motion-enter eyebrow flex items-center gap-3 text-sm font-semibold text-terracotta-deep">
              <span aria-hidden="true" className="h-px w-10 bg-terracotta" />
              {t("about.title")}
            </p>
            <h1
              id="about-title"
              style={{ "--i": 1 } as React.CSSProperties}
              className="motion-enter font-editorial mt-5 text-4xl leading-[1.08] text-balance text-forest sm:text-6xl lg:text-7xl"
            >
              {t("about.hero.title")}
            </h1>
            <p
              style={{ "--i": 2 } as React.CSSProperties}
              className="motion-enter mt-6 max-w-xl text-lg leading-relaxed text-charcoal/80"
            >
              {t("about.hero.text")}
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link
                href={href("/restaurants")}
                className={`${button} bg-terracotta-deep text-white shadow-md shadow-terracotta/25 hover:-translate-y-0.5 hover:bg-forest hover:shadow-lg`}
              >
                {t("about.hero.explore")}
                <ArrowIcon className="size-5 transition-transform duration-300 group-hover/btn:translate-x-1" />
              </Link>
              <Link
                href="#story"
                className={`${button} border border-forest/30 bg-white/60 text-forest hover:border-forest hover:bg-forest hover:text-ivory`}
              >
                {t("about.hero.story")}
              </Link>
            </div>
          </div>

          {/* Three photos, overlapping: a tall arch, a wide inset and a round one. Alt text is empty (decoration). */}
          <div className="relative mx-auto w-full max-w-lg lg:max-w-none">
            <div
              style={{ "--i": 2 } as React.CSSProperties}
              className="motion-enter group/photo ml-auto aspect-[4/5] w-[78%] overflow-hidden rounded-t-[999px] rounded-b-3xl shadow-lift"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/about.jpg"
                alt=""
                className="size-full object-cover transition-transform duration-700 ease-(--ease-soft) group-hover/photo:scale-105"
              />
            </div>
            <div
              style={{ "--i": 4 } as React.CSSProperties}
              className="motion-enter group/photo absolute bottom-[-1.5rem] left-0 aspect-[4/3] w-[54%] overflow-hidden rounded-3xl border-4 border-ivory shadow-lift"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/dining.jpg"
                alt=""
                className="size-full object-cover transition-transform duration-700 ease-(--ease-soft) group-hover/photo:scale-105"
              />
            </div>
            <div
              style={{ "--i": 5 } as React.CSSProperties}
              className="motion-enter group/photo absolute top-[-0.5rem] left-[4%] size-28 overflow-hidden rounded-full border-4 border-ivory shadow-lift sm:size-36"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/hero-palace-sm.jpg"
                alt=""
                className="size-full object-cover transition-transform duration-700 ease-(--ease-soft) group-hover/photo:scale-110"
              />
            </div>
            <Rings className="absolute right-[-2.5rem] bottom-8 -z-10 size-40 text-terracotta/40" />
          </div>
        </div>
      </section>

      {/* B. Our story: the existing About copy, unchanged in substance. */}
      <section id="story" aria-labelledby="story-title" className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <p className="eyebrow flex items-center gap-3 text-sm font-semibold text-terracotta-deep">
              <span aria-hidden="true" className="h-px w-10 bg-terracotta" />
              {t("about.story.label")}
            </p>
            <h2 id="story-title" className="font-editorial mt-5 text-3xl leading-tight text-balance text-forest sm:text-5xl">
              {t("about.story.title")}
            </h2>
            <p className="mt-6 text-lg leading-relaxed text-charcoal/80">{t("about.lead", { app: t("app.name") })}</p>
            <dl className="mt-8 space-y-6">
              {(["guests", "owners"] as const).map((key) => (
                <div key={key} className="border-l-2 border-terracotta pl-5">
                  <dt className="text-base font-bold text-forest">{t(`about.${key}Title`)}</dt>
                  <dd className="mt-1.5 leading-relaxed text-taupe">{t(`about.${key}Body`)}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="grid grid-cols-5 gap-4 lg:col-span-7">
            <div className="reveal-image col-span-3 aspect-[3/4] self-start overflow-hidden rounded-3xl shadow-lift">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/dining.jpg" alt="" loading="lazy" className="size-full object-cover object-[30%_50%]" />
            </div>
            <div className="reveal-image col-span-2 mt-12 aspect-[2/3] self-start overflow-hidden rounded-3xl shadow-lift sm:mt-20">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/hero-dinner.jpg" alt="" loading="lazy" className="size-full object-cover object-[60%_50%]" />
            </div>
          </div>
        </div>
      </section>

      {/* C. Our mission */}
      <section aria-labelledby="mission-title" className="relative isolate overflow-hidden bg-forest text-ivory">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <Rings className="absolute -right-24 -bottom-32 size-[28rem] text-ivory/10" />
          <Rings className="absolute top-8 left-[-4rem] size-56 text-ivory/10" />
        </div>
        <div className="mx-auto grid w-full max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1.2fr_0.8fr] lg:gap-16 lg:py-24">
          <div>
            <p className="eyebrow flex items-center gap-3 text-sm font-semibold text-[#e58a63]">
              <span aria-hidden="true" className="h-px w-10 bg-[#e58a63]" />
              {t("about.mission.label")}
            </p>
            <h2
              id="mission-title"
              className="font-editorial reveal mt-5 text-4xl leading-[1.1] text-balance sm:text-6xl lg:text-7xl"
            >
              {t("about.mission.title")}
            </h2>
            <p className="mt-7 max-w-xl text-lg leading-relaxed text-ivory/85">{t("about.mission.text")}</p>
          </div>
          <div className="reveal-image relative mx-auto aspect-[4/5] w-full max-w-xs overflow-hidden rounded-t-[999px] rounded-b-3xl ring-1 ring-ivory/20 lg:max-w-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/hero-palace.jpg" alt="" loading="lazy" className="size-full object-cover object-[45%_50%]" />
            <div aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-forest/60 via-transparent to-transparent" />
          </div>
        </div>
      </section>

      {/* D. Why choose us */}
      <section aria-labelledby="why-title" className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
        <h2 id="why-title" className="font-editorial reveal max-w-2xl text-3xl leading-tight text-balance text-forest sm:text-5xl">
          {t("about.why.title")}
        </h2>
        <ul className="mt-10 grid gap-5 md:grid-cols-3">
          {features.map(({ key, Icon }, index) => (
            <li
              key={key}
              style={{ "--i": index } as React.CSSProperties}
              className="reveal group/card flex h-full flex-col rounded-3xl border border-forest/10 bg-white p-7 shadow-card transition duration-300 ease-(--ease-soft) hover:-translate-y-1.5 hover:border-terracotta/50 hover:shadow-lift"
            >
              <span className="flex size-14 items-center justify-center rounded-2xl bg-forest text-ivory transition-colors duration-300 group-hover/card:bg-terracotta-deep">
                <Icon className="size-7" />
              </span>
              <h3 className="mt-6 text-xl font-bold text-forest">{t(`about.why.${key}.title`)}</h3>
              <p className="mt-3 leading-relaxed text-taupe">{t(`about.why.${key}.body`)}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* E. Real platform figures only. Empty (and so not shown) when there is nothing true to say. */}
      <section aria-label={t("about.stats.label")} className="mx-auto w-full max-w-7xl px-4 sm:px-6">
        <Suspense fallback={null}>
          <RestaurantStat locale={locale} label={t("about.stats.restaurants")} />
        </Suspense>
      </section>

      {/* F. Final call to action */}
      <section aria-labelledby="cta-title" className="mx-auto w-full max-w-7xl px-4 pt-16 pb-20 sm:px-6 lg:pt-24 lg:pb-28">
        <div className="reveal relative isolate overflow-hidden rounded-[2rem] bg-charcoal text-ivory shadow-lift">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/hero-dinner.jpg"
            alt=""
            loading="lazy"
            className="absolute inset-0 -z-20 size-full object-cover"
          />
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-r from-charcoal/40 via-charcoal/20 to-transparent" />
          <Rings className="absolute -top-16 -right-16 -z-10 size-72 text-ivory/15" />
          {/* A glass panel on the photo: the panel, not the photo, carries the text contrast. */}
          <div className="glass-dark m-4 max-w-2xl rounded-3xl px-6 py-10 sm:m-8 sm:px-10 sm:py-14 lg:m-12">
            <h2 id="cta-title" className="font-editorial text-3xl leading-tight text-balance sm:text-5xl">
              {t("about.cta.title")}
            </h2>
            <p className="mt-5 text-lg leading-relaxed text-stone-100">{t("about.cta.text")}</p>
            <Link
              href={href("/restaurants")}
              className={`${button} mt-9 bg-ivory text-charcoal hover:-translate-y-0.5 hover:bg-white hover:shadow-lg focus-visible:outline-ivory`}
            >
              {t("about.hero.explore")}
              <ArrowIcon className="size-5 transition-transform duration-300 group-hover/btn:translate-x-1" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
