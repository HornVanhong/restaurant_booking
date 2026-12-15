"use client";

import { useEffect, useRef, useState } from "react";

import { ChevronIcon } from "@/components/icons";

/**
 * A horizontal list that scrolls by swipe, trackpad or keyboard (Tab moves through its links). The arrow buttons are an
 * extra for pointer users; each is disabled while the list cannot scroll that way.
 */
export function Carousel({ previous, next, children }: { previous: string; next: string; children: React.ReactNode }) {
  const list = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const update = () => setEdges({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
    update();
    el.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, []);

  const scroll = (direction: 1 | -1) => {
    const el = list.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: reduce ? "auto" : "smooth" });
  };
  const arrow =
    "absolute top-[calc(50%-1.625rem)] z-10 hidden size-11 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-800 shadow-lift transition duration-200 ease-(--ease-spring) hover:scale-110 hover:border-orange-200 hover:text-orange-700 active:scale-95 disabled:cursor-default disabled:opacity-40 disabled:hover:scale-100 disabled:hover:border-stone-200 disabled:hover:text-stone-800 sm:flex";

  return (
    <div className="relative sm:px-8">
      <ul
        ref={list}
        className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pt-1 pb-3 [scrollbar-width:none] sm:mx-0 sm:scroll-px-1 sm:px-1"
      >
        {children}
      </ul>
      <button type="button" disabled={edges.start} onClick={() => scroll(-1)} className={`${arrow} -left-3`}>
        <ChevronIcon className="size-5 rotate-180" />
        <span className="sr-only">{previous}</span>
      </button>
      <button type="button" disabled={edges.end} onClick={() => scroll(1)} className={`${arrow} -right-3`}>
        <ChevronIcon className="size-5" />
        <span className="sr-only">{next}</span>
      </button>
    </div>
  );
}
