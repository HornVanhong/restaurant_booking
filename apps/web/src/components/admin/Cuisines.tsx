"use client";

import { useEffect, useRef, useState } from "react";

import { cuisinePhoto } from "@/components/discovery/cuisinePhoto";
import { BowlIcon, CheckIcon, PencilIcon, PlusIcon, TrashIcon } from "@/components/icons";
import { ConfirmDialog } from "@/components/owner/ConfirmDialog";
import { Notice, useNotice } from "@/components/owner/Notice";
import { Named } from "@/components/owner/ui";
import { useResource } from "@/components/owner/useResource";
import { Field } from "@/components/ui/Field";
import { createCuisine, deleteCuisine, listAdminCuisines, renameCuisine } from "@/lib/api/admin";
import { errorMessageKey } from "@/lib/api/errorMessages";
import type { Cuisine } from "@/lib/api/types";
import { useI18n } from "@/lib/i18n/I18nProvider";

import {
  adminButtonClass,
  AdminHeader,
  AdminLoaded,
  adminPrimaryClass,
  EmptyState,
  ListHead,
  Panel,
  Row as ListRow,
  Rows,
} from "./ui";

const COLUMNS = "md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto]";
/** Delete in the admin pill look; red-800 on white is 8:1. */
const adminDangerClass =
  "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full border border-red-200 bg-white px-3.5 py-1.5 text-sm font-semibold text-red-800 shadow-sm transition duration-200 hover:border-red-300 hover:bg-red-50 active:scale-[0.97]";
/** Rename while its form is open: the same pill, tinted (replacing the white, rather than adding to it). */
const activeButtonClass = adminButtonClass
  .replace("border-line", "border-coral-mid")
  .replace("bg-white", "bg-peach")
  .replace("text-ink", "text-brand-deep");
/** Three of the home page's cuisine photos beside the form title: decoration only. */
const SAMPLE = ["khmer", "italian", "japanese"];

export function Cuisines() {
  const { t } = useI18n();
  const list = useResource(listAdminCuisines, "cuisines");
  const { notice, succeed, fail, clear } = useNotice();
  const done = (message: Parameters<typeof succeed>[0]) => {
    succeed(message, { focus: true });
    list.reload();
  };
  return (
    <>
      <AdminHeader title={t("admin.nav.cuisines")} description={t("admin.cuisines.subtitle")} />
      <Notice notice={notice} />
      <div className="grid items-start gap-6 xl:grid-cols-[22rem_minmax(0,1fr)]">
        <Panel
          title={t("admin.cuisines.addTitle")}
          className="xl:sticky xl:top-24"
          action={
            <span aria-hidden="true" className="flex -space-x-2.5">
              {SAMPLE.map((name) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={name}
                  src={`/images/cuisines/${name}.jpg`}
                  alt=""
                  className="size-9 rounded-full object-cover ring-2 ring-white"
                />
              ))}
            </span>
          }
        >
          <CuisineForm
            submitLabel={t("admin.cuisines.add")}
            onStart={clear}
            onSubmit={async (nameEn, nameKm) => {
              await createCuisine(nameEn, nameKm);
              done("admin.cuisines.added");
            }}
            onError={(err) => fail(errorMessageKey(err))}
            resetAfter
          />
        </Panel>
        <div className="min-w-0 space-y-3">
          <AdminLoaded resource={list}>
            {(cuisines) =>
              cuisines.length === 0 ? (
                <EmptyState title={t("admin.cuisines.none")} icon={<BowlIcon className="size-6" />} />
              ) : (
                <>
                  {/* Not a live status: the notice above is the page's one status line. */}
                  <h2 className="flex flex-wrap items-center justify-between gap-2 px-1 text-lg font-semibold text-ink">
                    {t("admin.cuisines.listTitle")}
                    <span className="rounded-full bg-peach px-3 py-1 text-sm font-semibold text-brand-deep">
                      {t("admin.cuisines.count", { count: cuisines.length })}
                    </span>
                  </h2>
                  <div>
                    <ListHead
                      columns={COLUMNS}
                      labels={[t("admin.cuisines.english"), t("admin.cuisines.khmer"), t("admin.actions")]}
                    />
                    <Rows>
                      {cuisines.map((c) => (
                        <Row
                          key={c.id}
                          cuisine={c}
                          onDone={done}
                          onStart={clear}
                          onError={(err) => fail(errorMessageKey(err))}
                        />
                      ))}
                    </Rows>
                  </div>
                </>
              )
            }
          </AdminLoaded>
        </div>
      </div>
    </>
  );
}

interface RowProps {
  cuisine: Cuisine;
  onDone: (message: "admin.cuisines.saved" | "admin.cuisines.deleted") => void;
  onStart: () => void;
  onError: (err: unknown) => void;
}

function Row({ cuisine, onDone, onStart, onError }: RowProps) {
  const { t } = useI18n();
  const [editing, setEditing] = useState(false);
  const renameButton = useRef<HTMLButtonElement>(null);
  /** Closes the form and puts focus back where the person started. */
  const close = () => {
    setEditing(false);
    renameButton.current?.focus();
  };
  const photo = cuisinePhoto(cuisine.slug);
  return (
    <ListRow columns={COLUMNS}>
      <div className="flex min-w-0 items-center gap-3.5">
        {photo ? (
          // A stock photo from the home page, matched by keyword (CHORE-024); decoration, never the cuisine's data.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photo}
            alt=""
            loading="lazy"
            className="size-12 shrink-0 rounded-2xl object-cover shadow-[0_6px_14px_-8px_rgb(41_35_31/0.6)] ring-1 ring-line"
          />
        ) : (
          <span
            aria-hidden="true"
            className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[linear-gradient(145deg,#fce9dc,#f6d6c8)] text-brand-deep"
          >
            <BowlIcon className="size-5" />
          </span>
        )}
        <p className="min-w-0 font-semibold break-words text-ink">{cuisine.nameEn}</p>
      </div>
      <p lang="km" className="min-w-0 break-words text-ink max-md:pl-[3.875rem]">
        {cuisine.nameKm}
      </p>
      <div className="flex flex-wrap gap-2 max-md:pt-1 min-[24rem]:max-md:pl-[3.875rem] md:justify-end">
        <button
          ref={renameButton}
          type="button"
          className={editing ? activeButtonClass : adminButtonClass}
          aria-expanded={editing}
          onClick={() => setEditing((e) => !e)}
        >
          <PencilIcon className="size-4" />
          <Named label={t("admin.cuisines.rename")} name={cuisine.nameEn} />
        </button>
        <ConfirmDialog
          trigger={
            <>
              <TrashIcon className="size-4" />
              <Named label={t("admin.cuisines.delete")} name={cuisine.nameEn} />
            </>
          }
          triggerClassName={adminDangerClass}
          title={t("admin.cuisines.deleteTitle", { name: cuisine.nameEn })}
          confirmLabel={t("admin.cuisines.delete")}
          onConfirm={async () => {
            await deleteCuisine(cuisine.id);
            return () => onDone("admin.cuisines.deleted");
          }}
        />
      </div>
      {editing && (
        <div className="mt-2 rounded-2xl border border-coral bg-[linear-gradient(160deg,#fffaf6,#fdefe5)] p-4 shadow-[inset_0_1px_0_#fff] motion-safe:animate-[tile-in_.25s_var(--ease-soft)_both] sm:p-5 md:col-span-full">
          <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-brand-deep">
            <span
              aria-hidden="true"
              className="grid size-7 place-items-center rounded-full bg-white text-brand shadow-sm"
            >
              <PencilIcon className="size-3.5" />
            </span>
            {t("admin.cuisines.rename")} <span className="text-ink">{cuisine.nameEn}</span>
          </p>
          <CuisineForm
            initial={cuisine}
            submitLabel={t("admin.cuisines.save")}
            onStart={onStart}
            onSubmit={async (nameEn, nameKm) => {
              await renameCuisine(cuisine.id, nameEn, nameKm);
              setEditing(false);
              onDone("admin.cuisines.saved");
            }}
            onError={onError}
            onCancel={close}
          />
        </div>
      )}
    </ListRow>
  );
}

interface FormProps {
  initial?: Cuisine;
  submitLabel: string;
  onStart: () => void;
  onSubmit: (nameEn: string, nameKm: string) => Promise<void>;
  onError: (err: unknown) => void;
  resetAfter?: boolean;
  /** Set inside a row: the form edits in place, with Cancel next to Save; Escape cancels too. */
  onCancel?: () => void;
}

function CuisineForm({ initial, submitLabel, onStart, onSubmit, onError, resetAfter, onCancel }: FormProps) {
  const { t } = useI18n();
  const [nameEn, setNameEn] = useState(initial?.nameEn ?? "");
  const [nameKm, setNameKm] = useState(initial?.nameKm ?? "");
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const bad = (value: string) => !value.trim() || [...value.trim()].length > 60;
  const form = useRef<HTMLFormElement>(null);
  const inline = onCancel !== undefined;
  // A form opened by Rename takes focus, so the name can be typed at once.
  useEffect(() => {
    if (inline) form.current?.querySelector("input")?.focus();
  }, [inline]);
  const submit = (
    <button
      type="submit"
      disabled={busy}
      aria-busy={busy || undefined}
      className={`${adminPrimaryClass} min-h-[2.875rem] disabled:cursor-not-allowed disabled:opacity-60 ${inline ? "px-6" : "mt-1 w-full md:max-xl:mt-[1.625rem] md:max-xl:w-auto"}`}
    >
      {busy ? (
        <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
      ) : inline ? (
        <CheckIcon className="size-4" />
      ) : (
        <PlusIcon className="size-4" />
      )}
      {submitLabel}
    </button>
  );
  return (
    <form
      ref={form}
      noValidate
      onKeyDown={(e) => {
        if (e.key === "Escape" && onCancel && !busy) {
          e.preventDefault();
          onCancel();
        }
      }}
      className={`grid items-start gap-4 [&_input]:rounded-full [&_input]:px-4 [&>*]:min-w-0 ${inline ? "md:grid-cols-2" : "md:max-xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"}`}
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        onStart();
        setChecked(true);
        if (bad(nameEn) || bad(nameKm)) return;
        setBusy(true);
        try {
          await onSubmit(nameEn.trim(), nameKm.trim());
          setChecked(false);
          if (resetAfter) {
            setNameEn("");
            setNameKm("");
          }
        } catch (err) {
          onError(err);
        } finally {
          setBusy(false);
        }
      }}
    >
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
      {inline ? (
        <div className="flex flex-wrap justify-end gap-2 border-t border-coral/70 pt-4 md:col-span-2">
          <button
            type="button"
            className={`${adminButtonClass} min-h-[2.875rem] px-5`}
            disabled={busy}
            onClick={onCancel}
          >
            {t("admin.cuisines.cancel")}
          </button>
          {submit}
        </div>
      ) : (
        submit
      )}
    </form>
  );
}
