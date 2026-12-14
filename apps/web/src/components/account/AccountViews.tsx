"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { ProfileForm } from "@/components/auth/ProfileForm";
import { RequireRole } from "@/components/auth/RequireRole";
import { ReservationItem } from "@/components/reservations/ReservationList";
import { cardClass, textLinkClass } from "@/components/ui/styles";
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
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="font-serif text-3xl tracking-tight">{t("account.title")}</h1>
      <dl className={`${cardClass} mt-6 grid gap-4 sm:grid-cols-2`}>
        <div>
          <dt className="text-sm text-stone-600">{t("account.email")}</dt>
          <dd className="mt-1 font-medium break-all" data-testid="account-email">
            {user.email}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-stone-600">{t("account.type")}</dt>
          <dd className="mt-1 font-medium">{t(`account.roleName.${user.role}`)}</dd>
        </div>
      </dl>
      <p className="mt-6 flex flex-wrap gap-4">
        <Link href={href("/account/profile")} className={textLinkClass}>
          {t("account.editProfile")}
        </Link>
        {user.role === "CUSTOMER" && (
          <Link href={href("/account/reservations")} className={textLinkClass}>
            {t("account.allReservations")}
          </Link>
        )}
      </p>
      {user.role === "CUSTOMER" && <NextReservations />}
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
    <section aria-labelledby={headingId} className="mt-8">
      <h2 id={headingId} className="text-lg font-semibold">
        {t("account.nextReservations")}
      </h2>
      {items === null ? (
        <p aria-busy="true">{t("common.loading")}</p>
      ) : items.length === 0 ? (
        <p className="mt-2 text-stone-600">{t("reservations.emptyUpcoming")}</p>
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

export function OwnerView() {
  return (
    <RequireRole roles={["RESTAURANT_OWNER"]}>
      <Placeholder kind="owner" />
    </RequireRole>
  );
}

export function AdminView() {
  return (
    <RequireRole roles={["ADMIN"]}>
      <Placeholder kind="admin" />
    </RequireRole>
  );
}

/** Phases 6 and 7 build these areas (SPEC-004 §9.1 #14). */
function Placeholder({ kind }: { kind: "owner" | "admin" }) {
  const { user } = useAuth();
  const { t } = useI18n();
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
      <h1 className="font-serif text-3xl tracking-tight">{t(`${kind}.title`)}</h1>
      <p className="mt-2 text-stone-600">{t("account.signedInAs", { name: user?.displayName ?? "" })}</p>
      <div className="mt-8 rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center">
        <p className="font-medium">{t(`${kind}.empty`)}</p>
        {kind === "owner" && <p className="mt-1 text-sm text-stone-600">{t("owner.unavailable")}</p>}
      </div>
    </div>
  );
}
