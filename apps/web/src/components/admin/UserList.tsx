"use client";

import Link from "next/link";
import { useState } from "react";

import { Loaded } from "@/components/owner/Loaded";
import { PageTitle } from "@/components/owner/ui";
import { useResource } from "@/components/owner/useResource";
import { Button } from "@/components/ui/Button";
import { Field, SelectField } from "@/components/ui/Field";
import { cardClass, primaryLinkClass, textLinkClass } from "@/components/ui/styles";
import { listUsers, type AccountStatus } from "@/lib/api/admin";
import type { Role } from "@/lib/auth/types";
import { useI18n } from "@/lib/i18n/I18nProvider";

import { AccountStatusBadge } from "./AccountStatusBadge";
import { Pager } from "./Pager";

const ROLES: Role[] = ["CUSTOMER", "RESTAURANT_OWNER", "ADMIN"];
const STATUSES: AccountStatus[] = ["ACTIVE", "SUSPENDED", "DELETED"];

export function UserList() {
  const { t, href } = useI18n();
  const [filter, setFilter] = useState({ q: "", role: "" as Role | "", status: "" as AccountStatus | "", page: 0 });
  const [search, setSearch] = useState("");
  const list = useResource(() => listUsers(filter), JSON.stringify(filter));
  const set = (change: Partial<typeof filter>) => setFilter((f) => ({ ...f, page: 0, ...change }));
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle>{t("admin.nav.users")}</PageTitle>
        <Link href={href("/admin/users/new")} className={primaryLinkClass}>
          {t("admin.users.create")}
        </Link>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          set({ q: search.trim() });
        }}
        className="flex flex-wrap items-end gap-3"
      >
        <Field
          label={t("admin.users.search")}
          type="search"
          maxLength={100}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <SelectField
          label={t("admin.users.role")}
          value={filter.role}
          onChange={(e) => set({ role: e.target.value as Role | "" })}
        >
          <option value="">{t("admin.users.allRoles")}</option>
          {ROLES.map((role) => (
            <option key={role} value={role}>
              {t(`account.roleName.${role}`)}
            </option>
          ))}
        </SelectField>
        <SelectField
          label={t("admin.users.status")}
          value={filter.status}
          onChange={(e) => set({ status: e.target.value as AccountStatus | "" })}
        >
          <option value="">{t("admin.users.allStatuses")}</option>
          {STATUSES.map((status) => (
            <option key={status} value={status}>
              {t(`admin.users.statusName.${status}`)}
            </option>
          ))}
        </SelectField>
        <Button type="submit" variant="secondary">
          {t("admin.users.find")}
        </Button>
      </form>
      <Loaded resource={list}>
        {(page) => (
          <>
            <p role="status" className="text-sm text-stone-600">
              {page.items.length === 0 ? t("admin.users.none") : t("admin.users.count", { count: page.totalElements })}
            </p>
            <ul className="grid gap-3 md:grid-cols-2">
              {page.items.map((user) => (
                <li key={user.id} className={`${cardClass} space-y-1`}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <Link href={href(`/admin/users/${user.id}`)} className={`${textLinkClass} break-words`}>
                      {user.displayName}
                    </Link>
                    <AccountStatusBadge status={user.status} />
                  </div>
                  <p className="text-sm break-all">{user.email}</p>
                  <p className="text-sm text-stone-600">{t(`account.roleName.${user.role}`)}</p>
                </li>
              ))}
            </ul>
            <Pager page={page.page} totalPages={page.totalPages} go={(next) => setFilter((f) => ({ ...f, page: next }))} />
          </>
        )}
      </Loaded>
    </>
  );
}
