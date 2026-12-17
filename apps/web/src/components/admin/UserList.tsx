"use client";

import Link from "next/link";
import { useState } from "react";

import { SearchIcon, UsersIcon } from "@/components/icons";
import { useResource } from "@/components/owner/useResource";
import { Field, SelectField } from "@/components/ui/Field";
import { listUsers, type AccountStatus } from "@/lib/api/admin";
import type { Role } from "@/lib/auth/types";
import { formatDateShort, localDateIn } from "@/lib/i18n/format";
import { useI18n } from "@/lib/i18n/I18nProvider";

import { AccountStatusBadge } from "./AccountStatusBadge";
import { Pager } from "./Pager";
import {
  AdminHeader,
  AdminLoaded,
  adminPrimaryClass,
  Avatar,
  Cell,
  EmptyState,
  ListCount,
  ListHead,
  Row,
  Rows,
  toolbarClass,
  toolbarSubmitClass,
} from "./ui";

const COLUMNS = "md:grid-cols-[minmax(0,1.8fr)_minmax(0,2fr)_minmax(0,1.1fr)_minmax(7.5rem,1fr)_minmax(0,1fr)]";

const ROLES: Role[] = ["CUSTOMER", "RESTAURANT_OWNER", "ADMIN"];
const STATUSES: AccountStatus[] = ["ACTIVE", "SUSPENDED", "DELETED"];

export function UserList() {
  const { t, href, locale } = useI18n();
  const [filter, setFilter] = useState({ q: "", role: "" as Role | "", status: "" as AccountStatus | "", page: 0 });
  const [search, setSearch] = useState("");
  const list = useResource(() => listUsers(filter), JSON.stringify(filter));
  const set = (change: Partial<typeof filter>) => setFilter((f) => ({ ...f, page: 0, ...change }));
  return (
    <>
      <AdminHeader
        title={t("admin.nav.users")}
        description={t("admin.users.subtitle")}
        actions={
          <Link href={href("/admin/users/new")} className={adminPrimaryClass}>
            {t("admin.users.create")}
          </Link>
        }
      />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          set({ q: search.trim() });
        }}
        className={toolbarClass}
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
        <button type="submit" className={toolbarSubmitClass}>
          <SearchIcon className="size-4" />
          {t("admin.users.find")}
        </button>
      </form>
      <AdminLoaded resource={list}>
        {(page) => (
          <>
            {page.items.length === 0 ? (
              <EmptyState status title={t("admin.users.none")} icon={<UsersIcon className="size-6" />} />
            ) : (
              <div className="space-y-3">
                <ListCount>{t("admin.users.count", { count: page.totalElements })}</ListCount>
                <div>
                  <ListHead
                    columns={COLUMNS}
                    labels={[
                      t("admin.users.name"),
                      t("admin.users.email"),
                      t("admin.users.role"),
                      t("admin.users.status"),
                      t("admin.users.registered"),
                    ]}
                  />
                  <Rows>
                    {page.items.map((user) => (
                      <Row key={user.id} columns={COLUMNS}>
                        <div className="flex min-w-0 items-center gap-3">
                          <Avatar name={user.displayName} />
                          <Link
                            href={href(`/admin/users/${user.id}`)}
                            className="min-w-0 font-semibold break-words text-ink underline-offset-4 hover:text-brand-deep hover:underline"
                          >
                            {user.displayName}
                          </Link>
                        </div>
                        <Cell label={t("admin.users.email")}>
                          <span className="break-all">{user.email}</span>
                        </Cell>
                        <Cell label={t("admin.users.role")}>{t(`account.roleName.${user.role}`)}</Cell>
                        <Cell label={t("admin.users.status")}>
                          <AccountStatusBadge status={user.status} />
                        </Cell>
                        <Cell label={t("admin.users.registered")}>
                          {formatDateShort(localDateIn(user.createdAt, "Asia/Phnom_Penh"), locale)}
                        </Cell>
                      </Row>
                    ))}
                  </Rows>
                </div>
              </div>
            )}
            <Pager page={page.page} totalPages={page.totalPages} go={(next) => setFilter((f) => ({ ...f, page: next }))} />
          </>
        )}
      </AdminLoaded>
    </>
  );
}
