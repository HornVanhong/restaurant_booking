"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { RequireRole } from "@/components/auth/RequireRole";
import { useI18n } from "@/lib/i18n/I18nProvider";

const SECTIONS = [
  ["overview", ""],
  ["restaurants", "/restaurants"],
  ["users", "/users"],
  ["reservations", "/reservations"],
  ["audit", "/audit"],
  ["cuisines", "/cuisines"],
] as const;

/** Frame of every administrator page: role guard and section links (SPEC-006 §2.1). */
export function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole roles={["ADMIN"]}>
      <Frame>{children}</Frame>
    </RequireRole>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  const { t, href } = useI18n();
  const pathname = usePathname();
  const root = href("/admin");
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6">
      <p className="font-serif text-xl">{t("admin.title")}</p>
      <nav aria-label={t("admin.sections")} className="mt-4 border-b border-stone-200">
        <ul className="flex flex-wrap">
          {SECTIONS.map(([name, path]) => {
            const target = `${root}${path}`;
            const current = path ? pathname === target || pathname.startsWith(`${target}/`) : pathname === target;
            return (
              <li key={name}>
                <Link
                  href={target}
                  aria-current={current ? "page" : undefined}
                  className="block border-b-2 border-transparent px-3 py-2 text-sm font-medium text-stone-700 aria-[current=page]:border-amber-800 aria-[current=page]:text-stone-900"
                >
                  {t(`admin.nav.${name}`)}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="mt-6 space-y-6">{children}</div>
    </div>
  );
}
