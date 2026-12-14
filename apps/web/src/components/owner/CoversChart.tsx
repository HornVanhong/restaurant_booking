"use client";

import { useState } from "react";

import { useI18n } from "@/lib/i18n/I18nProvider";

interface Bar {
  key: string;
  label: string;
  value: number;
}

/** The smallest of 2, 4, 10, 20, 40, 100 … that holds `max`, so the middle gridline is a whole number. */
export function axisTop(max: number): number {
  for (let power = 1; ; power *= 10) {
    for (const step of [2, 4, 10]) {
      if (step * power >= max) return step * power;
    }
  }
}

/**
 * One series of columns. The table below the chart carries every number, so the chart is one image to a screen reader
 * and the hover label is only an aid.
 */
export function CoversChart({ title, bars }: { title: string; bars: Bar[] }) {
  const { t } = useI18n();
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(...bars.map((b) => b.value), 0);
  const top = axisTop(max);
  const peak = bars.findIndex((b) => b.value === max && max > 0);
  const shown = active === null ? null : bars[active];

  return (
    <div role="img" aria-label={title}>
      {/* Reserved line, so showing a value never moves the chart. */}
      <p className="h-5 text-sm text-stone-700">
        {shown ? `${shown.label}: ${t("owner.analytics.guests", { count: shown.value })}` : ""}
      </p>
      <div className="mt-4 flex gap-2">
        <div className="relative h-40 w-8 shrink-0 text-right text-xs text-stone-600">
          {[top, top / 2, 0].map((tick) => (
            <span key={tick} className="absolute right-0 translate-y-1/2" style={{ bottom: `${(tick / top) * 100}%` }}>
              {tick}
            </span>
          ))}
        </div>
        <div className="relative h-40 min-w-0 flex-1">
          {[1, 0.5].map((at) => (
            <div key={at} className="absolute inset-x-0 h-px bg-stone-200" style={{ bottom: `${at * 100}%` }} />
          ))}
          <div className="absolute inset-x-0 bottom-0 h-px bg-stone-400" />
          <div className="relative flex h-full gap-[2px]" onPointerLeave={() => setActive(null)}>
            {bars.map((bar, i) => (
              <div
                key={bar.key}
                data-testid="bar"
                data-value={bar.value}
                onPointerEnter={() => setActive(i)}
                onPointerDown={() => setActive(i)}
                className="flex h-full min-w-0 flex-1 flex-col items-center justify-end"
              >
                {i === peak && <span className="mb-0.5 text-xs text-stone-700">{bar.value}</span>}
                <div
                  className={`w-full max-w-6 shrink-0 rounded-t-md bg-linear-to-t transition-colors ${
                    active === i ? "from-orange-950 to-orange-800" : "from-orange-800 to-orange-600"
                  }`}
                  style={{ height: `${(bar.value / top) * 100}%` }}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-1 flex justify-between gap-4 pl-10 text-xs text-stone-600">
        <span>{bars[0]?.label}</span>
        {bars.length > 1 && <span className="text-right">{bars[bars.length - 1].label}</span>}
      </div>
    </div>
  );
}
