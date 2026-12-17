"use client";

/**
 * Building blocks of the administration pages (CHORE-048). Lists stay lists (`ul`/`li`) and lay out as table rows from
 * the `md` width: column headings are drawn once above them for sighted users, while every cell keeps its own label for
 * screen readers and narrow screens, where a row becomes a card.
 */
import Link from "next/link";
import { useId } from "react";

import { AlertIcon, InboxIcon } from "@/components/icons";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { MessageKey } from "@/lib/i18n/translate";

/** White panel with a faint peach fade toward one corner, as in the brief's reference (solid tints, no glass). */
export const panelClass = "rounded-3xl border border-line bg-[linear-gradient(160deg,#ffffff_55%,#fff7f1)] shadow-soft";
/** Panels that lift a little under the pointer. */
export const hoverLiftClass =
  "transition-[transform,box-shadow] duration-300 ease-[var(--ease-soft)] motion-safe:hover:-translate-y-0.5 hover:shadow-lift";
/** Filters: labels on one line, fields sharing the row, hints and errors below their own field. */
export const toolbarClass = `${panelClass} flex flex-wrap items-start gap-x-4 gap-y-3 p-4 sm:p-5 [&>div]:min-w-[10.5rem] [&>div]:flex-1 [&_input]:rounded-full [&_input]:px-4 [&_select]:rounded-full [&_select]:px-4`;
/** Small buttons in the admin look; at least 36 px tall (NFR-006 asks 24). */
export const adminButtonClass =
  "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full border border-line bg-white px-3.5 py-1.5 text-sm font-semibold text-ink shadow-sm transition duration-200 hover:border-coral-mid hover:bg-peach hover:text-brand-deep active:scale-[0.97]";
/** Cancel and Delete in the admin pill look; red-800 on white is 8:1. Taller on phones, where it is pressed with a thumb. */
export const adminDangerClass =
  "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full border border-red-200 bg-white px-3.5 py-1.5 text-sm font-semibold text-red-800 shadow-sm transition duration-200 hover:border-red-300 hover:bg-red-50 active:scale-[0.97] max-md:min-h-11";
export const adminPrimaryClass =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-brand-deep px-5 py-2 text-sm font-semibold text-white shadow-[0_6px_16px_-6px_rgb(169_68_36/0.6)] transition duration-200 hover:bg-[#8f391e] hover:shadow-[0_10px_22px_-8px_rgb(169_68_36/0.7)] active:scale-[0.97]";

/** The filter form's submit button, level with the inputs (label 20 px + 6 px gap; input 46 px). */
export const toolbarSubmitClass =
  "inline-flex min-h-[2.875rem] shrink-0 items-center justify-center gap-2 rounded-full bg-brand-deep px-6 text-sm font-semibold text-white shadow-[0_6px_16px_-6px_rgb(169_68_36/0.6)] transition duration-200 hover:bg-[#8f391e] active:scale-[0.97] max-sm:w-full sm:mt-[1.625rem]";

export function AdminHeader({
  title,
  crumbs = [],
  description,
  actions,
}: {
  title: string;
  /** Pages above this one, for example the list a detail page belongs to. */
  crumbs?: { label: string; href: string }[];
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  const { t, href } = useI18n();
  const trail = [{ label: t("admin.title"), href: href("/admin") }, ...crumbs];
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 motion-safe:animate-[tile-in_0.4s_var(--ease-soft)_both]">
      <div className="min-w-0 space-y-1.5">
        <nav aria-label={t("admin.shell.breadcrumb")}>
          <ol className="flex flex-wrap items-center gap-1.5 text-sm text-ink-soft">
            {trail.map((crumb) => (
              <li key={crumb.href} className="flex items-center gap-1.5 after:text-coral-mid after:content-['/']">
                <Link href={crumb.href} className="rounded transition-colors hover:text-brand-deep">
                  {crumb.label}
                </Link>
              </li>
            ))}
            <li aria-current="page" className="font-medium text-ink">
              {title}
            </li>
          </ol>
        </nav>
        <h1 className="font-editorial text-3xl break-words text-ink sm:text-[2.5rem] sm:leading-[1.1]">{title}</h1>
        {description && <div className="max-w-2xl text-sm text-ink-soft sm:text-base">{description}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

/** A titled card. Its heading names the region. */
export function Panel({
  title,
  action,
  children,
  className = "",
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={`${panelClass} flex flex-col ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-5 pb-1 sm:px-6">
        <h2 id={id} className="text-lg font-semibold text-ink">
          {title}
        </h2>
        {action}
      </div>
      <div className="flex-1 p-5 sm:px-6">{children}</div>
    </section>
  );
}

export function EmptyState({
  title,
  body,
  action,
  icon = <InboxIcon className="size-6" />,
  status = false,
}: {
  title: string;
  /** The title is the page's live status, for an emptied list. */
  status?: boolean;
  body?: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-3xl border border-dashed border-coral bg-[linear-gradient(160deg,#fffdfb,#fdf1e8)] px-4 py-8 text-center">
      <span className="grid size-12 place-items-center rounded-2xl bg-peach text-brand">{icon}</span>
      <p role={status ? "status" : undefined} className="font-medium text-ink">
        {title}
      </p>
      {body && <p className="max-w-sm text-sm text-ink-warm">{body}</p>}
      {action}
    </div>
  );
}

/** Grey shapes while the first answer is on its way; the words are for screen readers. */
export function SkeletonRows({ rows = 5 }: { rows?: number }) {
  const { t } = useI18n();
  return (
    <div aria-busy="true" className={`${panelClass} divide-y divide-line`}>
      <span className="sr-only">{t("common.loading")}</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} aria-hidden="true" className="flex items-center gap-4 px-4 py-4 motion-safe:animate-pulse">
          <span className="size-9 shrink-0 rounded-full bg-cream" />
          <span className="h-3.5 w-1/3 rounded-full bg-cream" />
          <span className="ml-auto h-3.5 w-1/5 rounded-full bg-peach/70" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonBlock({ className = "h-32" }: { className?: string }) {
  return <span aria-hidden="true" className={`block rounded-3xl bg-cream motion-safe:animate-pulse ${className}`} />;
}

interface Resource<T> {
  data: T | null;
  error: MessageKey | null;
  loading: boolean;
  reload: () => void;
}

/** Loading, error (with a retry) and loaded states of one request. What is shown stays while it loads again. */
export function AdminLoaded<T>({
  resource,
  skeleton = <SkeletonRows />,
  children,
}: {
  resource: Resource<T>;
  skeleton?: React.ReactNode;
  children: (data: T) => React.ReactNode;
}) {
  const { t } = useI18n();
  return (
    <>
      {resource.error && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <AlertIcon className="size-5 shrink-0" />
          <span className="flex-1">{t(resource.error)}</span>
          <button type="button" className={adminButtonClass} onClick={resource.reload}>
            {t("common.tryAgain")}
          </button>
        </div>
      )}
      {resource.data !== null ? children(resource.data) : resource.loading && skeleton}
    </>
  );
}

/** Column headings over a {@link Row} list; seen only, since every cell names itself to screen readers. */
export function ListHead({
  columns,
  labels,
  lastClassName = "",
}: {
  columns: string;
  labels: string[];
  /** For a last column that only exists from some width on. */
  lastClassName?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={`hidden gap-4 rounded-t-3xl border border-b-0 border-line bg-cream px-5 py-3 text-xs font-semibold tracking-[0.08em] text-ink-warm uppercase md:grid ${columns}`}
    >
      {labels.map((label, i) => (
        <span key={i} className={i === labels.length - 1 ? lastClassName : undefined}>
          {label}
        </span>
      ))}
    </div>
  );
}

/** The list under a {@link ListHead}. */
export function Rows({ children, label }: { children: React.ReactNode; label?: string }) {
  return (
    <ul
      aria-label={label}
      className="space-y-3 md:space-y-0 md:divide-y md:divide-line md:overflow-hidden md:rounded-b-3xl md:border md:border-line md:bg-white md:shadow-soft"
    >
      {children}
    </ul>
  );
}

/** One row: a card on narrow screens, a table row from `md`. */
export function Row({
  columns,
  children,
  top = false,
}: {
  columns: string;
  children: React.ReactNode;
  /** Cells of different heights line up on their first line instead of their middle. */
  top?: boolean;
}) {
  return (
    <li
      className={`${panelClass} grid gap-x-4 gap-y-2 p-4 transition-colors duration-200 ${top ? "md:items-start" : "md:items-center"} md:rounded-none md:border-0 md:bg-none md:px-5 md:shadow-none md:hover:bg-[#fff6ef] ${columns}`}
    >
      {children}
    </li>
  );
}

/** A cell with its column name, shown on cards and read out everywhere. */
export function Cell({
  label,
  children,
  className = "",
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`min-w-0 text-sm ${className}`}>
      <span className="block text-xs font-medium text-ink-soft md:sr-only">{label}</span>
      <span className="break-words text-ink">{children}</span>
    </div>
  );
}

function initials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => [...word][0] ?? "")
      .join("")
      .toUpperCase() || "?"
  );
}

/** A restaurant has no picture in the admin API, so its initials stand in (never an invented image). */
export function Monogram({ name, size = "md" }: { name: string; size?: "md" | "lg" }) {
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-2xl bg-[linear-gradient(145deg,#c65d35,#a94424)] font-editorial text-white shadow-[0_6px_14px_-8px_rgb(169_68_36/0.8)] ${size === "lg" ? "size-12 text-lg" : "size-10 text-sm"}`}
    >
      {initials(name)}
    </span>
  );
}

export function Avatar({ name }: { name: string }) {
  const letters = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => [...word][0] ?? "")
    .join("")
    .toUpperCase();
  return (
    <span
      aria-hidden="true"
      className="grid size-9 shrink-0 place-items-center rounded-full bg-[linear-gradient(145deg,#fce9dc,#f6d6c8)] text-xs font-bold text-brand-deep ring-2 ring-white"
    >
      {letters || "?"}
    </span>
  );
}

/** "3 restaurants" over a list: the one live status of the page. */
export function ListCount({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className="text-sm font-medium text-ink-soft">
      {children}
    </p>
  );
}
