"use client";

import { Tabs } from "@heroui/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { ProfileForm } from "@/components/auth/ProfileForm";
import { RequireRole } from "@/components/auth/RequireRole";
import { ArrowIcon, CalendarIcon, PlateIcon, UserIcon } from "@/components/icons";
import { LoadingCards, PAST_LIMIT, Summary, SummaryCards, Welcome } from "@/components/reservations/ReservationList";
import { ReservationItem } from "@/components/reservations/ReservationCard";
import { cardClass } from "@/components/ui/styles";
import { listMyReservations } from "@/lib/api/booking";
import { errorMessageKey } from "@/lib/api/errorMessages";
import type { Reservation } from "@/lib/api/types";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { MessageKey } from "@/lib/i18n/translate";

export function AccountView() {
  return (
    <RequireRole>
      <AccountContent />
    </RequireRole>
  );
}

function AccountContent() {
  const { user } = useAuth();
  const { t } = useI18n();
  if (!user) return null;
  const customer = user.role === "CUSTOMER";
  return (
    <>
      <div className="border-b border-stone-800/40 bg-[radial-gradient(48rem_22rem_at_100%_0%,rgb(198_93_53/0.34),transparent_70%),linear-gradient(135deg,#24211e_0%,#342822_100%)] text-white">
        <header className={`motion-enter mx-auto flex w-full items-center gap-4 px-4 py-8 sm:px-6 sm:py-10 ${customer ? "max-w-[75rem]" : "max-w-xl"}`}>
          <span
            aria-hidden="true"
            className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-peach ring-1 ring-white/20"
          >
            <UserIcon className="size-8" />
          </span>
          <div className="min-w-0">
            <h1 className="font-editorial text-3xl tracking-tight text-white sm:text-4xl">{t("account.heading")}</h1>
            <p className="mt-1 text-stone-300">{t("account.description")}</p>
          </div>
        </header>
      </div>
      <div className={`mx-auto w-full px-4 py-8 sm:px-6 sm:py-10 ${customer ? "max-w-[75rem]" : "max-w-xl"}`}>
        <div className={`grid items-start gap-6 lg:gap-8 ${customer ? "lg:grid-cols-[17.5rem_minmax(0,1fr)]" : ""}`}>
          <aside className="motion-pop space-y-4 lg:sticky lg:top-24">
            <ProfileCard />
            <AccountNav customer={customer} />
          </aside>
          {customer && <DiningExperiences />}
        </div>
      </div>
    </>
  );
}

/** Compact: the initial, the name, the email and the account type. Nothing else about the account is shown. */
function ProfileCard() {
  const { user } = useAuth();
  const { t, href } = useI18n();
  if (!user) return null;
  return (
    <section className={`${cardClass} relative overflow-hidden`}>
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-16 bg-linear-to-br from-orange-100 via-orange-50 to-white" />
      <div className="relative flex items-center gap-4 pt-4">
        <span
          aria-hidden="true"
          className="flex size-16 shrink-0 items-center justify-center rounded-full bg-orange-700 font-display text-2xl text-white shadow-md ring-4 ring-white"
        >
          {[...user.displayName.trim()][0]?.toUpperCase()}
        </span>
        <div className="min-w-0 pt-5">
          <p className="font-display text-xl leading-tight tracking-tight break-words">{user.displayName}</p>
          <p className="mt-1.5 inline-block rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-stone-700">
            {t(`account.roleName.${user.role}`)}
          </p>
        </div>
      </div>
      <p className="mt-4 text-sm text-stone-600">{t("account.email")}</p>
      <p className="mt-0.5 font-medium break-all" data-testid="account-email">
        {user.email}
      </p>
      <Link
        href={href("/account/profile")}
        className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-full border border-stone-300 bg-white px-5 text-sm font-semibold text-stone-900 transition duration-300 ease-(--ease-soft) hover:border-orange-300 hover:bg-orange-50"
      >
        {t("account.editProfile")}
      </Link>
    </section>
  );
}

/** Only the pages that exist: this overview, the customer's reservations and the profile form. */
function AccountNav({ customer }: { customer: boolean }) {
  const { t, href } = useI18n();
  const items: { to: string; label: MessageKey; Icon: typeof UserIcon; current: boolean }[] = [
    { to: "/account", label: "account.nav.overview" as MessageKey, Icon: PlateIcon, current: true },
    ...(customer ? [{ to: "/account/reservations", label: "account.nav.reservations" as MessageKey, Icon: CalendarIcon, current: false }] : []),
    { to: "/account/profile", label: "account.nav.profile" as MessageKey, Icon: UserIcon, current: false },
  ];
  return (
    <nav aria-label={t("account.navLabel")} className="rounded-2xl border border-stone-200/90 bg-white p-1.5 shadow-card">
      <ul className="space-y-0.5">
        {items.map(({ to, label, Icon, current }) => (
          <li key={to}>
            <Link
              href={href(to)}
              aria-current={current ? "page" : undefined}
              className="group/nav flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-stone-700 transition-colors duration-200 hover:bg-stone-100 aria-[current=page]:bg-orange-50 aria-[current=page]:text-orange-800"
            >
              <Icon className="size-5 shrink-0 text-stone-500 transition-colors group-hover/nav:text-orange-700 group-aria-[current=page]/nav:text-orange-700" />
              {t(label)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

const TABS = ["upcoming", "past", "cancelled"] as const;
type Tab = (typeof TABS)[number];
const SHOWN = 3;

/**
 * Summary and the next few bookings of each kind, read from the customer's own reservations. The full lists, with
 * paging and search, are on the reservations page; "view all" goes there.
 */
function DiningExperiences() {
  const { t, href } = useI18n();
  const [tab, setTab] = useState<Tab>("upcoming");
  const [reloads, setReloads] = useState(0);
  const [notice, setNotice] = useState<{ message: MessageKey; kind: "done" | "stale" } | null>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);
  const [loaded, setLoaded] = useState<{
    reloads: number;
    upcoming?: Reservation[];
    summary?: Summary;
    error?: MessageKey;
  } | null>(null);

  useEffect(() => {
    let stale = false;
    Promise.all([listMyReservations("upcoming", 0, SHOWN), listMyReservations("past", 0, PAST_LIMIT)])
      .then(
        ([upcoming, past]) =>
          !stale &&
          setLoaded({ reloads, upcoming: upcoming.items, summary: { upcoming: upcoming.totalElements, past } }),
      )
      .catch((err: unknown) => !stale && setLoaded({ reloads, error: errorMessageKey(err) }));
    return () => {
      stale = true;
    };
  }, [reloads]);
  useEffect(() => {
    if (notice) noticeRef.current?.focus();
  }, [notice]);

  const data = loaded?.reloads === reloads ? loaded : null;
  const past = data?.summary?.past.items ?? [];
  const lists: Record<Tab, Reservation[]> = {
    upcoming: data?.upcoming ?? [],
    past,
    cancelled: past.filter((r) => r.status === "CANCELLED"),
  };
  const totals: Record<Tab, number> = {
    upcoming: data?.summary?.upcoming ?? 0,
    past: data?.summary?.past.totalElements ?? 0,
    cancelled: lists.cancelled.length,
  };
  const items = lists[tab].slice(0, SHOWN);
  const refresh = () => setReloads((n) => n + 1);

  return (
    <div className="min-w-0 space-y-8">
      {!data?.error && <SummaryCards totals={data?.summary} />}
      <section aria-labelledby="experiences-title" className="min-w-0">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div>
            <h2 id="experiences-title" className="font-display text-2xl tracking-tight sm:text-3xl">
              {t("account.experiences.title")}
            </h2>
            <p className="mt-1 text-stone-600">{t("account.experiences.subtitle")}</p>
          </div>
          <Link
            href={href("/account/reservations")}
            className="group/all inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold text-orange-800 transition-colors hover:bg-orange-50"
          >
            {t("account.allReservations")}
            <ArrowIcon className="size-4 transition-transform duration-300 group-hover/all:translate-x-1" />
          </Link>
        </div>

        {/* HeroUI Tabs (CHORE-035): real tab semantics, arrow-key navigation, one tab panel for the selected list. */}
        <Tabs selectedKey={tab} onSelectionChange={(key) => setTab(key as Tab)} className="mt-5">
          <Tabs.ListContainer>
            <Tabs.List aria-label={t("reservations.tabs")}>
              {TABS.map((id) => (
                <Tabs.Tab key={id} id={id}>
                  {t(id === "cancelled" ? "reservations.cancelledTab" : `reservations.${id}`)}
                  <Tabs.Indicator />
                </Tabs.Tab>
              ))}
            </Tabs.List>
          </Tabs.ListContainer>
          <Tabs.Panel id={tab} className="pt-5">
        {notice && (
          <p
            ref={noticeRef}
            tabIndex={-1}
            role="status"
            className={`motion-pop mb-5 rounded-2xl border px-4 py-3 text-sm font-medium outline-offset-4 ${
              notice.kind === "done"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-amber-200 bg-amber-50 text-amber-900"
            }`}
          >
            {t(notice.message)}
          </p>
        )}

        <div>
          {data?.error ? (
            <div role="alert" className="rounded-3xl border border-red-200 bg-red-50 p-6 text-red-900">
              <p className="font-medium">{t(data.error)}</p>
              <button
                type="button"
                onClick={refresh}
                className="mt-4 inline-flex min-h-10 items-center rounded-full border border-red-300 bg-white px-5 text-sm font-semibold text-red-800 transition hover:bg-red-100"
              >
                {t("reservations.retry")}
              </button>
            </div>
          ) : !data ? (
            <LoadingCards />
          ) : items.length === 0 ? (
            tab === "upcoming" ? (
              <Welcome text="account.experiences.welcomeText" />
            ) : (
              <p className="rounded-3xl border border-dashed border-stone-300 bg-white px-6 py-10 text-center text-stone-700">
                {t(tab === "past" ? "reservations.emptyPast" : "reservations.emptyCancelled")}
              </p>
            )
          ) : (
            <>
              {/* Keyed by tab, so the cards settle in again when the tab changes. */}
              <ul key={tab} className="space-y-4">
                {items.map((r, index) => (
                  <ReservationItem
                    key={r.id}
                    reservation={r}
                    index={index}
                    onCancelled={() => {
                      setNotice({ message: "reservations.cancelled", kind: "done" });
                      refresh();
                    }}
                    onStale={(message) => {
                      setNotice({ message, kind: "stale" });
                      refresh();
                    }}
                  />
                ))}
              </ul>
              {totals[tab] > SHOWN && (
                <p className="mt-5 text-center">
                  <Link
                    href={href(`/account/reservations?scope=${tab}`)}
                    className="font-medium text-orange-800 underline underline-offset-4 hover:no-underline"
                  >
                    {t("account.experiences.viewAll")} ({totals[tab]})
                  </Link>
                </p>
              )}
            </>
          )}
        </div>
          </Tabs.Panel>
        </Tabs>
      </section>
    </div>
  );
}

export function ProfileView() {
  return (
    <RequireRole>
      <ProfileContent />
    </RequireRole>
  );
}

function ProfileContent() {
  const { user } = useAuth();
  const { t } = useI18n();
  if (!user) return null;
  return (
    <div className="mx-auto w-full max-w-xl px-4 py-10 sm:px-6">
      <h1 className="font-display text-3xl tracking-tight">{t("profile.title")}</h1>
      <div className={`${cardClass} mt-6`}>
        <ProfileForm user={user} />
      </div>
    </div>
  );
}
