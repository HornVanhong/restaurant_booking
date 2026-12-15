"use client";

import { useState, type CSSProperties, type ReactNode } from "react";

export interface HoverGridItem {
  key: string;
  node: ReactNode;
  className?: string;
  style?: CSSProperties;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const PAD = 8;

/**
 * A list of cards in a grid with a soft highlight that slides from the card you leave to the card you point at or
 * focus (the "card hover effect"). The highlight is one decorative box behind the cards, moved by CSS, so it needs no
 * script library and the card text keeps its contrast. Touch input does not move it, and with reduced motion the global
 * rule makes it jump instead of slide.
 */
export function HoverGrid({ items, className }: { items: HoverGridItem[]; className?: string }) {
  // `slide` is true when the highlight was already showing, so it slides from card to card but fades in where it first
  // appears.
  const [state, setState] = useState<{ box: Box | null; shown: boolean; slide: boolean }>({
    box: null,
    shown: false,
    slide: false,
  });
  const { box, shown, slide } = state;

  const show = (el: HTMLElement) =>
    setState((s) => ({
      box: { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight },
      shown: true,
      slide: s.shown,
    }));
  const hide = () => setState((s) => ({ ...s, shown: false, slide: false }));

  return (
    <div className="relative isolate">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 -z-10 rounded-[1.75rem] bg-orange-100 max-sm:hidden"
        style={{
          width: box ? box.w + PAD * 2 : 0,
          height: box ? box.h + PAD * 2 : 0,
          transform: box ? `translate(${box.x - PAD}px, ${box.y - PAD}px)` : undefined,
          opacity: shown ? 1 : 0,
          transition: slide
            ? "transform 300ms var(--ease-soft), width 300ms var(--ease-soft), height 300ms var(--ease-soft), opacity 200ms"
            : "opacity 200ms",
        }}
      />
      <ul className={className} onPointerLeave={hide}>
        {items.map((item) => (
          <li
            key={item.key}
            className={item.className}
            style={item.style}
            onPointerEnter={(e) => e.pointerType !== "touch" && show(e.currentTarget)}
            onFocus={(e) => show(e.currentTarget)}
            onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && hide()}
          >
            {item.node}
          </li>
        ))}
      </ul>
    </div>
  );
}
