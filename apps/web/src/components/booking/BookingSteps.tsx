"use client";

import { CheckIcon } from "@/components/icons";
import { useI18n } from "@/lib/i18n/I18nProvider";

const STEPS = ["choose", "review", "done"] as const;

/** Where the guest is in the booking flow. The current step is marked for screen readers, not by colour alone. */
export function BookingSteps({ current }: { current: 1 | 2 | 3 }) {
  const { t } = useI18n();
  return (
    <ol aria-label={t("booking.steps.label")} className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      {STEPS.map((step, index) => {
        const n = index + 1;
        const done = n < current;
        const here = n === current;
        return (
          <li key={step} aria-current={here ? "step" : undefined} className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className={`flex size-7 items-center justify-center rounded-full text-xs font-bold transition-colors duration-300 ${
                here
                  ? "motion-pick bg-orange-700 text-white ring-4 ring-orange-700/15"
                  : done
                    ? "bg-orange-100 text-orange-800"
                    : "border border-stone-300 bg-white text-stone-600"
              }`}
            >
              {done ? <CheckIcon className="size-4" /> : n}
            </span>
            <span className={here ? "font-semibold text-stone-900" : "text-stone-600"}>
              {t(`booking.steps.${step}`)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
