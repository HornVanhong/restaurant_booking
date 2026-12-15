"use client";

import { useRef, type ReactNode } from "react";

/**
 * A card that leans a few degrees toward the pointer. It sets two CSS variables and the stylesheet does the rest, so it
 * adds no script weight. Mouse and pen only, and not with reduced motion. The text inside is never moved apart from the
 * card, so its contrast is unchanged.
 */
export function TiltCard({ children, className, max = 3 }: { children: ReactNode; className?: string; max?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const reset = () => {
    ref.current?.style.setProperty("--tilt-x", "0deg");
    ref.current?.style.setProperty("--tilt-y", "0deg");
  };
  return (
    <div
      ref={ref}
      className={`tilt ${className ?? ""}`}
      onPointerMove={(e) => {
        const el = ref.current;
        if (!el || e.pointerType === "touch" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const box = el.getBoundingClientRect();
        const x = (e.clientX - box.left) / box.width - 0.5;
        const y = (e.clientY - box.top) / box.height - 0.5;
        el.style.setProperty("--tilt-x", `${(-y * 2 * max).toFixed(2)}deg`);
        el.style.setProperty("--tilt-y", `${(x * 2 * max).toFixed(2)}deg`);
      }}
      onPointerLeave={reset}
    >
      {children}
    </div>
  );
}
