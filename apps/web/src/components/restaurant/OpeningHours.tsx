import type { RestaurantDetail } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import { formatDate, weekdayName } from "@/lib/i18n/format";
import type { Translate } from "@/lib/i18n/translate";

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7];

/** An interval that closes at or before it opens runs past midnight (SPEC-002 §2.2). */
function range(opens: string, closes: string, t: Translate): string {
  const text = `${opens} – ${closes}`;
  return closes <= opens ? `${text} ${t("restaurant.nextDay")}` : text;
}

interface Props {
  hours: RestaurantDetail["openingHours"];
  locale: Locale;
  t: Translate;
}

export function OpeningHours({ hours, locale, t }: Props) {
  return (
    <>
      <table className="w-full text-left text-sm">
        <thead className="sr-only">
          <tr>
            <th scope="col">{t("restaurant.day")}</th>
            <th scope="col">{t("restaurant.time")}</th>
          </tr>
        </thead>
        <tbody>
          {WEEKDAYS.map((day) => {
            const intervals = hours.weekly.filter((i) => i.day === day);
            return (
              <tr key={day} className="border-t border-stone-100 align-top even:bg-stone-50">
                <th scope="row" className="rounded-l-lg py-2.5 pr-4 pl-2 font-medium">
                  {weekdayName(day, locale)}
                </th>
                <td className="rounded-r-lg py-2.5 pr-2 text-right tabular-nums">
                  {intervals.length ? (
                    <div className="flex flex-wrap justify-end gap-x-5">
                      {intervals.map((i) => (
                        <span key={i.opens}>{range(i.opens, i.closes, t)}</span>
                      ))}
                    </div>
                  ) : (
                    t("restaurant.closed")
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {hours.exceptions.length > 0 && (
        <>
          <h3 className="mt-4 font-semibold">{t("restaurant.exceptions")}</h3>
          <ul className="mt-2 space-y-1 text-sm">
            {hours.exceptions.map((e) => (
              <li key={e.date}>
                <span className="font-medium">{formatDate(e.date, locale)}:</span>{" "}
                {e.closed || !e.intervals.length
                  ? t("restaurant.closed")
                  : e.intervals.map((i) => range(i.opens, i.closes, t)).join(", ")}
                {e.note && <span className="text-stone-600"> — {e.note}</span>}
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
