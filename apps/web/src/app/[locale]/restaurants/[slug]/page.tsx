import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import { BookingPanel } from "@/components/booking/BookingPanel";
import { BookingSteps } from "@/components/booking/BookingSteps";
import { cuisineName, provinceKey } from "@/components/discovery/options";
import { PriceLevel } from "@/components/discovery/RestaurantCard";
import { ClockIcon, ExternalIcon, GlobeIcon, MapPinIcon, PhoneIcon } from "@/components/icons";
import { Menu } from "@/components/restaurant/Menu";
import { OpeningHours } from "@/components/restaurant/OpeningHours";
import { cardClass, primaryLinkClass, textLinkClass } from "@/components/ui/styles";
import { publicGet } from "@/lib/api/server";
import type { PublicMenu, RestaurantDetail } from "@/lib/api/types";
import { zoneLabel } from "@/lib/i18n/format";
import { directionsUrl } from "@/lib/maps";
import { getI18n } from "@/lib/i18n/server";

export const instant = false;

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

// One fetch shared by the metadata and the page. Anything that isn't a slug can't reach the API path.
const getDetail = cache((slug: string) => {
  if (!SLUG.test(slug)) notFound();
  return publicGet<RestaurantDetail>(`/restaurants/${slug}`);
});

export async function generateMetadata({ params }: PageProps<"/[locale]/restaurants/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const restaurant = await getDetail(slug);
  return {
    title: restaurant.name,
    alternates: { languages: { en: `/en/restaurants/${slug}`, km: `/km/restaurants/${slug}` } },
  };
}

const first = (value: string | string[] | undefined) => (typeof value === "string" ? value : undefined);

export default async function RestaurantPage({ params, searchParams }: PageProps<"/[locale]/restaurants/[slug]">) {
  const { slug } = await params;
  const { locale, t } = await getI18n();
  const restaurant = await getDetail(slug);
  const menu = await publicGet<PublicMenu>(`/restaurants/${slug}/menu`);
  const query = await searchParams;
  const party = Number(first(query.partySize));
  const address = restaurant.address;
  const website = restaurant.website && /^https?:\/\//i.test(restaurant.website) ? restaurant.website : null;
  const images = [...restaurant.images].sort((a, b) => Number(b.cover) - Number(a.cover));
  // Earlier restaurant pages stay mounted but hidden, so ids carry this page's own suffix.
  const id = (name: string) => `${name}-${locale}-${slug}`;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="motion-enter font-display text-4xl break-words sm:text-5xl">{restaurant.name}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <p className="rounded-full bg-orange-50 px-3 py-1 font-medium text-orange-800">
              {restaurant.cuisines.map((c) => cuisineName(c, locale)).join(", ")}
            </p>
            {restaurant.province && (
              <p className="rounded-full border border-stone-200 bg-white px-3 py-1 text-stone-700">
                {t(provinceKey(restaurant.province.code))}
              </p>
            )}
            {restaurant.priceLevel ? (
              <p className="rounded-full border border-stone-200 bg-white px-3 py-1 font-medium text-stone-700">
                <PriceLevel level={restaurant.priceLevel} t={t} />
              </p>
            ) : null}
          </div>
        </div>
        <a href={`#${id("book")}`} className={`${primaryLinkClass} min-h-11`}>
          {t("restaurant.bookTable")}
        </a>
      </div>

      {images.length > 0 && (
        <section aria-labelledby={id("photos-heading")} className="mt-6">
          <h2 id={id("photos-heading")} className="sr-only">
            {t("restaurant.photos")}
          </h2>
          {/* From three photos on, wide screens show a mosaic: the cover beside two smaller ones. */}
          <ul className={`grid grid-cols-2 gap-3 ${images.length > 2 ? "lg:auto-rows-[11.5rem] lg:grid-cols-3" : ""}`}>
            {images.map((image, index) => (
              <li
                key={image.url}
                className={
                  images.length === 1
                    ? "col-span-2"
                    : images.length === 2
                      ? ""
                      : index === 0
                        ? "col-span-2 lg:row-span-2"
                        : ""
                }
              >
                <figure className="flex h-full flex-col">
                  {/* eslint-disable-next-line @next/next/no-img-element -- served by the API at its stored size */}
                  <img
                    src={image.url}
                    alt={image.altText ?? ""}
                    loading={index === 0 ? "eager" : "lazy"}
                    className={`reveal-image w-full rounded-3xl bg-stone-100 object-cover shadow-card transition duration-500 ease-(--ease-soft) hover:scale-[1.02] hover:shadow-lift ${
                      images.length === 1 ? "aspect-[16/9] lg:aspect-[3/1]" : "aspect-[4/3]"
                    } ${images.length > 2 ? "lg:aspect-auto lg:min-h-0 lg:flex-1" : ""}`}
                  />
                  {!image.altText && (
                    <figcaption className="mt-1 text-sm text-stone-600">
                      {t("restaurant.photoCaption", { number: index + 1, name: restaurant.name })}
                    </figcaption>
                  )}
                </figure>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="min-w-0 space-y-6">
          <section aria-labelledby={id("about-heading")} className={cardClass}>
            <h2 id={id("about-heading")} className="font-display text-xl">
              {t("restaurant.about")}
            </h2>
            <p className="mt-2 whitespace-pre-line">{restaurant.description || t("restaurant.noDescription")}</p>
          </section>

          <section aria-labelledby={id("contact-heading")} className={cardClass}>
            <h2 id={id("contact-heading")} className="font-display text-xl">
              {t("restaurant.contact")}
            </h2>
            <dl className="mt-2 grid gap-3 sm:grid-cols-2">
              <div>
                <dt className="flex items-center gap-1.5 text-sm text-stone-600">
                  <PhoneIcon className="size-4 text-orange-700" />
                  {t("restaurant.phone")}
                </dt>
                <dd>
                  {restaurant.phone ? (
                    <a href={`tel:${restaurant.phone}`} className={`${textLinkClass} inline-block py-1.5`}>
                      {restaurant.phone}
                    </a>
                  ) : (
                    t("common.notProvided")
                  )}
                </dd>
              </div>
              <div>
                <dt className="flex items-center gap-1.5 text-sm text-stone-600">
                  <GlobeIcon className="size-4 text-orange-700" />
                  {t("restaurant.website")}
                </dt>
                <dd className="break-all">
                  {website ? (
                    <a href={website} target="_blank" rel="noopener noreferrer" className={`${textLinkClass} inline-block py-1.5`}>
                      {t("restaurant.visitWebsite")}
                    </a>
                  ) : (
                    t("common.notProvided")
                  )}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="flex items-center gap-1.5 text-sm text-stone-600">
                  <MapPinIcon className="size-4 text-orange-700" />
                  {t("restaurant.address")}
                </dt>
                <dd>
                  {[address?.line, address?.locality, address?.province && t(provinceKey(address.province.code))]
                    .filter(Boolean)
                    .join(", ") || t("common.notProvided")}
                  {address?.latitude != null && address.longitude != null && (
                    // FR-033: a plain link; nothing is loaded from Google (NFR-011) and no page address is sent.
                    <a
                      href={directionsUrl(address.latitude, address.longitude)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`${textLinkClass} mt-1 flex w-fit items-center gap-1 py-1.5`}
                    >
                      {t("restaurant.directions")}
                      <ExternalIcon className="size-4 shrink-0" />
                      <span className="sr-only"> {t("common.opensInNewTab")}</span>
                    </a>
                  )}
                </dd>
              </div>
            </dl>
          </section>

          <section aria-labelledby={id("hours-heading")} className={cardClass}>
            <h2 id={id("hours-heading")} className="flex items-center gap-2 font-display text-xl">
              <ClockIcon className="size-5 text-orange-700" />
              {t("restaurant.hours")}
            </h2>
            <p className="mb-2 text-sm text-stone-600">
              {t("restaurant.localTimeNote", { zone: zoneLabel(restaurant.timeZone) })}
            </p>
            <OpeningHours hours={restaurant.openingHours} locale={locale} t={t} />
          </section>

          <section aria-labelledby={id("menu-heading")} className={cardClass}>
            <h2 id={id("menu-heading")} className="mb-3 font-display text-xl">
              {t("restaurant.menu")}
            </h2>
            <Menu menu={menu} locale={locale} t={t} />
          </section>
        </div>
        <section
          id={id("book")}
          tabIndex={-1}
          aria-labelledby={id("book-heading")}
          // Stays in view beside the details where the window is tall enough, and scrolls within itself if it must.
          className={`${cardClass} @container border-t-4 border-t-orange-500 lg:[@media(min-height:40rem)]:sticky lg:[@media(min-height:40rem)]:top-20 lg:[@media(min-height:40rem)]:max-h-[calc(100dvh-6rem)] lg:[@media(min-height:40rem)]:overflow-y-auto`}
        >
          <h2 id={id("book-heading")} className="mb-3 font-display text-xl">
            {t("booking.title")}
          </h2>
          <div className="mb-4">
            <BookingSteps current={1} />
          </div>
          <BookingPanel
            // New values in the URL (the "choose another time" link) start the panel afresh.
            key={`${slug}|${first(query.date) ?? ""}|${first(query.partySize) ?? ""}`}
            slug={slug}
            timeZone={restaurant.timeZone}
            booking={restaurant.booking}
            initialDate={first(query.date)}
            initialParty={Number.isInteger(party) && party > 0 ? party : undefined}
          />
        </section>
      </div>
    </div>
  );
}
