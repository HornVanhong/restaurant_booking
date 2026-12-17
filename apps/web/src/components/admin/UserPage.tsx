"use client";

import Link from "next/link";
import { useParams } from "next/navigation";

import { useAuth } from "@/components/auth/AuthProvider";
import { Loaded } from "@/components/owner/Loaded";
import { Notice, useNotice } from "@/components/owner/Notice";
import { RestaurantStatusBadge } from "@/components/owner/RestaurantStatusBadge";
import { useResource } from "@/components/owner/useResource";
import { cardClass, textLinkClass } from "@/components/ui/styles";
import { getUser } from "@/lib/api/admin";
import { formatDate, localDateIn } from "@/lib/i18n/format";
import { useI18n } from "@/lib/i18n/I18nProvider";

import { AccountActions } from "./AccountActions";
import { AccountStatusBadge } from "./AccountStatusBadge";
import { AdminHeader } from "./ui";

export function UserPage() {
  const { id } = useParams<{ id: string }>();
  return <Account key={id} id={id} />;
}

function Account({ id }: { id: string }) {
  const { t, href, locale } = useI18n();
  const { user: me } = useAuth();
  const resource = useResource(() => getUser(id), id);
  const { notice, succeed, fail } = useNotice();
  return (
    <>
      <p className="text-sm">
        <Link href={href("/admin/users")} className={textLinkClass}>
          {t("admin.users.back")}
        </Link>
      </p>
      <Loaded resource={resource}>
        {(account) => (
          <>
            <AdminHeader
              title={account.displayName}
              crumbs={[{ label: t("admin.nav.users"), href: href("/admin/users") }]}
              actions={<AccountStatusBadge status={account.status} />}
            />
            <Notice notice={notice} />
            <dl className={`${cardClass} grid gap-3 sm:grid-cols-2`}>
              <Row name={t("account.email")} value={account.email} />
              <Row name={t("account.type")} value={t(`account.roleName.${account.role}`)} />
              <Row name={t("admin.review.phone")} value={account.phone ?? t("common.notProvided")} />
              <Row name={t("admin.users.language")} value={t(`nav.switchTo.${account.preferredLocale}`)} />
              <Row
                name={t("admin.users.registered")}
                value={formatDate(localDateIn(account.createdAt, "Asia/Phnom_Penh"), locale)}
              />
              {account.role === "CUSTOMER" && (
                <Row name={t("admin.users.upcoming")} value={String(account.upcomingReservations)} />
              )}
            </dl>
            {account.role === "RESTAURANT_OWNER" && (
              <section className={cardClass}>
                <h2 className="text-lg font-semibold">{t("admin.users.restaurants")}</h2>
                <p className="mt-2 text-sm text-amber-900">{t("admin.users.ownerWarning")}</p>
                {account.restaurants.length === 0 ? (
                  <p className="mt-2">{t("admin.users.noRestaurants")}</p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {account.restaurants.map((r) => (
                      <li key={r.id} className="flex flex-wrap items-center justify-between gap-2">
                        <Link href={href(`/admin/restaurants/${r.id}`)} className={`${textLinkClass} break-words`}>
                          {r.name}
                        </Link>
                        <RestaurantStatusBadge status={r.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}
            <AccountActions
              user={account}
              own={me?.id === account.id}
              onChanged={(updated, message) => {
                resource.setData(updated);
                succeed(message, { focus: true });
              }}
              onStale={() => {
                fail("admin.changed", { focus: true });
                resource.reload();
              }}
              onOwnerInUse={() => {
                fail("admin.users.deleteOwnerInUse", { focus: true });
                resource.reload();
              }}
            />
            <p className="text-sm">
              <Link href={href(`/admin/audit?actorId=${account.id}`)} className={textLinkClass}>
                {t("admin.users.auditLog")}
              </Link>
            </p>
          </>
        )}
      </Loaded>
    </>
  );
}

function Row({ name, value }: { name: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-stone-600">{name}</dt>
      <dd className="font-medium break-words">{value}</dd>
    </div>
  );
}
