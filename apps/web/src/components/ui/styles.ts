/* The shared look. Text on these surfaces keeps 4.5:1 and every control is at least 24 px (NFR-006). */
export const cardClass = "rounded-2xl border border-stone-200/90 bg-white p-5 shadow-card sm:p-6";

export const emptyClass = "rounded-2xl border border-dashed border-stone-300 bg-white/70 px-5 py-8 text-center";

export const controlClass =
  "mt-1.5 block w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-stone-900 shadow-sm transition-[border-color,box-shadow] duration-200 hover:border-stone-400 focus:border-orange-700 focus:ring-4 focus:ring-orange-500/15 aria-[invalid=true]:border-red-600 disabled:bg-stone-100";

const buttonBase =
  "inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-center text-sm font-semibold transition duration-200 ease-(--ease-soft) active:scale-[0.97] disabled:active:scale-100";

export const primaryButtonClass = `${buttonBase} bg-orange-700 text-white shadow-sm hover:bg-orange-800 hover:shadow-md hover:shadow-orange-700/20`;
export const secondaryButtonClass = `${buttonBase} border border-stone-300 bg-white text-stone-900 hover:border-stone-400 hover:bg-orange-50`;

export const primaryLinkClass = primaryButtonClass;
export const secondaryLinkClass = secondaryButtonClass;
export const textLinkClass =
  "font-medium text-orange-700 underline decoration-orange-700/40 underline-offset-4 hover:decoration-orange-700";

export const badgeClass =
  "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-medium ring-1 ring-inset ring-current/20";

/** Section links: the current one has a tint and an underline bar, so it is not told by colour alone. */
export const subNavClass = "mt-4 rounded-2xl border border-stone-200 bg-white p-1.5 shadow-card";
export const subNavLinkClass =
  "block rounded-xl px-3 py-2 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-100 aria-[current=page]:bg-orange-50 aria-[current=page]:text-orange-800 aria-[current=page]:shadow-[inset_0_-2px_0_var(--color-orange-700)]";

export const alertClass = "animate-[rise_0.25s_ease-out] rounded-xl border border-l-4 border-red-200 border-l-red-700 bg-red-50 px-4 py-3 text-sm text-red-800";
export const successClass = "animate-[rise_0.25s_ease-out] rounded-xl border border-l-4 border-emerald-200 border-l-emerald-700 bg-emerald-50 px-4 py-3 text-sm text-emerald-900";
export const warningClass = "animate-[rise_0.25s_ease-out] rounded-xl border border-l-4 border-amber-300 border-l-amber-700 bg-amber-50 px-4 py-3 text-sm text-amber-900";
