"use client";

import { useI18n } from "@/lib/i18n/I18nProvider";

/** Suspense fallback of the pages that render in the browser (SPEC-004 §2.1). */
export function Loading() {
  const { t } = useI18n();
  return (
    <p aria-busy="true" className="py-16 text-center text-stone-600">
      {t("common.loading")}
    </p>
  );
}
