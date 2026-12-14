export const smallButtonClass =
  "inline-flex min-h-9 items-center justify-center rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm font-medium text-stone-900 hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50";
export const dangerButtonClass =
  "inline-flex min-h-9 items-center justify-center rounded-lg border border-red-300 bg-white px-3 py-1.5 text-sm font-medium text-red-800 hover:bg-red-50";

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
  return <h1 className="font-serif text-2xl tracking-tight sm:text-3xl">{children}</h1>;
}
