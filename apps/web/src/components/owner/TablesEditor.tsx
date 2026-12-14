"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { cardClass } from "@/components/ui/styles";
import { useFocusFirstInvalid } from "@/components/ui/useFocusFirstInvalid";
import { errorMessageKey, ownerFieldErrors } from "@/lib/api/errorMessages";
import { ApiError } from "@/lib/api/errors";
import { createTable, deleteTable, listTables, updateTable } from "@/lib/api/owner";
import type { DiningTable } from "@/lib/api/types";
import type { FieldErrors } from "@/lib/auth/validation";
import { useI18n } from "@/lib/i18n/I18nProvider";

import { ConfirmDialog } from "./ConfirmDialog";
import { Disclosure } from "./Disclosure";
import { Loaded } from "./Loaded";
import { Notice, type NoticeState, useNotice } from "./Notice";
import { dangerButtonClass, Named, smallButtonClass } from "./ui";
import { useResource } from "./useResource";

type Succeed = ReturnType<typeof useNotice>["succeed"];

export function TablesEditor({ restaurantId }: { restaurantId: string }) {
  const { t } = useI18n();
  const tables = useResource(() => listTables(restaurantId), restaurantId);
  const { notice, succeed, fail } = useNotice();

  return (
    <Loaded resource={tables}>
      {(list) => (
        <>
          <Notice notice={notice} />
          {list.length === 0 ? (
            <p>{t("owner.tables.none")}</p>
          ) : (
            <ul className="space-y-3">
              {list.map((table) => (
                <TableRow
                  key={table.id}
                  restaurantId={restaurantId}
                  table={table}
                  reload={tables.reload}
                  succeed={succeed}
                  fail={fail}
                />
              ))}
            </ul>
          )}
          <section className={cardClass}>
            <h2 className="mb-3 font-semibold">{t("owner.tables.add")}</h2>
            <TableForm
              submitLabel={t("owner.tables.addButton")}
              onSubmit={async (body) => {
                await createTable(restaurantId, body);
                succeed("owner.tables.added");
                tables.reload();
              }}
              reset
            />
          </section>
        </>
      )}
    </Loaded>
  );
}

interface RowProps {
  restaurantId: string;
  table: DiningTable;
  reload: () => void;
  succeed: Succeed;
  fail: (message: NoticeState["message"], options?: { focus?: boolean }) => void;
}

function TableRow({ restaurantId, table, reload, succeed, fail }: RowProps) {
  const { t } = useI18n();
  const [inUse, setInUse] = useState(false);
  const name = t("owner.tables.name", { label: table.label });

  async function setActive(active: boolean) {
    await updateTable(restaurantId, table.id, { active });
    return () => {
      setInUse(false);
      succeed(active ? "owner.tables.activated" : "owner.tables.deactivated", { focus: true });
      reload();
    };
  }

  const deactivate = (
    <ConfirmDialog
      trigger={<Named label={t("owner.tables.deactivate")} name={name} />}
      triggerClassName={smallButtonClass}
      title={t("owner.tables.deactivateTitle")}
      body={t("owner.tables.deactivateBody")}
      confirmLabel={t("owner.tables.deactivate")}
      onConfirm={() => setActive(false)}
    />
  );

  return (
    <li className={`${cardClass} space-y-3`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold break-words">{name}</h2>
        <p className="text-sm text-stone-600">{t(table.active ? "owner.tables.active" : "owner.tables.inactive")}</p>
      </div>
      <p className="text-sm text-stone-600">
        {t("owner.tables.seats", { min: table.minCapacity, max: table.capacity })}
        {table.area ? ` · ${table.area}` : ""}
      </p>
      {inUse && (
        <p role="alert" className="text-sm text-red-700">
          {t("errors.TABLE_IN_USE")}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Disclosure trigger={<Named label={t("owner.actions.edit")} name={name} />} triggerClassName={smallButtonClass}>
          {(close) => (
            <TableForm
              initial={table}
              submitLabel={t("owner.actions.save")}
              onCancel={close}
              onSubmit={async (body) => {
                await updateTable(restaurantId, table.id, body);
                close();
                succeed("owner.actions.saved");
                reload();
              }}
            />
          )}
        </Disclosure>
        {table.active ? (
          deactivate
        ) : (
          <button
            type="button"
            className={smallButtonClass}
            onClick={() =>
              setActive(true).then(
                (done) => done(),
                (err: unknown) => fail(errorMessageKey(err), { focus: true }),
              )
            }
          >
            <Named label={t("owner.tables.activate")} name={name} />
          </button>
        )}
        <ConfirmDialog
          trigger={<Named label={t("owner.actions.delete")} name={name} />}
          triggerClassName={dangerButtonClass}
          title={t("owner.tables.deleteTitle")}
          body={name}
          confirmLabel={t("owner.actions.delete")}
          onConfirm={async () => {
            try {
              await deleteTable(restaurantId, table.id);
            } catch (err) {
              // A used table stays; offer to deactivate it instead.
              if (err instanceof ApiError && err.code === "TABLE_IN_USE") return () => setInUse(true);
              throw err;
            }
            return () => {
              succeed("owner.actions.deleted", { focus: true });
              reload();
            };
          }}
        />
      </div>
    </li>
  );
}

interface TableBody {
  label: string;
  minCapacity: number;
  capacity: number;
  area: string | null;
}

interface FormProps {
  initial?: DiningTable;
  submitLabel: string;
  onSubmit: (body: TableBody) => Promise<void>;
  onCancel?: () => void;
  reset?: boolean;
}

const whole = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text) : NaN);

function TableForm({ initial, submitLabel, onSubmit, onCancel, reset }: FormProps) {
  const { t } = useI18n();
  const start = {
    label: initial?.label ?? "",
    minCapacity: initial ? String(initial.minCapacity) : "1",
    capacity: initial ? String(initial.capacity) : "",
    area: initial?.area ?? "",
  };
  const [draft, setDraft] = useState(start);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const { notice, fail, clear } = useNotice();
  const form = useFocusFirstInvalid(errors);
  const set = (change: Partial<typeof start>) => setDraft((d) => ({ ...d, ...change }));
  const error = (field: string) => (errors[field] ? t(errors[field]) : undefined);

  async function onForm(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    clear();
    const label = draft.label.trim();
    const capacity = whole(draft.capacity);
    const min = draft.minCapacity.trim() ? whole(draft.minCapacity) : 1;
    const capacityOk = capacity >= 1 && capacity <= 50;
    const found: FieldErrors = {
      ...((!label || label.length > 20) && { label: "owner.tables.labelError" as const }),
      ...(!capacityOk && { capacity: "owner.tables.capacityError" as const }),
      ...(!(min >= 1 && min <= (capacityOk ? capacity : 50)) && { minCapacity: "owner.tables.minError" as const }),
      ...(draft.area.trim().length > 50 && { area: "owner.tables.areaError" as const }),
    };
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await onSubmit({ label, minCapacity: min, capacity, area: draft.area.trim() || null });
      if (reset) setDraft(start);
    } catch (err) {
      const fields: FieldErrors =
        err instanceof ApiError && err.code === "TABLE_LABEL_TAKEN"
          ? { label: "errors.TABLE_LABEL_TAKEN" }
          : ownerFieldErrors(err);
      setErrors(fields);
      if (Object.keys(fields).length === 0) fail(errorMessageKey(err), { focus: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form ref={form} onSubmit={onForm} noValidate className="space-y-3">
      <Notice notice={notice} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          label={t("owner.tables.label")}
          value={draft.label}
          onChange={(e) => set({ label: e.target.value })}
          error={error("label")}
        />
        <Field
          label={t("owner.tables.area")}
          value={draft.area}
          onChange={(e) => set({ area: e.target.value })}
          error={error("area")}
        />
        <Field
          label={t("owner.tables.minCapacity")}
          type="number"
          inputMode="numeric"
          value={draft.minCapacity}
          onChange={(e) => set({ minCapacity: e.target.value })}
          error={error("minCapacity")}
        />
        <Field
          label={t("owner.tables.capacity")}
          type="number"
          inputMode="numeric"
          value={draft.capacity}
          onChange={(e) => set({ capacity: e.target.value })}
          error={error("capacity")}
        />
      </div>
      <div className="flex gap-3">
        <Button type="submit" busy={busy}>
          {busy ? t("owner.actions.saving") : submitLabel}
        </Button>
        {onCancel && (
          <Button type="button" variant="secondary" onClick={onCancel}>
            {t("owner.actions.cancel")}
          </Button>
        )}
      </div>
    </form>
  );
}
