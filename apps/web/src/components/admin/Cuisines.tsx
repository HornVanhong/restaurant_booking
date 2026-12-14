"use client";

import { useState } from "react";

import { ConfirmDialog } from "@/components/owner/ConfirmDialog";
import { Loaded } from "@/components/owner/Loaded";
import { Notice, useNotice } from "@/components/owner/Notice";
import { dangerButtonClass, Named, PageTitle, smallButtonClass } from "@/components/owner/ui";
import { useResource } from "@/components/owner/useResource";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { cardClass } from "@/components/ui/styles";
import { createCuisine, deleteCuisine, listAdminCuisines, renameCuisine } from "@/lib/api/admin";
import { errorMessageKey } from "@/lib/api/errorMessages";
import type { Cuisine } from "@/lib/api/types";
import { useI18n } from "@/lib/i18n/I18nProvider";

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
      <PageTitle>{t("admin.nav.cuisines")}</PageTitle>
      <Notice notice={notice} />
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
      <Loaded resource={list}>
        {(cuisines) =>
          cuisines.length === 0 ? (
            <p>{t("admin.cuisines.none")}</p>
          ) : (
            <ul className="space-y-3">
              {cuisines.map((c) => (
                <Row key={c.id} cuisine={c} onDone={done} onStart={clear} onError={(err) => fail(errorMessageKey(err))} />
              ))}
            </ul>
          )
        }
      </Loaded>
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
  return (
    <li className={`${cardClass} space-y-3`}>
      <p className="flex flex-wrap gap-x-4 break-words">
        <span className="font-medium">{cuisine.nameEn}</span>
        <span lang="km">{cuisine.nameKm}</span>
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={smallButtonClass} aria-expanded={editing} onClick={() => setEditing((e) => !e)}>
          <Named label={t("admin.cuisines.rename")} name={cuisine.nameEn} />
        </button>
        <ConfirmDialog
          trigger={<Named label={t("admin.cuisines.delete")} name={cuisine.nameEn} />}
          triggerClassName={dangerButtonClass}
          title={t("admin.cuisines.deleteTitle", { name: cuisine.nameEn })}
          confirmLabel={t("admin.cuisines.delete")}
          onConfirm={async () => {
            await deleteCuisine(cuisine.id);
            return () => onDone("admin.cuisines.deleted");
          }}
        />
      </div>
      {editing && (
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
        />
      )}
    </li>
  );
}

interface FormProps {
  initial?: Cuisine;
  submitLabel: string;
  onStart: () => void;
  onSubmit: (nameEn: string, nameKm: string) => Promise<void>;
  onError: (err: unknown) => void;
  resetAfter?: boolean;
}

function CuisineForm({ initial, submitLabel, onStart, onSubmit, onError, resetAfter }: FormProps) {
  const { t } = useI18n();
  const [nameEn, setNameEn] = useState(initial?.nameEn ?? "");
  const [nameKm, setNameKm] = useState(initial?.nameKm ?? "");
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const bad = (value: string) => !value.trim() || [...value.trim()].length > 60;
  return (
    <form
      noValidate
      className="flex flex-wrap items-start gap-3"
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
      <Button type="submit" variant="secondary" busy={busy} className="mt-6">
        {submitLabel}
      </Button>
    </form>
  );
}
