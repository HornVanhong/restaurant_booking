"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Fragment, useEffect } from "react";

import type { Role } from "@/lib/auth/types";
import { ROLE_HOME } from "@/lib/auth/types";
import { useI18n } from "@/lib/i18n/I18nProvider";

import { useAuth } from "./AuthProvider";

/**
 * Client-side guard for signed-in pages. It only improves navigation: the API enforces every permission itself
 * (SPEC-001 §2.11).
 */
export function RequireRole({ roles, children }: { roles?: Role[]; children: React.ReactNode }) {
  const { status, user, signingOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const { t, href } = useI18n();

  useEffect(() => {
    // After an explicit sign-out the caller navigates away; don't race it with a login redirect.
    if (status === "anonymous" && !signingOut) {
      const next = `${pathname}${window.location.search}`;
      router.replace(`${href("/login")}?next=${encodeURIComponent(next)}`);
    }
  }, [status, signingOut, router, pathname, href]);

  if (status === "loading" || status === "anonymous" || !user) {
    return (
      <p className="py-16 text-center text-stone-500" aria-busy="true">
        {t("common.loading")}
      </p>
    );
  }

  if (roles && !roles.includes(user.role)) {
    return (
      <section role="alert" className="mx-auto max-w-lg py-16 text-center">
        <h1 className="font-display text-2xl text-stone-900">{t("auth.noAccessTitle")}</h1>
        <p className="mt-3 text-stone-600">{t("auth.noAccessBody")}</p>
        <Link href={href(ROLE_HOME[user.role])} className="mt-6 inline-block font-medium text-orange-700 underline">
          {t("auth.goToAccount")}
        </Link>
      </section>
    );
  }

  // Keyed by account: a kept (hidden) page never shows one user's form state to the next one.
  return <Fragment key={user.id}>{children}</Fragment>;
}
