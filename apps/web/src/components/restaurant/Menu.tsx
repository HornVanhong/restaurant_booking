import type { PublicMenu } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import { formatMoney } from "@/lib/i18n/format";
import type { Translate } from "@/lib/i18n/translate";

/** Display only: there is no ordering (PRD-003). Names and descriptions show as the restaurant entered them. */
export function Menu({ menu, locale, t }: { menu: PublicMenu; locale: Locale; t: Translate }) {
  const sections = menu.sections.filter((s) => s.items.length > 0);
  if (!sections.length) return <p className="text-stone-600">{t("restaurant.noMenu")}</p>;
  return (
    <div className="space-y-6">
      {sections.map((section) => (
        <div key={section.id}>
          <h3 className="border-b-2 border-orange-200 pb-1 font-display text-lg break-words">{section.name}</h3>
          {section.description && <p className="text-sm text-stone-600">{section.description}</p>}
          <ul className="mt-2 divide-y divide-stone-100">
            {section.items.map((item) => (
              <li key={item.id} className="flex items-baseline justify-between gap-4 py-3">
                <span className="min-w-0 break-words">
                  <span className="block font-medium">{item.name}</span>
                  {item.description && <span className="block text-sm text-stone-600">{item.description}</span>}
                </span>
                <span className="text-right font-semibold whitespace-nowrap text-orange-800 tabular-nums">{formatMoney(item.price, locale)}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
