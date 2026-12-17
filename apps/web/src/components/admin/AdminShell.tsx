"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { RequireRole } from "@/components/auth/RequireRole";
import {
  BowlIcon,
  CalendarIcon,
  GridIcon,
  HistoryIcon,
  LogOutIcon,
  LogoMark,
  StoreIcon,
  UsersIcon,
} from "@/components/icons";
import { useI18n } from "@/lib/i18n/I18nProvider";

import { Avatar } from "./ui";

const SECTIONS = [
  ["overview", "", GridIcon],
  ["restaurants", "/restaurants", StoreIcon],
  ["users", "/users", UsersIcon],
  ["reservations", "/reservations", CalendarIcon],
  ["audit", "/audit", HistoryIcon],
  ["cuisines", "/cuisines", BowlIcon],
] as const;

/** Frame of every administrator page: role guard and section navigation (SPEC-006 §2.1; layout CHORE-048). */
export function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <div data-admin className="flex flex-1 flex-col">
      <RequireRole roles={["ADMIN"]}>
        <Frame>{children}</Frame>
      </RequireRole>
    </div>
  );
}

// The current section has a peach pill, deep terracotta text and a bar, so it is not told by colour alone.
const linkClass =
  "group relative flex shrink-0 items-center gap-3 rounded-full px-4 py-2.5 text-sm font-medium whitespace-nowrap text-ink-warm transition-[background-color,color,box-shadow] duration-200 hover:bg-white/80 hover:text-ink aria-[current=page]:bg-peach aria-[current=page]:font-semibold aria-[current=page]:text-brand-deep aria-[current=page]:shadow-[inset_0_0_0_1px_var(--color-coral)] lg:aria-[current=page]:before:absolute lg:aria-[current=page]:before:inset-y-2.5 lg:aria-[current=page]:before:-left-3 lg:aria-[current=page]:before:w-1 lg:aria-[current=page]:before:rounded-r-full lg:aria-[current=page]:before:bg-brand";

function Frame({ children }: { children: React.ReactNode }) {
  const { t, href } = useI18n();
  const { user, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const root = href("/admin");
  const tabs = useRef<HTMLUListElement>(null);

  // On narrow screens the sections scroll sideways: keep the current one in sight without moving the page.
  useEffect(() => {
    const list = tabs.current;
    const current = list?.querySelector<HTMLElement>("[aria-current=page]");
    if (!list || !current || list.scrollWidth <= list.clientWidth) return;
    list.scrollLeft = current.offsetLeft - (list.clientWidth - current.offsetWidth) / 2;
  }, [pathname]);

  async function signOut() {
    await logout();
    router.replace(href("/"));
  }

  return (
    <div className="mx-auto grid w-full max-w-[100rem] flex-1 grid-cols-[minmax(0,1fr)] content-start gap-4 px-3 pt-3 sm:px-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-6 lg:px-6 lg:pt-6">
      <aside className="min-w-0 rounded-3xl border border-line bg-cream shadow-soft lg:sticky lg:top-22 lg:flex lg:h-[calc(100dvh-7rem)] lg:flex-col">
        <p className="hidden items-center gap-3 px-6 pt-6 pb-5 lg:flex">
          <span className="grid size-10 place-items-center rounded-2xl bg-white shadow-soft">
            <LogoMark className="size-6 text-brand" />
          </span>
          <span className="leading-tight">
            <span className="block font-editorial text-lg text-ink">{t("app.name")}</span>
            <span className="block text-xs font-medium tracking-[0.14em] text-ink-warm uppercase">{t("admin.title")}</span>
          </span>
        </p>
        <nav aria-label={t("admin.sections")} className="p-2 lg:flex-1 lg:overflow-y-auto lg:px-3 lg:py-1">
          <ul ref={tabs} className="relative flex gap-1 overflow-x-auto lg:flex-col lg:gap-1.5 lg:overflow-visible">
            {SECTIONS.map(([name, path, Icon]) => {
              const target = `${root}${path}`;
              const current = path ? pathname === target || pathname.startsWith(`${target}/`) : pathname === target;
              return (
                <li key={name}>
                  <Link href={target} aria-current={current ? "page" : undefined} className={linkClass}>
                    <Icon className="size-5 shrink-0 text-ink-warm/70 transition-colors duration-200 group-hover:text-brand group-aria-[current=page]:text-brand" />
                    {t(`admin.nav.${name}`)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        {user && (
          <div className="m-3 hidden rounded-2xl border border-line bg-white p-3 lg:block">
            <div className="flex items-center gap-3">
              <Avatar name={user.displayName} />
              <p className="min-w-0 text-sm leading-tight">
                <span className="sr-only">{t("admin.shell.signedInAs")} </span>
                <span className="block truncate font-semibold text-ink">{user.displayName}</span>
                <span className="block truncate text-xs text-ink-soft">{t("account.roleName.ADMIN")}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={signOut}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-full border border-line px-3 py-2 text-sm font-medium text-ink-soft transition-colors duration-200 hover:border-coral hover:bg-peach hover:text-brand-deep"
            >
              <LogOutIcon className="size-4" />
              {t("nav.signOut")}
            </button>
          </div>
        )}
      </aside>
      <div className="min-w-0 space-y-6 pb-10 sm:px-2 lg:px-2 lg:pt-2">{children}</div>
    </div>
  );
}
