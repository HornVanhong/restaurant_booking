"use client";

import { useEffect, useRef, useState } from "react";

interface Props {
  trigger: React.ReactNode;
  triggerClassName: string;
  /** Rendered in place of the button; call `close` when done. */
  children: (close: () => void) => React.ReactNode;
}

/** An inline form behind a button. Focus moves into the form, and back to the button when it closes. */
export function Disclosure({ trigger, triggerClassName, children }: Props) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (open) panel.current?.querySelector<HTMLElement>("input, select, textarea")?.focus();
    else if (wasOpen.current) button.current?.focus();
    wasOpen.current = open;
  }, [open]);

  return open ? (
    <div ref={panel} className="w-full basis-full rounded-xl border border-stone-200 bg-stone-50 p-4">
      {children(() => setOpen(false))}
    </div>
  ) : (
    <button ref={button} type="button" onClick={() => setOpen(true)} className={triggerClassName}>
      {trigger}
    </button>
  );
}
