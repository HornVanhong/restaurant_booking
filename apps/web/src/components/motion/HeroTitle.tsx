"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";

import { PauseIcon, PlayIcon } from "@/components/icons";
import { useI18n } from "@/lib/i18n/I18nProvider";

const WORD_MS = 3200;
const never = () => () => {};
const reducedQuery = "(prefers-reduced-motion: reduce)";
const subscribe = (notify: () => void) => {
  const list = window.matchMedia(reducedQuery);
  list.addEventListener("change", notify);
  return () => list.removeEventListener("change", notify);
};

function Underline() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 200 16"
      preserveAspectRatio="none"
      className="absolute -bottom-3 left-0 h-3 w-full text-orange-500"
    >
      <path d="M3 12C60 3 140 1 197 6" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

interface Props {
  /** The heading text before and after the place name. */
  before: string;
  after: string;
  /** The place name first (the static heading), then the provinces it flips through. */
  words: string[];
  /** The paragraph under the heading; the pause button goes after it. */
  children?: ReactNode;
}

/**
 * The home heading, with its place name flipping through provinces (CHORE-036).
 *  - The heading's own text never changes: the place name stays in it as plain text for assistive technology, and the
 *    flipping words are hidden from it.
 *  - No layout jump: every word is laid in the same grid cell, invisibly, so the cell is as wide as the longest word and
 *    the lines break the same way whichever word shows.
 *  - The words move with a clip and a slide (CSS keyframes in globals.css), never a fade, so their text colour is the
 *    same all the time. No script library is involved.
 *  - WCAG 2.2.2: it starts by itself, so there is a visible pause button. With reduced motion nothing moves and there
 *    is no button. Before the script runs, the page shows the plain heading.
 */
export function HeroTitle({ before, after, words, children }: Props) {
  const { t } = useI18n();
  const reduced = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(reducedQuery).matches,
    () => true,
  );
  // False in the server page and while hydrating, true after, so the first paint is the plain heading.
  const ready = useSyncExternalStore(never, () => true, () => false);
  const [paused, setPaused] = useState(false);
  // `step` counts the flips; `leaving` is the word on its way out, until its animation ends.
  const [flip, setFlip] = useState<{ step: number; leaving: number | null }>({ step: 0, leaving: null });
  const flipping = ready && !reduced && words.length > 1;

  useEffect(() => {
    if (!flipping || paused) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") setFlip((f) => ({ step: f.step + 1, leaving: f.step }));
    }, WORD_MS);
    return () => window.clearInterval(timer);
  }, [flipping, paused]);

  const word = "relative inline-block whitespace-nowrap text-orange-400";
  const at = (step: number) => words[step % words.length];
  return (
    <>
      <h1 className="motion-enter text-4xl font-extrabold tracking-tight text-balance text-white sm:text-5xl lg:text-6xl">
        {before}
        <span className="inline-grid justify-items-start align-baseline">
          {/* The heading's own text. While words flip it is only for assistive technology, and it must not take part
              in the grid (its baseline would pull the grid down), so it is a plain sr-only span. */}
          {flipping ? (
            <span className="sr-only">{words[0]}</span>
          ) : (
            <span className={`${word} col-start-1 row-start-1`}>
              {words[0]}
              <Underline />
            </span>
          )}
          {words.map((w) => (
            // The word is drawn by CSS, so it is not text in the heading: it cannot be selected, found or read.
            <span
              key={w}
              aria-hidden="true"
              data-word={w}
              className="invisible col-start-1 row-start-1 whitespace-nowrap before:content-[attr(data-word)]"
            />
          ))}
          {flipping && (
            <>
              <span
                key={`in-${flip.step}`}
                aria-hidden="true"
                className={`${word} col-start-1 row-start-1 ${flip.step > 0 ? "flip-in" : ""}`}
              >
                {at(flip.step)}
                <Underline />
              </span>
              {flip.leaving !== null && (
                <span
                  key={`out-${flip.leaving}`}
                  aria-hidden="true"
                  className={`${word} flip-out col-start-1 row-start-1`}
                  onAnimationEnd={() => setFlip((f) => (f.leaving === flip.leaving ? { ...f, leaving: null } : f))}
                >
                  {at(flip.leaving)}
                  <Underline />
                </span>
              )}
            </>
          )}
        </span>
        {after}
      </h1>
      {children}
      {flipping && (
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-stone-950/70 px-4 text-sm font-semibold text-white ring-1 ring-white/30 transition-colors duration-200 hover:bg-stone-950/90"
        >
          {paused ? <PlayIcon className="size-4" /> : <PauseIcon className="size-4" />}
          {t(paused ? "home.flip.play" : "home.flip.pause")}
        </button>
      )}
    </>
  );
}
