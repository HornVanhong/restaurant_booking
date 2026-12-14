"use client";

import { useI18n } from "@/lib/i18n/I18nProvider";

/** Grey bars standing in for content; decoration only. */
export function Skeleton() {
  return (
    <span aria-hidden="true" className="block space-y-3 motion-safe:animate-pulse">
      <span className="block h-4 rounded-full bg-stone-200" />
      <span className="mx-auto block h-4 w-3/4 rounded-full bg-stone-200" />
    </span>
  );
}

/** Suspense fallback of the pages that render in the browser (SPEC-004 §2.1). */
export function Loading() {
  const { t } = useI18n();
  return (
    <div aria-busy="true" className="mx-auto w-full max-w-md space-y-3 px-4 py-16 text-center text-stone-600">
      <p>{t("common.loading")}</p>
      <Skeleton />
    </div>
  );
}
