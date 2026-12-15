"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

import { PauseIcon, PlayIcon } from "@/components/icons";
import { useI18n } from "@/lib/i18n/I18nProvider";

/** Decorative stock photos (public/images/CREDITS.md). Each has a wide file and a `-sm` file for phones. */
const SLIDES = [
  { name: "hero", position: "object-[70%_50%]" },
  { name: "hero-riverside", position: "object-center" },
  { name: "hero-palace", position: "object-[75%_50%]" },
  { name: "hero-dinner", position: "object-[60%_50%]" },
] as const;

/** Time each photo stays before the next fades in. */
export const SLIDE_MS = 7000;

const reducedQuery = "(prefers-reduced-motion: reduce)";
const subscribe = (onChange: () => void) => {
  const query = window.matchMedia(reducedQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

/**
 * The home hero's background: the photos cross-fade on their own (CHORE-026). Anything that changes by itself for more
 * than five seconds needs a pause control (WCAG 2.2.2), so there is one, plus a button per photo. With reduced motion the
 * slideshow starts paused. A photo is fetched only when it is shown or, while playing, next.
 */
export function HeroSlideshow() {
  const { t } = useI18n();
  const reduced = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(reducedQuery).matches,
    () => false,
  );
  const [choice, setChoice] = useState<"auto" | "play" | "pause">("auto");
  const [index, setIndex] = useState(0);
  const [reached, setReached] = useState(1);
  const playing = choice === "play" || (choice === "auto" && !reduced);

  const show = (next: number) => {
    setIndex(next);
    setReached((r) => Math.max(r, next + 2));
  };

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      // A hidden tab does not advance, so the visitor never comes back to a photo they did not see arrive.
      if (document.visibilityState !== "visible") return;
      setIndex((i) => {
        const next = (i + 1) % SLIDES.length;
        setReached((r) => Math.max(r, next + 2));
        return next;
      });
    }, SLIDE_MS);
    return () => window.clearInterval(timer);
  }, [playing]);

  return (
    <>
      {SLIDES.map((slide, i) =>
        i < reached || (playing && i === (index + 1) % SLIDES.length) ? (
          <picture key={slide.name}>
            <source media="(min-width: 48rem)" srcSet={`/images/${slide.name}.jpg`} />
            <img
              src={`/images/${slide.name}-sm.jpg`}
              alt=""
              fetchPriority={i === 0 ? "high" : undefined}
              data-active={i === index}
              className={`absolute inset-0 -z-10 size-full object-cover ${slide.position} transition-opacity duration-[1600ms] ease-in-out ${
                i === index ? "motion-kenburns opacity-100" : "opacity-0"
              }`}
            />
          </picture>
        ) : null,
      )}
      <div className="absolute top-3 right-3 z-10 flex items-center gap-1 rounded-full bg-stone-950/55 p-1 ring-1 ring-white/25 backdrop-blur-sm sm:top-5 sm:right-6">
        {SLIDES.map((slide, i) => (
          <button
            key={slide.name}
            type="button"
            aria-current={i === index ? "true" : undefined}
            onClick={() => show(i)}
            className="group/dot flex size-6 items-center justify-center rounded-full"
          >
            <span
              aria-hidden="true"
              className={`block h-2 rounded-full transition-all duration-300 ${
                i === index ? "w-5 bg-orange-400" : "w-2 bg-white/80 group-hover/dot:bg-white"
              }`}
            />
            <span className="sr-only">{t("home.slideshow.photo", { number: i + 1, total: SLIDES.length })}</span>
          </button>
        ))}
        <button
          type="button"
          onClick={() => setChoice(playing ? "pause" : "play")}
          className="flex size-8 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15"
        >
          {playing ? <PauseIcon className="size-4" /> : <PlayIcon className="size-4" />}
          <span className="sr-only">{t(playing ? "home.slideshow.pause" : "home.slideshow.play")}</span>
        </button>
      </div>
    </>
  );
}
