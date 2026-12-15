import Form from "next/form";

import { MapPinIcon, SearchIcon, UserIcon } from "@/components/icons";
import { cardClass, controlClass, primaryButtonClass } from "@/components/ui/styles";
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

/** The home page's one-row search bar. Labels stay visible above each value (NFR-006). */
function HeroSearch({ action, t, values, provinces, parties }: Props & { provinces: [string, string][]; parties: [string, string][] }) {
  const field =
    "group/field flex min-w-0 items-center gap-3 rounded-2xl px-4 py-2.5 transition-colors duration-200 hover:bg-stone-50 focus-within:bg-orange-50/70 lg:rounded-none lg:py-1.5 lg:hover:bg-transparent lg:focus-within:bg-transparent";
  const label = "block text-xs font-medium text-stone-600";
  const control =
    "mt-0.5 block w-full min-w-0 truncate rounded-md border-0 bg-transparent p-0 text-sm font-semibold text-stone-900 placeholder:font-normal placeholder:text-stone-500";
  const choice = (name: string, text: string, options: [string, string][], Icon: typeof MapPinIcon) => (
    <label className={field}>
      <Icon className="size-5 shrink-0 text-stone-700 transition-[color,scale] duration-200 group-focus-within/field:scale-110 group-focus-within/field:text-orange-700" />
      <span className="min-w-0 flex-1">
        <span className={label}>{text}</span>
        <select name={name} defaultValue={values.get(name) ?? ""} className={control}>
          {options.map(([option, optionText]) => (
            <option key={option} value={option}>
              {optionText}
            </option>
          ))}
        </select>
      </span>
    </label>
  );
  return (
    <Form
      action={action}
      role="search"
      aria-label={t("search.formLabel")}
      className="grid gap-1 rounded-3xl bg-white p-2 shadow-lift ring-orange-500/30 transition-shadow duration-300 focus-within:ring-4 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_auto] lg:items-center lg:gap-0 lg:rounded-full lg:py-2 lg:pr-2 lg:pl-3 lg:[&>label+label]:border-l lg:[&>label+label]:border-stone-200"
    >
      <label className={`${field} sm:col-span-2 lg:col-span-1`}>
        <SearchIcon className="size-5 shrink-0 text-stone-700 transition-[color,scale] duration-200 group-focus-within/field:scale-110 group-focus-within/field:text-orange-700" />
        <span className="min-w-0 flex-1">
          <span className={label}>{t("search.name")}</span>
          <input
            type="search"
            name="q"
            maxLength={100}
            defaultValue={values.get("q") ?? ""}
            placeholder={t("home.searchPlaceholder")}
            className={control}
          />
        </span>
      </label>
      {choice("province", t("search.province"), [["", t("search.anyProvince")], ...provinces], MapPinIcon)}
      {choice("partySize", t("search.partySize"), [["", t("search.anyParty")], ...parties], UserIcon)}
      <div className="p-1 sm:col-span-2 lg:col-span-1 lg:p-0 lg:pl-2">
        {/* 19 px bold is large text, so white on orange-600 needs 3:1 and has 3.6:1 (NFR-006). */}
        <button
          type="submit"
          className="group/go motion-shine flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-orange-600 px-7 text-[1.1875rem] font-bold text-white shadow-md shadow-orange-600/25 transition duration-200 hover:bg-orange-700 hover:shadow-lg hover:shadow-orange-600/30 active:scale-[0.97]"
        >
          <SearchIcon className="size-5 transition-transform duration-300 ease-(--ease-spring) group-hover/go:-rotate-12 group-hover/go:scale-110" />
          {t("search.submit")}
        </button>
      </div>
    </Form>
  );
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
  if (!cuisines) return <HeroSearch action={action} locale={locale} t={t} values={values} provinces={provinces} parties={parties} />;

  return (
    // Remount when the URL changes, so the fields show the filters that are in effect.
    <Form
      key={values.toString()}
      action={action}
      role="search"
      aria-label={t("search.formLabel")}
      // Two columns even on phones, so the filters take half the height; the name field spans both.
      className={`${cardClass} grid grid-cols-2 gap-x-3 gap-y-4 sm:gap-4 lg:grid-cols-4`}
    >
      <label className="col-span-2 block min-w-0 text-sm font-medium text-stone-800 sm:col-span-1">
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
      <div className={`flex items-end ${cuisines ? "lg:col-span-2" : ""}`}>
        <button type="submit" className={`${primaryButtonClass} min-h-11 w-full`}>
          {t("search.submit")}
        </button>
      </div>
    </Form>
  );
}
