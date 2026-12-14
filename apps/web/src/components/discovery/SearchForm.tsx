import Form from "next/form";

import { controlClass } from "@/components/ui/styles";
import type { Cuisine } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import type { Translate } from "@/lib/i18n/translate";

import { cuisineName, PROVINCE_CODES, provinceKey } from "./options";

interface Props {
  action: string;
  locale: Locale;
  t: Translate;
  values: URLSearchParams;
  /** Omit for the short form on the home page. */
  cuisines?: Cuisine[];
}

interface ChoiceProps {
  name: string;
  label: string;
  value: string;
  options: [string, string][];
}

function Choice({ name, label, value, options }: ChoiceProps) {
  return (
    <label className="block text-sm font-medium text-stone-800">
      {label}
      <select name={name} defaultValue={value} className={controlClass}>
        {options.map(([option, text]) => (
          <option key={option} value={option}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

/** A GET form, so searching works without JavaScript and every result page has its own URL (SPEC-004 §2.5). */
export function SearchForm({ action, locale, t, values, cuisines }: Props) {
  const collator = new Intl.Collator(locale);
  const byName = (a: [string, string], b: [string, string]) => collator.compare(a[1], b[1]);
  const provinces = PROVINCE_CODES.map((code): [string, string] => [code, t(provinceKey(code))]).sort(byName);
  const parties = Array.from({ length: 20 }, (_, i): [string, string] => [String(i + 1), String(i + 1)]);
  const value = (name: string) => values.get(name) ?? "";

  return (
    // Remount when the URL changes, so the fields show the filters that are in effect.
    <Form
      key={values.toString()}
      action={action}
      role="search"
      aria-label={t("search.formLabel")}
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      <label className="block text-sm font-medium text-stone-800">
        {t("search.name")}
        <input type="search" name="q" maxLength={100} defaultValue={value("q")} className={controlClass} />
      </label>
      {cuisines && (
        <Choice
          name="cuisine"
          label={t("search.cuisine")}
          value={value("cuisine")}
          options={[
            ["", t("search.anyCuisine")],
            ...cuisines.map((c): [string, string] => [c.slug, cuisineName(c, locale)]).sort(byName),
          ]}
        />
      )}
      <Choice
        name="province"
        label={t("search.province")}
        value={value("province")}
        options={[["", t("search.anyProvince")], ...provinces]}
      />
      {cuisines && (
        <Choice
          name="priceLevel"
          label={t("search.priceLevel")}
          value={value("priceLevel")}
          options={[["", t("search.anyPrice")], ["1", "$"], ["2", "$$"], ["3", "$$$"], ["4", "$$$$"]]}
        />
      )}
      <Choice
        name="partySize"
        label={t("search.partySize")}
        value={value("partySize")}
        options={[["", t("search.anyParty")], ...parties]}
      />
      {cuisines && (
        <Choice
          name="sort"
          label={t("search.sort")}
          value={value("sort") || "name"}
          options={[["name", t("search.sortName")], ["newest", t("search.sortNewest")]]}
        />
      )}
      <div className="flex items-end">
        <button
          type="submit"
          className="w-full rounded-lg bg-stone-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-stone-800"
        >
          {t("search.submit")}
        </button>
      </div>
    </Form>
  );
}
