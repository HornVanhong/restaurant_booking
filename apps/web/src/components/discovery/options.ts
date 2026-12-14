import type { Cuisine } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import type { MessageKey } from "@/lib/i18n/translate";

export const PROVINCE_CODES = Array.from({ length: 25 }, (_, i) => `KH-${i + 1}`);

export const provinceKey = (code: string) => `province.${code}` as MessageKey;

/** Cuisine names are platform data in both languages (FR-022). */
export const cuisineName = (cuisine: Cuisine, locale: Locale) => (locale === "km" ? cuisine.nameKm : cuisine.nameEn);
