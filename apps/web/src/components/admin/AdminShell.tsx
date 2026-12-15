"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { RequireRole } from "@/components/auth/RequireRole";
import { subNavClass, subNavLinkClass } from "@/components/ui/styles";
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
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
      <p className="font-display text-2xl tracking-tight">{t("admin.title")}</p>
      <nav aria-label={t("admin.sections")} className={subNavClass}>
        <ul className="flex flex-wrap gap-1">
          {SECTIONS.map(([name, path]) => {
            const target = `${root}${path}`;
            const current = path ? pathname === target || pathname.startsWith(`${target}/`) : pathname === target;
            return (
              <li key={name}>
                <Link
                  href={target}
                  aria-current={current ? "page" : undefined}
                  className={subNavLinkClass}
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
