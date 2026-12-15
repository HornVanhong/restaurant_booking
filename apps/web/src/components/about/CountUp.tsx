"use client";

import { useEffect, useRef } from "react";

/**
 * A real number that counts up once when it scrolls into view. The server renders the final value, so it is correct
 * without scripts and under reduced motion; the count only ever starts from zero in a browser that allows motion.
 * The count is not announced: the text is replaced silently and screen readers read the final value.
 */
export function CountUp({ value, locale }: { value: number; locale: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const format = new Intl.NumberFormat(locale === "km" ? "en-GB-u-nu-latn" : locale, { useGrouping: true });
    let frame = 0;
    const run = () => {
      const start = performance.now();
      const duration = 1400;
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        el.textContent = format.format(Math.round(value * (1 - Math.pow(1 - t, 3))));
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      el.textContent = format.format(0);
      frame = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        run();
      },
      { threshold: 0.6 },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value, locale]);

  return (
    <span ref={ref} className="tabular-nums">
      {new Intl.NumberFormat(locale === "km" ? "en-GB-u-nu-latn" : locale).format(value)}
    </span>
  );
}
