const smallBase =
  "inline-flex min-h-9 items-center justify-center rounded-lg border bg-white px-3 py-1.5 text-sm font-medium transition motion-safe:active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50";
export const smallButtonClass = `${smallBase} border-stone-300 text-stone-900 hover:border-stone-400 hover:bg-orange-50`;
export const dangerButtonClass = `${smallBase} border-red-300 text-red-800 hover:bg-red-50`;

/** Visible text first, then the thing it acts on, so every control has its own accessible name. */
export function Named({ label, name }: { label: string; name: string }) {
  return (
    <>
      {label}
      <span className="sr-only">: {name}</span>
    </>
  );
}

export function PageTitle({ children }: { children: React.ReactNode }) {
  return <h1 className="font-display text-2xl tracking-tight break-words sm:text-3xl">{children}</h1>;
}
