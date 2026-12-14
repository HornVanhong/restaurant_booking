import type { Locale } from "./config";
import type { en } from "./messages/en";

type DeepStrings<T> = { readonly [K in keyof T]: T[K] extends string ? string : DeepStrings<T[K]> };
export type Messages = DeepStrings<typeof en>;

type Plural = { one: string; other: string };
type Leaves<T, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends string | Plural ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];
/** A dot path to a string, or to a `{one, other}` plural. */
export type MessageKey = Leaves<typeof en>;

export type Values = Record<string, string | number>;
export type Translate = (key: MessageKey, values?: Values) => string;

export function translate(messages: Messages, key: MessageKey, values: Values = {}, locale: Locale = "en"): string {
  let node: unknown = messages;
  for (const part of key.split(".")) node = (node as Record<string, unknown> | undefined)?.[part];
  if (typeof node === "object" && node !== null && "other" in node) {
    const forms = node as Plural;
    node = new Intl.PluralRules(locale).select(Number(values.count)) === "one" ? forms.one : forms.other;
  }
  if (typeof node !== "string") throw new Error(`Missing message "${key}"`);
  return node.replace(/\{(\w+)\}/g, (placeholder, name: string) => {
    if (name in values) return String(values[name]);
    // Surface programming mistakes in development and tests; never break a page in production.
    if (process.env.NODE_ENV !== "production") throw new Error(`Missing value "${name}" for "${key}"`);
    return placeholder;
  });
}
