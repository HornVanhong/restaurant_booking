"use client";

/**
 * One dialog for adding and renaming a cuisine (CHORE-051). It is a native modal `<dialog>`, as ConfirmDialog is: the
 * page behind it is inert, focus stays inside, Escape closes it, and focus goes back to the button that opened it. On
 * phones it is a sheet from the bottom edge. An error from the API stays in the dialog, because the page is out of reach.
 */
import { useId, useRef, useState } from "react";

import { cuisinePhoto } from "@/components/discovery/cuisinePhoto";
import { BowlIcon, CloseIcon, PencilIcon, PlusIcon } from "@/components/icons";
import { Field } from "@/components/ui/Field";
import { errorMessageKey } from "@/lib/api/errorMessages";
import type { Cuisine } from "@/lib/api/types";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { MessageKey } from "@/lib/i18n/translate";

import { adminButtonClass, adminPrimaryClass } from "./ui";

interface Props {
  /** Set to rename this cuisine; left out to add a new one. */
  cuisine?: Cuisine;
  trigger: React.ReactNode;
  triggerClassName: string;
  /** Does the work and returns what to do once the dialog is closed. A thrown error stays in the dialog. */
  onSubmit: (nameEn: string, nameKm: string) => Promise<() => void>;
}

/** 1 to 60 characters once trimmed, counted as people see them (FR-022). */
const bad = (value: string) => !value.trim() || [...value.trim()].length > 60;

export function CuisineDialog({ cuisine, trigger, triggerClassName, onSubmit }: Props) {
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const titleId = useId();
  const hintId = useId();
  const [nameEn, setNameEn] = useState("");
  const [nameKm, setNameKm] = useState("");
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);

  const photo = cuisine ? cuisinePhoto(cuisine.slug) : undefined;
  const unchanged = cuisine !== undefined && nameEn.trim() === cuisine.nameEn && nameKm.trim() === cuisine.nameKm;

  function open() {
    setNameEn(cuisine?.nameEn ?? "");
    setNameKm(cuisine?.nameKm ?? "");
    setChecked(false);
    setError(null);
    dialog.current?.showModal();
    form.current?.querySelector("input")?.focus();
  }

  function close() {
    dialog.current?.close();
    opener.current?.focus();
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(null);
    setChecked(true);
    if (bad(nameEn) || bad(nameKm)) {
      form.current?.querySelectorAll("input")[bad(nameEn) ? 0 : 1]?.focus();
      return;
    }
    setBusy(true);
    try {
      const done = await onSubmit(nameEn.trim(), nameKm.trim());
      close();
      done();
    } catch (err) {
      setError(errorMessageKey(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button ref={opener} type="button" aria-haspopup="dialog" onClick={open} className={triggerClassName}>
        {trigger}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        aria-describedby={hintId}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            if (!busy) close();
          }
        }}
        onCancel={(e) => {
          e.preventDefault();
          if (!busy) close();
        }}
        // A click on the dimmed area is a click on the dialog element itself; the padding lives one level in.
        onClick={(e) => {
          if (e.target === e.currentTarget && !busy) close();
        }}
        className="m-auto w-[min(34rem,calc(100%-2rem))] max-w-none overflow-hidden rounded-3xl border border-line bg-[linear-gradient(160deg,#ffffff_60%,#fff4ec)] p-0 text-left text-ink shadow-[0_32px_80px_-24px_rgb(41_35_31/0.5)] backdrop:bg-[rgb(41_35_31/0.5)] max-sm:mx-0 max-sm:mb-0 max-sm:max-h-[92dvh] max-sm:w-full max-sm:rounded-b-none motion-safe:open:animate-[tile-in_0.28s_var(--ease-soft)_both]"
      >
        <form ref={form} onSubmit={submit} noValidate className="max-h-[inherit] overflow-y-auto">
          <div className="flex items-start gap-4 px-5 pt-5 pb-1 sm:px-7 sm:pt-7">
            {photo ? (
              // The home page's stock photo for this cuisine (CHORE-024): decoration, never the cuisine's own data.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photo} alt="" className="size-14 shrink-0 rounded-2xl object-cover ring-1 ring-line" />
            ) : (
              <span
                aria-hidden="true"
                className="grid size-14 shrink-0 place-items-center rounded-2xl bg-[linear-gradient(145deg,#fce9dc,#f6d6c8)] text-brand-deep"
              >
                {cuisine ? <BowlIcon className="size-6" /> : <PlusIcon className="size-6" />}
              </span>
            )}
            <div className="min-w-0 flex-1 pt-0.5">
              <h2 id={titleId} className="font-editorial text-2xl leading-tight break-words text-ink">
                {cuisine ? t("admin.cuisines.renameTitle", { name: cuisine.nameEn }) : t("admin.cuisines.addTitle")}
              </h2>
              <p id={hintId} className="mt-1 text-sm text-ink-warm">
                {cuisine ? t("admin.cuisines.renameHint") : t("admin.cuisines.addHint")}
              </p>
            </div>
            <button
              type="button"
              aria-label={t("admin.cuisines.close")}
              disabled={busy}
              onClick={close}
              className="grid size-9 shrink-0 place-items-center rounded-full text-ink-warm transition-colors hover:bg-peach hover:text-brand-deep disabled:opacity-50"
            >
              <CloseIcon className="size-5" />
            </button>
          </div>

          <div className="space-y-4 px-5 py-5 sm:px-7 [&_input]:rounded-full [&_input]:px-4">
            {error && (
              <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                {t(error)}
              </p>
            )}
            <Field
              label={t("admin.cuisines.nameEn")}
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              error={checked && bad(nameEn) ? t("admin.cuisines.nameError") : undefined}
            />
            <Field
              label={t("admin.cuisines.nameKm")}
              lang="km"
              value={nameKm}
              onChange={(e) => setNameKm(e.target.value)}
              error={checked && bad(nameKm) ? t("admin.cuisines.nameError") : undefined}
            />
          </div>

          <div className="flex justify-end gap-3 border-t border-line bg-cream/60 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-7 max-sm:[&>*]:flex-1">
            <button type="button" className={`${adminButtonClass} min-h-11 px-5`} disabled={busy} onClick={close}>
              {t("admin.cuisines.cancel")}
            </button>
            <button
              type="submit"
              disabled={busy || unchanged}
              aria-busy={busy || undefined}
              className={`${adminPrimaryClass} min-h-11 px-6 disabled:cursor-not-allowed disabled:opacity-60`}
            >
              {busy ? (
                <span
                  aria-hidden="true"
                  className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
                />
              ) : cuisine ? (
                <PencilIcon className="size-4" />
              ) : (
                <PlusIcon className="size-4" />
              )}
              {busy ? t("admin.cuisines.saving") : cuisine ? t("admin.cuisines.save") : t("admin.cuisines.add")}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
