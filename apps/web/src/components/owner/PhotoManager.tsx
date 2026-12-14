"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { cardClass } from "@/components/ui/styles";
import { useFocusFirstInvalid } from "@/components/ui/useFocusFirstInvalid";
import { errorMessageKey, ownerFieldErrors } from "@/lib/api/errorMessages";
import {
  deleteImage,
  listImages,
  reorderImages,
  setCoverImage,
  updateImage,
  uploadImage,
} from "@/lib/api/owner";
import type { OwnerImage } from "@/lib/api/types";
import type { FieldErrors } from "@/lib/auth/validation";
import { useI18n } from "@/lib/i18n/I18nProvider";

import { ConfirmDialog } from "./ConfirmDialog";
import { Loaded } from "./Loaded";
import { moved, MoveButtons } from "./MoveButtons";
import { Notice, useNotice } from "./Notice";
import { dangerButtonClass, Named, smallButtonClass } from "./ui";
import { useDraft } from "./useDraft";
import { useResource } from "./useResource";

const TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024;
const MAX_IMAGES = 20;

const validAlt = (text: string) => text.trim().length > 0 && text.trim().length <= 200;

export function PhotoManager({ restaurantId }: { restaurantId: string }) {
  const { t } = useI18n();
  const images = useResource(() => listImages(restaurantId), restaurantId);
  const { notice, succeed, fail, clear } = useNotice();

  /** Runs a change and reports a failure; the list is loaded again either way it went wrong. */
  async function run(work: () => Promise<void>) {
    clear();
    try {
      await work();
    } catch (err) {
      fail(errorMessageKey(err), { focus: true });
      images.reload();
    }
  }

  return (
    <Loaded resource={images}>
      {(list) => (
        <>
          <p className="text-sm text-stone-600">{t("owner.photos.count", { count: list.length })}</p>
          <Notice notice={notice} />
          {list.length === 0 ? (
            <p>{t("owner.photos.none")}</p>
          ) : (
            <ol className="grid gap-4 sm:grid-cols-2">
              {list.map((image, index) => (
                <Photo
                  key={image.id}
                  restaurantId={restaurantId}
                  image={image}
                  index={index}
                  count={list.length}
                  onSaved={(saved) => {
                    images.setData((all) => all.map((x) => (x.id === saved.id ? saved : x)));
                    succeed("owner.actions.saved");
                  }}
                  onMove={(direction) =>
                    run(async () => images.setData(await reorderImages(restaurantId, moved(list, index, direction))))
                  }
                  onCover={() =>
                    run(async () => {
                      images.setData(await setCoverImage(restaurantId, image.id));
                      succeed("owner.actions.saved", { focus: true });
                    })
                  }
                  onDeleted={() => {
                    succeed("owner.actions.deleted", { focus: true });
                    images.reload();
                  }}
                />
              ))}
            </ol>
          )}
          {list.length < MAX_IMAGES && (
            <UploadForm
              restaurantId={restaurantId}
              onUploaded={(image) => {
                images.setData((all) => [...all, image]);
                succeed("owner.photos.uploaded");
                images.reload();
              }}
            />
          )}
        </>
      )}
    </Loaded>
  );
}

interface PhotoProps {
  restaurantId: string;
  image: OwnerImage;
  index: number;
  count: number;
  onSaved: (image: OwnerImage) => void;
  onMove: (direction: -1 | 1) => void;
  onCover: () => void;
  onDeleted: () => void;
}

const altDraft = (image: OwnerImage) => ({ alt: image.altText });

function Photo({ restaurantId, image, index, count, onSaved, onMove, onCover, onDeleted }: PhotoProps) {
  const { t } = useI18n();
  const { draft, set } = useDraft(image, altDraft);
  const [error, setError] = useState<string>();
  const name = t("owner.photos.number", { number: index + 1 });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!validAlt(draft.alt)) {
      setError(t("owner.photos.altRequired"));
      return;
    }
    setError(undefined);
    try {
      onSaved(await updateImage(restaurantId, image.id, draft.alt.trim()));
    } catch (err) {
      setError(t(errorMessageKey(err)));
    }
  }

  return (
    <li className="space-y-3 overflow-hidden rounded-2xl border border-stone-200 bg-white p-3">
      {/* Served by the API at its stored size; next/image would only add a second proxy hop. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={image.url} alt={image.altText} className="aspect-[4/3] w-full rounded-lg object-cover" />
      <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
        {name}
        {image.cover && (
          <span className="rounded-full bg-amber-50 px-2.5 py-1 text-amber-900">{t("owner.photos.cover")}</span>
        )}
      </p>
      <form onSubmit={save} noValidate className="flex flex-wrap items-end gap-2">
        <Field
          label={t("owner.photos.altText")}
          value={draft.alt}
          onChange={(e) => set({ alt: e.target.value })}
          error={error}
          className="min-w-0 grow"
        />
        <button type="submit" className={smallButtonClass}>
          <Named label={t("owner.photos.saveAlt")} name={name} />
        </button>
      </form>
      <div className="flex flex-wrap gap-2">
        <MoveButtons name={name} index={index} count={count} onMove={onMove} />
        {!image.cover && (
          <button type="button" onClick={onCover} className={smallButtonClass}>
            <Named label={t("owner.photos.setCover")} name={name} />
          </button>
        )}
        <ConfirmDialog
          trigger={<Named label={t("owner.actions.delete")} name={name} />}
          triggerClassName={dangerButtonClass}
          title={t("owner.photos.deleteTitle")}
          body={image.altText}
          confirmLabel={t("owner.actions.delete")}
          onConfirm={async () => {
            await deleteImage(restaurantId, image.id);
            return onDeleted;
          }}
        />
      </div>
    </li>
  );
}

function UploadForm({ restaurantId, onUploaded }: { restaurantId: string; onUploaded: (image: OwnerImage) => void }) {
  const { t } = useI18n();
  const [file, setFile] = useState<File | null>(null);
  const [alt, setAlt] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  /** A new key empties the file input after an upload. */
  const [round, setRound] = useState(0);
  const { notice, fail, clear } = useNotice();
  const form = useFocusFirstInvalid(errors);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    clear();
    const fileError = !file
      ? "owner.photos.needFile"
      : !TYPES.includes(file.type)
        ? "owner.photos.type"
        : file.size > MAX_BYTES
          ? "owner.photos.size"
          : undefined;
    const found: FieldErrors = {
      ...(fileError && { file: fileError }),
      ...(!validAlt(alt) && { altText: "owner.photos.altRequired" as const }),
    };
    setErrors(found);
    if (!file || Object.keys(found).length) return;
    setBusy(true);
    try {
      const image = await uploadImage(restaurantId, file, alt.trim());
      setFile(null);
      setAlt("");
      setRound((n) => n + 1);
      onUploaded(image);
    } catch (err) {
      const fields = ownerFieldErrors(err);
      setErrors(fields);
      fail(errorMessageKey(err), { focus: Object.keys(fields).length === 0 });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form ref={form} onSubmit={onSubmit} noValidate className={`${cardClass} space-y-3`}>
      <h2 className="font-semibold">{t("owner.photos.upload")}</h2>
      <Notice notice={notice} />
      <Field
        key={round}
        label={t("owner.photos.file")}
        type="file"
        accept={TYPES.join(",")}
        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        hint={t("owner.photos.fileHint")}
        error={errors.file && t(errors.file)}
      />
      <Field
        label={t("owner.photos.altText")}
        value={alt}
        onChange={(e) => setAlt(e.target.value)}
        hint={t("owner.photos.altHint")}
        error={errors.altText && t(errors.altText)}
      />
      <Button type="submit" busy={busy}>
        {busy ? t("owner.photos.uploading") : t("owner.photos.uploadButton")}
      </Button>
    </form>
  );
}
