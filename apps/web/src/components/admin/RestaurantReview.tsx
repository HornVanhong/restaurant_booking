"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useId } from "react";

import { cuisineName, provinceKey } from "@/components/discovery/options";
import { Loaded } from "@/components/owner/Loaded";
import { Notice, useNotice } from "@/components/owner/Notice";
import { RestaurantStatusBadge } from "@/components/owner/RestaurantStatusBadge";
import { useResource } from "@/components/owner/useResource";
import { cardClass, textLinkClass } from "@/components/ui/styles";
import { getAdminRestaurant, getRestaurantContent, type AdminRestaurant, type RestaurantContent } from "@/lib/api/admin";
import { formatDate, formatMoney, weekdayName } from "@/lib/i18n/format";
import { useI18n } from "@/lib/i18n/I18nProvider";

import { ReviewActions } from "./ReviewActions";
import { AdminHeader } from "./ui";

export function RestaurantReview() {
  const { id } = useParams<{ id: string }>();
  return <Review key={id} id={id} />;
}

function Review({ id }: { id: string }) {
  const { t, href } = useI18n();
  const resource = useResource(
    async () => ({ details: await getAdminRestaurant(id), content: await getRestaurantContent(id) }),
    id,
  );
  const { notice, succeed, fail } = useNotice();
  return (
    <>
      <p className="text-sm">
        <Link href={href("/admin/restaurants")} className={textLinkClass}>
          {t("admin.restaurants.back")}
        </Link>
      </p>
      <Loaded resource={resource}>
        {({ details, content }) => {
          const r = details.restaurant;
          return (
            <>
              <AdminHeader
                title={r.name}
                crumbs={[{ label: t("admin.nav.restaurants"), href: href("/admin/restaurants") }]}
                actions={<RestaurantStatusBadge status={r.status} />}
              />
              <Notice notice={notice} />
              <Section title={t("admin.review.actions")}>
                <ReviewActions
                  id={id}
                  status={r.status}
                  onChanged={(updated, message) => {
                    resource.setData((current) => ({ ...current, details: updated }));
                    succeed(message, { focus: true });
                  }}
                  onStale={() => {
                    fail("admin.changed", { focus: true });
                    resource.reload();
                  }}
                />
                <p className="mt-4 flex flex-wrap gap-4 text-sm">
                  {r.status === "APPROVED" && (
                    <Link href={href(`/restaurants/${r.slug}`)} className={textLinkClass}>
                      {t("admin.review.publicPage")}
                    </Link>
                  )}
                  <Link href={href(`/admin/reservations?restaurantId=${id}`)} className={textLinkClass}>
                    {t("admin.review.reservations")}
                  </Link>
                  <Link href={href(`/admin/audit?restaurantId=${id}`)} className={textLinkClass}>
                    {t("admin.review.auditLog")}
                  </Link>
                </p>
              </Section>
              <Details details={details} />
              <Content content={content} />
            </>
          );
        }}
      </Loaded>
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={cardClass}>
      <h2 id={id} className="mb-3 text-lg font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Details({ details }: { details: AdminRestaurant }) {
  const { t, href, locale } = useI18n();
  const r = details.restaurant;
  const address = [r.address.line, r.address.locality, r.address.province && t(provinceKey(r.address.province.code))].filter(Boolean).join(", ");
  const rows: [string, string | null][] = [
    [t("admin.review.reason"), r.statusReason],
    [t("admin.review.description"), r.description],
    [t("admin.review.phone"), r.phone],
    [t("admin.review.website"), r.website],
    [t("admin.review.priceLevel"), r.priceLevel === null ? null : "$".repeat(r.priceLevel)],
    [t("admin.review.address"), address || null],
    [t("admin.review.timeZone"), r.timeZone],
    [t("admin.review.cuisines"), r.cuisines.map((c) => cuisineName(c, locale)).join(", ") || null],
  ];
  return (
    <Section title={t("admin.review.details")}>
      <dl className="grid gap-3 sm:grid-cols-2">
        {rows
          .filter(([name]) => name !== t("admin.review.reason") || r.statusReason)
          .map(([name, value]) => (
            <div key={name}>
              <dt className="text-sm text-stone-600">{name}</dt>
              <dd className="break-words">{value ?? t("common.notProvided")}</dd>
            </div>
          ))}
        <div>
          <dt className="text-sm text-stone-600">{t("admin.restaurants.owners")}</dt>
          <dd>
            {details.owners.length === 0
              ? t("admin.restaurants.noOwners")
              : details.owners.map((o) => (
                  <span key={o.userId} className="block break-words">
                    <Link href={href(`/admin/users/${o.userId}`)} className={textLinkClass}>
                      {o.displayName}
                    </Link>{" "}
                    ({o.email})
                  </span>
                ))}
          </dd>
        </div>
      </dl>
    </Section>
  );
}

function Content({ content }: { content: RestaurantContent }) {
  const { t, locale } = useI18n();
  const range = (i: { opens: string; closes: string }) => `${i.opens}–${i.closes}`;
  return (
    <>
      <Section title={t("admin.review.photos")}>
        {content.images.length === 0 ? (
          <p>{t("admin.review.noPhotos")}</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-3">
            {content.images.map((image) => (
              <li key={image.id}>
                {/* eslint-disable-next-line @next/next/no-img-element -- same-origin media, already sized */}
                <img src={image.url} alt={image.altText} className="aspect-[4/3] w-full rounded-lg object-cover" />
                <p className="mt-1 text-sm break-words text-stone-600">
                  {image.altText}
                  {image.cover ? ` (${t("admin.review.cover")})` : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section title={t("admin.review.hours")}>
        {content.weeklyHours.length === 0 ? (
          <p>{t("admin.review.noHours")}</p>
        ) : (
          <dl className="space-y-1">
            {[1, 2, 3, 4, 5, 6, 7].map((day) => {
              const open = content.weeklyHours.filter((i) => i.day === day);
              return (
                <div key={day} className="flex flex-wrap justify-between gap-2">
                  <dt>{weekdayName(day, locale)}</dt>
                  <dd>{open.length === 0 ? t("admin.review.closed") : open.map(range).join(", ")}</dd>
                </div>
              );
            })}
          </dl>
        )}
        <h3 className="mt-4 font-medium">{t("admin.review.exceptions")}</h3>
        {content.exceptions.length === 0 ? (
          <p className="text-sm text-stone-600">{t("admin.review.noExceptions")}</p>
        ) : (
          <ul className="text-sm">
            {content.exceptions.map((e) => (
              <li key={e.date} className="break-words">
                {formatDate(e.date, locale)}: {e.closed ? t("admin.review.closed") : e.intervals.map(range).join(", ")}
                {e.note ? ` (${e.note})` : ""}
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section title={t("admin.review.menu")}>
        {content.menu.sections.length === 0 ? (
          <p>{t("admin.review.noMenu")}</p>
        ) : (
          content.menu.sections.map((section) => (
            <div key={section.id} className="mb-4">
              <h3 className="font-medium break-words">
                {section.name}
                {!section.visible && <Hidden />}
              </h3>
              {section.description && <p className="text-sm break-words text-stone-600">{section.description}</p>}
              <ul className="mt-1">
                {section.items.map((item) => (
                  <li key={item.id} className="flex flex-wrap justify-between gap-2 border-t border-stone-100 py-1">
                    <span className="break-words">
                      {item.name}
                      {!item.visible && <Hidden />}
                      {item.description && <span className="block text-sm text-stone-600">{item.description}</span>}
                    </span>
                    <span>{formatMoney(item.price, locale)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </Section>
    </>
  );
}

function Hidden() {
  const { t } = useI18n();
  return <span className="ml-2 text-sm font-normal text-amber-900">({t("admin.review.hidden")})</span>;
}
