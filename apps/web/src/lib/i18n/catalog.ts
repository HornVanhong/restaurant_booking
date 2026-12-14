import type { Locale } from "./config";
import { en } from "./messages/en";
import { km } from "./messages/km";
import type { Messages } from "./translate";

const CATALOGS: Record<Locale, Messages> = { en, km };

export function getMessages(locale: Locale): Messages {
  return CATALOGS[locale];
}
