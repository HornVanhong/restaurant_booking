"use client";

import Link from "next/link";
import { useId, useState } from "react";

import { cuisineName, provinceKey } from "@/components/discovery/options";
import { PriceLevel } from "@/components/discovery/RestaurantCard";
import {
  AlertIcon,
  CalendarIcon,
  CheckIcon,
  ClockIcon,
  ImageIcon,
  MapPinIcon,
  PlateIcon,
  UsersIcon,
} from "@/components/icons";
import { primaryButtonClass, primaryLinkClass, secondaryLinkClass } from "@/components/ui/styles";
import { errorMessageKey } from "@/lib/api/errorMessages";
import { ApiError } from "@/lib/api/errors";
import { getAnalytics, listImages, listRestaurantReservations, submitRestaurant } from "@/lib/api/owner";
import type { OwnerRestaurant } from "@/lib/api/types";
import { formatDate, formatTime, todayIn } from "@/lib/i18n/format";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { MessageKey } from "@/lib/i18n/translate";

import { Notice, useNotice } from "./Notice";
import { useRestaurant, type Setup } from "./RestaurantShell";
import { Named, PageTitle } from "./ui";
import { useResource } from "./useResource";

interface Props {
  restaurant: OwnerRestaurant;
  onChanged: (restaurant: OwnerRestaurant) => void;
  onReload: () => void;
}

const card = "rounded-2xl border border-line bg-white shadow-card";
/** Cards come in one after the other; the global reduced-motion rule stops it. */
const enter = (n: number) => ({ animationDelay: `${n * 70}ms` });
const enterClass = "motion-safe:animate-[tile-in_0.45s_var(--ease-soft)_both]";
const linkTarget = "max-md:min-h-11";

/**
 * Where the restaurant stands, what to do next and today (SPEC-005 §2.2). A draft or rejected listing gets one guided
 * setup card, a submitted one a review card, a published one goes straight to the day's bookings.
 */
export function Overview({ restaurant: r, onChanged, onReload }: Props) {
  const { t } = useI18n();
  const { setup, setupError, reloadSetup } = useRestaurant();
  const [busy, setBusy] = useState(false);
  const { notice, succeed, fail } = useNotice();

  async function submit() {
    if (busy) return;
    setBusy(true);
    try {
      onChanged(await submitRestaurant(r.id));
      succeed("owner.overview.submitted", { focus: true });
    } catch (err) {
      if (err instanceof ApiError && err.code === "INVALID_STATUS_TRANSITION") {
        fail("owner.overview.changed", { focus: true });
        onReload();
      } else {
        fail(errorMessageKey(err), { focus: true });
      }
    } finally {
      setBusy(false);
    }
  }

  const guided = r.status === "DRAFT" || r.status === "REJECTED";
  return (
    <>
      <PageTitle>{t("owner.nav.overview")}</PageTitle>
      <Notice notice={notice} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start">
        <div className="min-w-0 space-y-6">
          {guided && (
            <GuidedSetup
              restaurant={r}
              setup={setup}
              error={setupError}
              onRetry={reloadSetup}
              busy={busy}
              onSubmit={submit}
            />
          )}
          {r.status === "PENDING_REVIEW" && <InReview setup={setup} restaurant={r} />}
          {r.status === "APPROVED" && <Attention setup={setup} restaurant={r} />}
          <Today restaurant={r} />
        </div>
        <aside className="min-w-0">
          <Preview restaurant={r} />
        </aside>
      </div>
    </>
  );
}

const basicDone = (r: OwnerRestaurant) =>
  Boolean(r.phone) && Boolean(r.address.line) && Boolean(r.address.province) && r.cuisines.length > 0;

function Skeleton({ lines = 3 }: { lines?: number }) {
  const { t } = useI18n();
  return (
    <div aria-busy="true" className={`${card} space-y-3 p-5 motion-safe:animate-pulse sm:p-6`}>
      <span className="sr-only">{t("common.loading")}</span>
      <span aria-hidden="true" className="block h-5 w-1/3 rounded-full bg-cream" />
      {Array.from({ length: lines }, (_, i) => (
        <span aria-hidden="true" key={i} className="block h-12 rounded-xl bg-cream" />
      ))}
    </div>
  );
}

function StateChip({ done }: { done: boolean }) {
  const { t } = useI18n();
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${
        done ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900"
      }`}
    >
      {done ? <CheckIcon className="size-3" /> : <span aria-hidden="true">•</span>}
      {t(done ? "owner.overview.done" : "owner.overview.missing")}
    </span>
  );
}

interface StepProps {
  n: number;
  done: boolean;
  next: boolean;
  title: string;
  subtitle?: string;
  body?: string;
  action?: React.ReactNode;
  children?: React.ReactNode;
  /** Steps with a stated requirement carry the Done or Missing chip. */
  chip?: boolean;
}

function Step({ n, done, next, title, subtitle, body, action, children, chip = true }: StepProps) {
  const { t } = useI18n();
  return (
    <li
      className={`grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-3 rounded-xl px-3 py-3 transition-colors duration-300 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-x-4 ${
        next ? "bg-peach/50 ring-1 ring-brand/30" : ""
      }`}
    >
      <span
        aria-hidden="true"
        className={`grid size-8 place-items-center rounded-full text-sm font-semibold transition-colors duration-300 ${
          done
            ? "bg-emerald-100 text-emerald-800"
            : next
              ? "bg-brand-deep text-white"
              : "border border-line bg-white text-ink-warm"
        }`}
      >
        {done ? <CheckIcon className="size-4" /> : n}
      </span>
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h3 className={`font-semibold ${done ? "text-ink-warm" : "text-ink"}`}>{title}</h3>
          {next && (
            <span className="rounded-full bg-brand-deep px-2 py-0.5 text-xs font-semibold text-white">
              {t("owner.overview.setup.nextUp")}
            </span>
          )}
          {chip && <StateChip done={done} />}
        </div>
        {subtitle && <p className="text-sm font-medium text-brand-deep">{subtitle}</p>}
        {!done && body && <p className="text-sm text-ink-warm">{body}</p>}
        {children}
      </div>
      {action && <div className="col-start-2 sm:col-start-3 sm:row-start-1 sm:self-start">{action}</div>}
    </li>
  );
}

function GuidedSetup({
  restaurant: r,
  setup,
  error,
  onRetry,
  busy,
  onSubmit,
}: {
  restaurant: OwnerRestaurant;
  setup: Setup | null;
  error: MessageKey | null;
  onRetry: () => void;
  busy: boolean;
  onSubmit: () => void;
}) {
  const { t, href } = useI18n();
  const help = useId();
  const root = `/owner/restaurants/${r.id}`;

  if (!setup) {
    // Hours and tables are not known yet, or could not be read: say nothing about them rather than call them missing.
    return error ? (
      <section className={`${card} flex flex-wrap items-center gap-3 p-5`}>
        <p role="alert" className="flex-1 text-red-800">
          {t(error)}
        </p>
        <button type="button" onClick={onRetry} className={`${secondaryLinkClass} ${linkTarget}`}>
          {t("common.tryAgain")}
        </button>
      </section>
    ) : (
      <Skeleton lines={4} />
    );
  }

  const basic = basicDone(r);
  const flags = [basic, setup.hours, setup.table, false];
  const count = flags.filter(Boolean).length;
  const next = flags.indexOf(false);
  const ready = basic && setup.hours;
  const requirements = [
    ["phone", Boolean(r.phone)],
    ["address", Boolean(r.address.line)],
    ["province", Boolean(r.address.province)],
    ["cuisine", r.cuisines.length > 0],
  ] as const;

  const setUp = (name: string, path: string, primary: boolean) => (
    <Link
      href={href(`${root}${path}`)}
      className={`${primary ? primaryLinkClass : secondaryLinkClass} ${linkTarget} max-sm:w-full`}
    >
      <Named label={t("owner.overview.setup.action")} name={name} />
    </Link>
  );
  const status = r.status === "REJECTED" ? "REJECTED" : "DRAFT";

  return (
    <section style={enter(0)} className={`${card} ${enterClass} overflow-hidden`}>
      <div className="space-y-3 bg-peach/60 px-5 py-5 sm:px-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="font-editorial text-xl sm:text-2xl">{t("owner.overview.setup.title")}</h2>
          <p className="font-semibold text-brand-deep">{t("owner.overview.setup.progress", { done: count })}</p>
        </div>
        <div
          role="progressbar"
          aria-label={t("owner.overview.setup.progress", { done: count })}
          aria-valuemin={0}
          aria-valuemax={4}
          aria-valuenow={count}
          className="h-2.5 overflow-hidden rounded-full bg-white"
        >
          <div
            className="h-full rounded-full bg-brand transition-[width] duration-700 ease-(--ease-soft)"
            style={{ width: `${(count / 4) * 100}%` }}
          />
        </div>
        <p className="text-sm text-ink-warm">{t(`owner.overview.setup.lead.${status}`)}</p>
      </div>
      <ol className="space-y-1 p-2 sm:p-3">
        <Step
          n={1}
          done={basic}
          next={next === 0}
          title={t("owner.overview.setup.step.basic.title")}
          body={t("owner.overview.setup.step.basic.body")}
          action={!basic && setUp(t("owner.overview.setup.step.basic.title"), "/profile", next === 0)}
        >
          <dl className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-sm">
            {requirements.map(([item, done]) => (
              <div key={item} className="flex items-center gap-1.5">
                <dt className={done ? "text-ink-warm" : "text-ink"}>{t(`owner.overview.item.${item}`)}</dt>
                <dd className={`text-xs font-semibold ${done ? "text-emerald-800" : "text-amber-900"}`}>
                  {t(done ? "owner.overview.done" : "owner.overview.missing")}
                </dd>
              </div>
            ))}
          </dl>
        </Step>
        <Step
          n={2}
          done={setup.hours}
          next={next === 1}
          title={t("owner.overview.item.hours")}
          body={t("owner.overview.setup.step.hours.body")}
          action={!setup.hours && setUp(t("owner.overview.item.hours"), "/hours", next === 1)}
        />
        <Step
          n={3}
          done={setup.table}
          next={next === 2}
          title={t("owner.overview.item.table")}
          subtitle={t("owner.overview.setup.step.tables.subtitle")}
          body={t("owner.overview.setup.step.tables.body")}
          action={!setup.table && setUp(t("owner.overview.item.table"), "/tables", next === 2)}
        />
        <Step
          n={4}
          done={false}
          next={next === 3}
          chip={false}
          title={t("owner.overview.submit")}
          body={t("owner.overview.setup.step.submit.body")}
          action={
            // Not `disabled` and not `aria-disabled`: the button still answers, so an incomplete listing gets the
            // server's own explanation. The muted look and the description say what is missing.
            <button
              type="button"
              onClick={onSubmit}
              aria-describedby={ready && setup.table ? undefined : help}
              aria-busy={busy || undefined}
              data-incomplete={ready ? undefined : ""}
              className={`${primaryButtonClass} ${linkTarget} max-sm:w-full data-incomplete:border data-incomplete:border-line data-incomplete:bg-cream data-incomplete:text-ink-warm data-incomplete:shadow-none data-incomplete:hover:bg-peach data-incomplete:hover:shadow-none`}
            >
              {busy ? t("owner.overview.submitting") : t("owner.overview.submit")}
            </button>
          }
        >
          {!(ready && setup.table) && (
            <p
              id={help}
              className={`flex items-start gap-1.5 text-sm ${ready ? "font-medium text-amber-900" : "text-ink-warm"}`}
            >
              {ready && <AlertIcon className="mt-0.5 size-4 shrink-0" />}
              {t(ready ? "owner.overview.setup.noTableWarning" : "owner.overview.setup.submitHelp")}
            </p>
          )}
        </Step>
      </ol>
    </section>
  );
}

/** Submitted: nothing more to send. Only what would stop bookings later is pointed out. */
function InReview({ restaurant: r, setup }: { restaurant: OwnerRestaurant; setup: Setup | null }) {
  const { t, href } = useI18n();
  return (
    <section style={enter(0)} className={`${card} ${enterClass} flex gap-4 p-5 sm:p-6`}>
      <span
        aria-hidden="true"
        className="grid size-10 shrink-0 place-items-center rounded-full bg-sky-50 text-sky-900 motion-safe:animate-pulse"
      >
        <ClockIcon className="size-5" />
      </span>
      <div className="min-w-0 space-y-2">
        <h2 className="font-editorial text-xl">{t("owner.overview.review.title")}</h2>
        <p className="text-ink-warm">{t("owner.overview.review.body")}</p>
        {setup && !setup.table && (
          <p className="flex flex-wrap items-center gap-x-2 text-sm font-medium text-amber-900">
            <AlertIcon className="size-4 shrink-0" />
            {t("owner.overview.setup.noTableWarning")}
            <Link href={href(`/owner/restaurants/${r.id}/tables`)} className="underline underline-offset-4">
              <Named label={t("owner.overview.setup.action")} name={t("owner.overview.item.table")} />
            </Link>
          </p>
        )}
      </div>
    </section>
  );
}

/** Published but unable to take bookings yet: a short, quiet reminder instead of the whole checklist. */
function Attention({ restaurant: r, setup }: { restaurant: OwnerRestaurant; setup: Setup | null }) {
  const { t, href } = useI18n();
  if (!setup || (setup.hours && setup.table)) return null;
  const missing = [
    ...(setup.hours ? [] : [["hours", "/hours"] as const]),
    ...(setup.table ? [] : [["table", "/tables"] as const]),
  ];
  return (
    <section className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-amber-900">
      <h2 className="flex items-center gap-2 font-semibold">
        <AlertIcon className="size-5 shrink-0" />
        {t("owner.overview.bookingRequired")}
      </h2>
      <ul className="mt-2 space-y-1">
        {missing.map(([item, path]) => (
          <li key={item}>
            <Link
              href={href(`/owner/restaurants/${r.id}${path}`)}
              className={`inline-flex items-center font-medium underline underline-offset-4 ${linkTarget}`}
            >
              {t(`owner.overview.item.${item}`)}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Today({ restaurant: r }: { restaurant: OwnerRestaurant }) {
  const { t, locale, href } = useI18n();
  const today = useResource(async () => {
    const date = todayIn(r.timeZone);
    const [figures, confirmed] = await Promise.all([
      getAnalytics(r.id, date, date),
      listRestaurantReservations(r.id, { from: date, to: date, status: "CONFIRMED" }),
    ]);
    return { date, figures, confirmed: confirmed.items };
  }, r.id);

  if (!today.data) {
    return today.error ? (
      <section className={`${card} flex flex-wrap items-center gap-3 p-5`}>
        <p role="alert" className="flex-1 text-red-800">
          {t(today.error)}
        </p>
        <button type="button" onClick={today.reload} className={`${secondaryLinkClass} ${linkTarget}`}>
          {t("common.tryAgain")}
        </button>
      </section>
    ) : (
      <Skeleton lines={2} />
    );
  }

  const { date, figures, confirmed } = today.data;
  // Cancelled and missed bookings don't count, the same basis as the guest figure.
  const active = figures.byStatus.CONFIRMED.reservations + figures.byStatus.COMPLETED.reservations;
  const stats = [
    [CalendarIcon, t("owner.overview.todayReservations", { count: active })],
    [UsersIcon, t("owner.overview.todayCovers", { count: figures.totals.covers })],
    [CheckIcon, t("owner.overview.todayConfirmed", { count: figures.byStatus.CONFIRMED.reservations })],
  ] as const;

  return (
    <section style={enter(1)} className={`${card} ${enterClass} space-y-4 p-5 sm:p-6`}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 className="flex items-center gap-2 font-editorial text-xl">
          <CalendarIcon className="size-5 text-brand" />
          {t("owner.overview.today", { date: formatDate(date, locale) })}
        </h2>
        <Link
          href={href(`/owner/restaurants/${r.id}/reservations`)}
          className={`inline-flex items-center font-medium text-brand-deep underline decoration-brand-deep/40 underline-offset-4 hover:decoration-brand-deep ${linkTarget}`}
        >
          {t("owner.overview.seeReservations")}
        </Link>
      </div>
      <ul className="grid gap-2 sm:grid-cols-3 sm:gap-3">
        {stats.map(([Icon, text]) => (
          <li
            key={text}
            className="flex min-w-0 items-center gap-3 rounded-xl bg-peach/60 px-3.5 py-3 sm:flex-col sm:items-start sm:gap-2"
          >
            <span
              aria-hidden="true"
              className="grid size-9 shrink-0 place-items-center rounded-full bg-white text-brand-deep"
            >
              <Icon className="size-[1.125rem]" />
            </span>
            <span className="min-w-0 text-lg font-semibold break-words tabular-nums">{text}</span>
          </li>
        ))}
      </ul>
      {confirmed.length === 0 ? (
        <p className="flex items-center gap-3 rounded-xl bg-cream px-4 py-3 text-sm text-ink-warm">
          <CalendarIcon className="size-5 shrink-0 text-brand" />
          {t(r.status === "APPROVED" ? "owner.overview.noneToday" : "owner.overview.draftToday")}
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {confirmed.map((x) => (
            <li key={x.id} className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-baseline gap-x-3 py-2.5">
              <span className="font-semibold tabular-nums">{formatTime(x.startsAt, r.timeZone)}</span>
              <span className="min-w-0">
                <span className="block font-medium break-words">{x.guest.name}</span>
                <span className="block text-sm text-ink-warm">
                  {t("booking.people", { count: x.partySize })} ·{" "}
                  {t("owner.reservations.table", { label: x.table.label })}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** A small customer-style listing built from the restaurant's own data and its cover photo. */
function Preview({ restaurant: r }: { restaurant: OwnerRestaurant }) {
  const { t, locale, href } = useI18n();
  const images = useResource(() => listImages(r.id), r.id);
  const cover = images.data?.find((x) => x.cover) ?? images.data?.[0];
  const province = r.address.province && t(provinceKey(r.address.province.code));
  const place = [r.address.locality, province].filter((x, i, all) => x && all.indexOf(x) === i).join(", ");

  return (
    <section style={enter(2)} className={`${card} ${enterClass} space-y-4 p-5`}>
      <h2 className="font-editorial text-lg">{t("owner.overview.preview.title")}</h2>
      <article className="overflow-hidden rounded-xl border border-line transition-shadow duration-300 hover:shadow-lift">
        <div className="aspect-[3/2] w-full bg-cream md:aspect-[16/6] lg:aspect-[3/2]">
          {cover ? (
            // Served by the API at its stored size, as on the public listing.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cover.url} alt={cover.altText} className="size-full object-cover" />
          ) : images.loading && !images.error ? (
            <div aria-hidden="true" className="size-full bg-cream motion-safe:animate-pulse" />
          ) : (
            <div className="flex size-full flex-col items-center justify-center gap-2 bg-linear-to-br from-peach to-coral px-4 text-center text-sm font-medium text-ink">
              <PlateIcon className="size-9 text-brand-deep" />
              {t("owner.overview.preview.noCover")}
            </div>
          )}
        </div>
        <div className="space-y-2 p-4">
          <p className="font-semibold break-words">
            <span className="sr-only">{t("owner.overview.preview.label")}: </span>
            {r.name}
          </p>
          <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
            {r.cuisines.length > 0 ? (
              r.cuisines.map((c) => (
                <span key={c.id} className="rounded-full bg-peach px-2.5 py-0.5 text-brand-deep">
                  {cuisineName(c, locale)}
                </span>
              ))
            ) : (
              <span className="font-normal text-ink-warm">{t("owner.overview.preview.noCuisine")}</span>
            )}
          </div>
          <p className="flex items-center gap-1.5 text-sm text-ink-warm">
            <MapPinIcon className="size-4 shrink-0 text-brand" />
            {place || t("owner.overview.preview.noLocation")}
            {r.priceLevel ? (
              <span className="ms-auto ps-2 font-medium text-ink">
                <PriceLevel level={r.priceLevel} t={t} />
              </span>
            ) : null}
          </p>
        </div>
      </article>
      {r.status !== "APPROVED" && <p className="text-sm text-ink-warm">{t("owner.overview.preview.caption")}</p>}
      <div className="flex items-start gap-3 rounded-xl bg-cream p-3 text-sm text-ink-warm">
        <ImageIcon className="mt-0.5 size-5 shrink-0 text-brand" />
        <div className="min-w-0 space-y-2">
          <p>{t("owner.overview.preview.tip")}</p>
          <Link
            href={href(`/owner/restaurants/${r.id}/photos`)}
            className={`inline-flex items-center font-semibold text-brand-deep underline decoration-brand-deep/40 underline-offset-4 hover:decoration-brand-deep ${linkTarget}`}
          >
            {t("owner.overview.preview.addPhotos")}
          </Link>
        </div>
      </div>
    </section>
  );
}
