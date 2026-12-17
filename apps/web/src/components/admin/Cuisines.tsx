"use client";

import { useId, useMemo, useRef, useState } from "react";

import { cuisinePhoto } from "@/components/discovery/cuisinePhoto";
import { BowlIcon, CloseIcon, PencilIcon, PlusIcon, SearchIcon, TrashIcon } from "@/components/icons";
import { ConfirmDialog } from "@/components/owner/ConfirmDialog";
import { Notice, useNotice } from "@/components/owner/Notice";
import { Named } from "@/components/owner/ui";
import { useResource } from "@/components/owner/useResource";
import { createCuisine, deleteCuisine, listAdminCuisines, renameCuisine } from "@/lib/api/admin";
import type { Cuisine } from "@/lib/api/types";
import { useI18n } from "@/lib/i18n/I18nProvider";

import { CuisineDialog } from "./CuisineDialog";
import {
  adminButtonClass,
  AdminHeader,
  AdminLoaded,
  adminPrimaryClass,
  EmptyState,
  ListHead,
  Row as ListRow,
  Rows,
} from "./ui";

/** Photo, English name, Khmer name, actions. On a phone the photo and the two names share the top of a card. */
const COLUMNS = "grid-cols-[3rem_minmax(0,1fr)] md:grid-cols-[3.5rem_minmax(0,1.1fr)_minmax(0,1fr)_auto]";
/** Delete in the admin pill look; red-800 on white is 8:1. */
const adminDangerClass =
  "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full border border-red-200 bg-white px-3.5 py-1.5 text-sm font-semibold text-red-800 shadow-sm transition duration-200 hover:border-red-300 hover:bg-red-50 active:scale-[0.97] max-md:min-h-11";
const touchButtonClass = `${adminButtonClass} max-md:min-h-11`;

/** Lower case, and without Latin accents, so "cafe" finds "Café". Khmer letters are not touched. */
const fold = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function Cuisines() {
  const { t } = useI18n();
  const list = useResource(listAdminCuisines, "cuisines");
  const { notice, succeed, clear } = useNotice();
  const [query, setQuery] = useState("");
  const done = (message: Parameters<typeof succeed>[0]) => {
    succeed(message, { focus: true });
    list.reload();
  };
  const total = list.data?.length;
  return (
    <>
      <AdminHeader
        title={t("admin.nav.cuisines")}
        description={t("admin.cuisines.subtitle")}
        actions={
          <>
            {total !== undefined && (
              <span className="rounded-full bg-peach px-3.5 py-2 text-sm font-semibold text-brand-deep">
                {t("admin.cuisines.count", { count: total })}
              </span>
            )}
            <CuisineDialog
              trigger={
                <>
                  <PlusIcon className="size-4" />
                  {t("admin.cuisines.add")}
                </>
              }
              triggerClassName={`${adminPrimaryClass} min-h-11 px-6`}
              onSubmit={async (nameEn, nameKm) => {
                clear();
                await createCuisine(nameEn, nameKm);
                return () => done("admin.cuisines.added");
              }}
            />
          </>
        }
      />
      <Notice notice={notice} />
      <AdminLoaded resource={list}>
        {(cuisines) => <Directory cuisines={cuisines} query={query} onQuery={setQuery} onDone={done} onStart={clear} />}
      </AdminLoaded>
    </>
  );
}

interface DirectoryProps {
  cuisines: Cuisine[];
  query: string;
  onQuery: (query: string) => void;
  onDone: (message: "admin.cuisines.saved" | "admin.cuisines.deleted") => void;
  onStart: () => void;
}

function Directory({ cuisines, query, onQuery, onDone, onStart }: DirectoryProps) {
  const { t } = useI18n();
  const needle = fold(query.trim());
  const shown = useMemo(
    () =>
      needle ? cuisines.filter((c) => fold(c.nameEn).includes(needle) || fold(c.nameKm).includes(needle)) : cuisines,
    [cuisines, needle],
  );
  if (cuisines.length === 0) {
    return (
      <EmptyState
        title={t("admin.cuisines.none")}
        body={t("admin.cuisines.noneBody")}
        icon={<BowlIcon className="size-6" />}
      />
    );
  }
  return (
    <section className="min-w-0 space-y-4">
      <h2 className="sr-only">{t("admin.cuisines.listTitle")}</h2>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <Search query={query} onQuery={onQuery} />
        {/* Announced politely as the list narrows; not a role=status, which the page keeps for its one notice. */}
        <p aria-live="polite" className="text-sm font-medium text-ink-warm">
          {needle ? t("admin.cuisines.matching", { shown: shown.length, total: cuisines.length }) : ""}
        </p>
      </div>
      {shown.length === 0 ? (
        <EmptyState
          title={t("admin.cuisines.noMatch", { query: query.trim() })}
          body={t("admin.cuisines.noMatchBody")}
          icon={<SearchIcon className="size-6" />}
          action={
            <button type="button" className={`${adminButtonClass} mt-2 min-h-11 px-5`} onClick={() => onQuery("")}>
              {t("admin.cuisines.showAll")}
            </button>
          }
        />
      ) : (
        <div>
          <ListHead
            columns={COLUMNS}
            labels={["", t("admin.cuisines.english"), t("admin.cuisines.khmer"), t("admin.actions")]}
          />
          <Rows>
            {shown.map((c) => (
              <Row key={c.id} cuisine={c} onDone={onDone} onStart={onStart} />
            ))}
          </Rows>
        </div>
      )}
    </section>
  );
}

function Search({ query, onQuery }: { query: string; onQuery: (query: string) => void }) {
  const { t } = useI18n();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="relative w-full sm:max-w-md">
      <label htmlFor={id} className="sr-only">
        {t("admin.cuisines.searchLabel")}
      </label>
      <SearchIcon className="pointer-events-none absolute top-1/2 left-4 size-[1.125rem] -translate-y-1/2 text-ink-warm" />
      <input
        ref={input}
        id={id}
        type="search"
        value={query}
        onChange={(e) => onQuery(e.target.value)}
        placeholder={t("admin.cuisines.searchPlaceholder")}
        autoComplete="off"
        className="h-12 w-full rounded-full border border-line bg-white pr-12 pl-11 text-base text-ink shadow-sm transition-[border-color,box-shadow] duration-200 placeholder:text-ink-warm hover:border-coral-mid focus:border-brand-deep focus:ring-4 focus:ring-brand/15 [&::-webkit-search-cancel-button]:hidden"
      />
      {query && (
        <button
          type="button"
          aria-label={t("admin.cuisines.clearSearch")}
          onClick={() => {
            onQuery("");
            input.current?.focus();
          }}
          className="absolute top-1/2 right-2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-ink-warm transition-colors hover:bg-peach hover:text-brand-deep"
        >
          <CloseIcon className="size-4" />
        </button>
      )}
    </div>
  );
}

/** The home page's stock photo for a cuisine (CHORE-024) or a bowl; decoration, never the cuisine's own picture. */
function Thumb({ slug }: { slug: string }) {
  const photo = cuisinePhoto(slug);
  const size = "size-12 shrink-0 rounded-2xl max-md:row-span-2 max-md:self-center md:size-14";
  return photo ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={photo}
      alt=""
      loading="lazy"
      className={`${size} object-cover shadow-[0_6px_14px_-8px_rgb(41_35_31/0.6)] ring-1 ring-line`}
    />
  ) : (
    <span
      aria-hidden="true"
      className={`${size} grid place-items-center bg-[linear-gradient(145deg,#fce9dc,#f6d6c8)] text-brand-deep`}
    >
      <BowlIcon className="size-5" />
    </span>
  );
}

interface RowProps {
  cuisine: Cuisine;
  onDone: (message: "admin.cuisines.saved" | "admin.cuisines.deleted") => void;
  onStart: () => void;
}

function Row({ cuisine, onDone, onStart }: RowProps) {
  const { t } = useI18n();
  return (
    <ListRow columns={COLUMNS}>
      <Thumb slug={cuisine.slug} />
      <p className="min-w-0 font-semibold break-words text-ink max-md:self-end">{cuisine.nameEn}</p>
      <p lang="km" className="min-w-0 break-words text-ink max-md:self-start max-md:text-sm">
        {cuisine.nameKm}
      </p>
      <div className="grid grid-cols-2 gap-2 max-md:col-span-full max-md:pt-1 md:flex md:justify-end">
        <CuisineDialog
          cuisine={cuisine}
          trigger={
            <>
              <PencilIcon className="size-4" />
              <Named label={t("admin.cuisines.rename")} name={cuisine.nameEn} />
            </>
          }
          triggerClassName={touchButtonClass}
          onSubmit={async (nameEn, nameKm) => {
            onStart();
            await renameCuisine(cuisine.id, nameEn, nameKm);
            return () => onDone("admin.cuisines.saved");
          }}
        />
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
    </ListRow>
  );
}
