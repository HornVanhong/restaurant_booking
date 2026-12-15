"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { ProfileForm } from "@/components/auth/ProfileForm";
import { RequireRole } from "@/components/auth/RequireRole";
import { ReservationItem } from "@/components/reservations/ReservationList";
import { cardClass, emptyClass, primaryLinkClass, secondaryLinkClass } from "@/components/ui/styles";
import { listMyReservations } from "@/lib/api/booking";
import type { Reservation } from "@/lib/api/types";
import { useI18n } from "@/lib/i18n/I18nProvider";

export function AccountView() {
  return (
    <RequireRole>
      <AccountContent />
    </RequireRole>
  );
}

function AccountContent() {
  const { user } = useAuth();
  const { t, href } = useI18n();
  if (!user) return null;
  const customer = user.role === "CUSTOMER";
  return (
    <div className={`mx-auto w-full px-4 py-10 sm:px-6 ${customer ? "max-w-5xl" : "max-w-3xl"}`}>
      <h1 className="font-serif text-3xl tracking-tight sm:text-4xl">{t("account.title")}</h1>
      <div className={`mt-6 grid items-start gap-8 ${customer ? "lg:grid-cols-[19rem_minmax(0,1fr)]" : ""}`}>
        <div className={`${cardClass} text-center`}>
          <span
            aria-hidden="true"
            className="mx-auto flex size-20 items-center justify-center rounded-full bg-linear-to-br from-orange-700 to-orange-900 font-serif text-3xl text-white"
          >
            {[...user.displayName.trim()][0]?.toUpperCase()}
          </span>
          <p className="mt-3 font-serif text-2xl tracking-tight break-words">{user.displayName}</p>
          <dl className="mt-4 space-y-3 border-t border-stone-100 pt-4 text-left">
            <div>
              <dt className="text-sm text-stone-600">{t("account.email")}</dt>
              <dd className="mt-0.5 font-medium break-all" data-testid="account-email">
                {user.email}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-stone-600">{t("account.type")}</dt>
              <dd className="mt-0.5 font-medium">{t(`account.roleName.${user.role}`)}</dd>
            </div>
          </dl>
          <p className="mt-5 flex flex-col gap-2">
            {customer && (
              <Link href={href("/account/reservations")} className={primaryLinkClass}>
                {t("account.allReservations")}
              </Link>
            )}
            <Link href={href("/account/profile")} className={secondaryLinkClass}>
              {t("account.editProfile")}
            </Link>
          </p>
        </div>
        {customer && <NextReservations />}
      </div>
    </div>
  );
}

function NextReservations() {
  const { t } = useI18n();
  const headingId = useId();
  const [items, setItems] = useState<Reservation[] | null>(null);
  useEffect(() => {
    let stale = false;
    listMyReservations("upcoming", 0, 3)
      .then((page) => !stale && setItems(page.items))
      // The overview stays useful without this block; the full list page reports errors.
      .catch(() => !stale && setItems([]));
    return () => {
      stale = true;
    };
  }, []);
  return (
    <section aria-labelledby={headingId} className="min-w-0">
      <h2 id={headingId} className="font-serif text-2xl tracking-tight">
        {t("account.nextReservations")}
      </h2>
      {items === null ? (
        <p aria-busy="true">{t("common.loading")}</p>
      ) : items.length === 0 ? (
        <p className={`${emptyClass} mt-3 text-stone-600`}>{t("reservations.emptyUpcoming")}</p>
      ) : (
        <ul className="mt-3 space-y-4">
          {items.map((r) => (
            <ReservationItem key={r.id} reservation={r} />
          ))}
        </ul>
      )}
    </section>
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
      <h1 className="font-serif text-3xl tracking-tight">{t("profile.title")}</h1>
      <div className={`${cardClass} mt-6`}>
        <ProfileForm user={user} />
      </div>
    </div>
  );
}
