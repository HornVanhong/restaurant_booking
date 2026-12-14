"use client";

import { useEffect, useRef } from "react";

/** True when the router brought the visitor here, rather than a full page load. */
function arrivedByNavigation(): boolean {
  const [loaded] = performance.getEntriesByType("navigation");
  return !!loaded && loaded.name !== window.location.href;
}

/** Moves focus to the result count after a client-side search or page change (SPEC-004 §2.9). */
export function ResultsHeading({ signature, children }: { signature: string; children: React.ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const previous = useRef<string | null>(null);
  useEffect(() => {
    const changed =
      previous.current === null ? signature !== "" && arrivedByNavigation() : previous.current !== signature;
    previous.current = signature;
    if (changed) ref.current?.focus();
  }, [signature]);
  return (
    <h2 ref={ref} tabIndex={-1} className="mt-8 text-lg font-semibold">
      {children}
    </h2>
  );
}
