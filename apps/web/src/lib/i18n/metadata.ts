import type { Metadata } from "next";

import { getI18n } from "./server";
import type { MessageKey } from "./translate";

/** Page title in the current language, with links to the other language (SPEC-004 §2.3). */
export async function pageMetadata(titleKey: MessageKey, path: string): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t(titleKey), alternates: { languages: { en: `/en${path}`, km: `/km${path}` } } };
}
