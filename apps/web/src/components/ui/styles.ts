/* The shared look. Text on these surfaces keeps 4.5:1 and every control is at least 24 px (NFR-006). */
export const cardClass =
  "rounded-2xl border border-line bg-[linear-gradient(160deg,#ffffff_60%,#fff8f3)] p-5 shadow-soft sm:p-6";

export const emptyClass =
  "rounded-2xl border border-dashed border-coral-mid bg-[linear-gradient(180deg,#ffffff_0%,#fdf4ee_100%)] px-5 py-8 text-center shadow-soft";

export const controlClass =
  "mt-1.5 block w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-ink shadow-sm transition-[border-color,box-shadow] duration-200 hover:border-coral-mid focus:border-brand-deep focus:ring-4 focus:ring-brand/15 aria-[invalid=true]:border-red-600 disabled:bg-stone-100";

const buttonBase =
  "inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-center text-sm font-semibold transition duration-200 ease-(--ease-soft) active:scale-[0.97] disabled:active:scale-100";

export const primaryButtonClass = `${buttonBase} bg-brand-deep text-white shadow-[0_6px_16px_-6px_rgb(169_68_36/0.5)] hover:bg-[#8f391e] hover:shadow-[0_10px_22px_-8px_rgb(169_68_36/0.6)]`;
export const secondaryButtonClass = `${buttonBase} border border-line bg-white text-ink hover:border-coral-mid hover:bg-peach/60`;

export const primaryLinkClass = primaryButtonClass;
export const secondaryLinkClass = secondaryButtonClass;
export const textLinkClass =
  "font-medium text-brand-deep underline decoration-brand-deep/40 underline-offset-4 hover:decoration-brand-deep";

export const badgeClass =
  "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-medium ring-1 ring-inset ring-current/20";

/** Section links: the current one has a tint and an underline bar, so it is not told by colour alone. */
export const subNavClass = "mt-4 rounded-2xl border border-line bg-white/95 p-1.5 shadow-soft";
export const subNavLinkClass =
  "block rounded-xl px-3 py-2 text-sm font-medium text-stone-700 transition-colors hover:bg-peach/50 aria-[current=page]:bg-peach aria-[current=page]:text-brand-deep aria-[current=page]:shadow-[inset_0_-2px_0_var(--color-brand)]";

export const alertClass = "animate-[rise_0.25s_ease-out] rounded-xl border border-l-4 border-red-200 border-l-red-700 bg-red-50 px-4 py-3 text-sm text-red-800";
export const successClass = "animate-[rise_0.25s_ease-out] rounded-xl border border-l-4 border-emerald-200 border-l-emerald-700 bg-emerald-50 px-4 py-3 text-sm text-emerald-900";
export const warningClass = "animate-[rise_0.25s_ease-out] rounded-xl border border-l-4 border-amber-300 border-l-amber-700 bg-amber-50 px-4 py-3 text-sm text-amber-900";
