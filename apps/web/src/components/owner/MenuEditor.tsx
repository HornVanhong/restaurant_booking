"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { Field, SelectField, TextAreaField } from "@/components/ui/Field";
import { cardClass } from "@/components/ui/styles";
import { useFocusFirstInvalid } from "@/components/ui/useFocusFirstInvalid";
import { errorMessageKey, ownerFieldErrors } from "@/lib/api/errorMessages";
import { ApiError } from "@/lib/api/errors";
import {
  createItem,
  createSection,
  deleteItem,
  deleteSection,
  getOwnerMenu,
  reorderItems,
  reorderSections,
  updateItem,
  updateSection,
} from "@/lib/api/owner";
import type { OwnerMenuItem, OwnerMenuSection } from "@/lib/api/types";
import type { FieldErrors } from "@/lib/auth/validation";
import { formatMoney } from "@/lib/i18n/format";
import { useI18n } from "@/lib/i18n/I18nProvider";

import { ConfirmDialog } from "./ConfirmDialog";
import { Disclosure } from "./Disclosure";
import { Loaded } from "./Loaded";
import { moved, MoveButtons } from "./MoveButtons";
import { Notice, useNotice } from "./Notice";
import { normalizeAmount } from "./price";
import { dangerButtonClass, Named, smallButtonClass } from "./ui";
import { useResource } from "./useResource";

export function MenuEditor({ restaurantId }: { restaurantId: string }) {
  const { t } = useI18n();
  const menu = useResource(() => getOwnerMenu(restaurantId), restaurantId);
  const { notice, succeed, fail, clear } = useNotice();

  const done = (message: "owner.actions.saved" | "owner.actions.deleted" = "owner.actions.saved") => {
    succeed(message);
    menu.reload();
  };

  /** A change made from a button. A 404 or 409 means the menu changed somewhere else. */
  async function run(work: () => Promise<unknown>) {
    clear();
    try {
      await work();
      menu.reload();
    } catch (err) {
      const stale = err instanceof ApiError && (err.status === 404 || err.status === 409);
      fail(stale ? "owner.menu.changed" : errorMessageKey(err), { focus: true });
      menu.reload();
    }
  }

  return (
    <Loaded resource={menu}>
      {({ sections }) => (
        <>
          <Notice notice={notice} />
          {sections.length === 0 && <p>{t("owner.menu.none")}</p>}
          {sections.map((section, index) => (
            <Section
              key={section.id}
              restaurantId={restaurantId}
              section={section}
              sections={sections}
              index={index}
              run={run}
              done={done}
            />
          ))}
          <section className={cardClass}>
            <h2 className="mb-3 font-semibold">{t("owner.menu.addSection")}</h2>
            <SectionForm
              submitLabel={t("owner.menu.addSection")}
              onSubmit={async (body) => {
                await createSection(restaurantId, body);
                done();
              }}
              reset
            />
          </section>
        </>
      )}
    </Loaded>
  );
}

interface SectionProps {
  restaurantId: string;
  section: OwnerMenuSection;
  sections: OwnerMenuSection[];
  index: number;
  run: (work: () => Promise<unknown>) => void;
  done: (message?: "owner.actions.saved" | "owner.actions.deleted") => void;
}

function Section({ restaurantId, section, sections, index, run, done }: SectionProps) {
  const { t, locale } = useI18n();
  const name = section.name;
  return (
    <section className={`${cardClass} space-y-3`}>
      <div>
        <h2 className="font-display text-xl break-words">{name}</h2>
        {section.description && <p className="text-sm text-stone-600">{section.description}</p>}
        {!section.visible && <p className="text-sm font-medium text-amber-900">{t("owner.menu.hidden")}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        <MoveButtons
          name={name}
          index={index}
          count={sections.length}
          onMove={(direction) => run(() => reorderSections(restaurantId, moved(sections, index, direction)))}
        />
        <button
          type="button"
          className={smallButtonClass}
          onClick={() => run(() => updateSection(restaurantId, section.id, { visible: !section.visible }))}
        >
          <Named label={t(section.visible ? "owner.menu.hide" : "owner.menu.show")} name={name} />
        </button>
        <Disclosure trigger={<Named label={t("owner.actions.edit")} name={name} />} triggerClassName={smallButtonClass}>
          {(close) => (
            <SectionForm
              initial={section}
              submitLabel={t("owner.actions.save")}
              onCancel={close}
              onSubmit={async (body) => {
                await updateSection(restaurantId, section.id, body);
                close();
                done();
              }}
            />
          )}
        </Disclosure>
        <ConfirmDialog
          trigger={<Named label={t("owner.actions.delete")} name={name} />}
          triggerClassName={dangerButtonClass}
          title={t("owner.menu.deleteSectionTitle")}
          body={t("owner.menu.deleteSectionBody", { count: section.items.length })}
          confirmLabel={t("owner.actions.delete")}
          onConfirm={async () => {
            await deleteSection(restaurantId, section.id);
            return () => done("owner.actions.deleted");
          }}
        />
      </div>

      {section.items.length === 0 ? (
        <p className="text-sm text-stone-600">{t("owner.menu.noItems")}</p>
      ) : (
        <ul className="divide-y divide-stone-200 border-t border-stone-200">
          {section.items.map((item, i) => (
            <li key={item.id} className="space-y-2 py-3">
              <div className="flex flex-wrap justify-between gap-2">
                <p className="font-medium break-words">{item.name}</p>
                <p>{formatMoney(item.price, locale)}</p>
              </div>
              {item.description && <p className="text-sm text-stone-600">{item.description}</p>}
              {!item.visible && <p className="text-sm font-medium text-amber-900">{t("owner.menu.hidden")}</p>}
              <div className="flex flex-wrap gap-2">
                <MoveButtons
                  name={item.name}
                  index={i}
                  count={section.items.length}
                  onMove={(direction) =>
                    run(() => reorderItems(restaurantId, section.id, moved(section.items, i, direction)))
                  }
                />
                <button
                  type="button"
                  className={smallButtonClass}
                  onClick={() => run(() => updateItem(restaurantId, item.id, { visible: !item.visible }))}
                >
                  <Named label={t(item.visible ? "owner.menu.hide" : "owner.menu.show")} name={item.name} />
                </button>
                <Disclosure
                  trigger={<Named label={t("owner.actions.edit")} name={item.name} />}
                  triggerClassName={smallButtonClass}
                >
                  {(close) => (
                    <ItemForm
                      initial={item}
                      sections={sections}
                      submitLabel={t("owner.actions.save")}
                      onCancel={close}
                      onSubmit={async ({ sectionId, ...body }) => {
                        await updateItem(restaurantId, item.id, {
                          ...body,
                          ...(sectionId !== item.sectionId && { sectionId }),
                        });
                        close();
                        done();
                      }}
                    />
                  )}
                </Disclosure>
                <ConfirmDialog
                  trigger={<Named label={t("owner.actions.delete")} name={item.name} />}
                  triggerClassName={dangerButtonClass}
                  title={t("owner.menu.deleteItemTitle")}
                  body={item.name}
                  confirmLabel={t("owner.actions.delete")}
                  onConfirm={async () => {
                    await deleteItem(restaurantId, item.id);
                    return () => done("owner.actions.deleted");
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      <Disclosure trigger={<Named label={t("owner.menu.addItem")} name={name} />} triggerClassName={smallButtonClass}>
        {(close) => (
          <ItemForm
            submitLabel={t("owner.menu.addItem")}
            onCancel={close}
            onSubmit={async ({ name, description, price }) => {
              await createItem(restaurantId, section.id, { name, description, price });
              close();
              done();
            }}
          />
        )}
      </Disclosure>
    </section>
  );
}

/** Shared submit handling of the two menu forms. */
function useSubmit() {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const { notice, fail, clear } = useNotice();
  const form = useFocusFirstInvalid(errors);

  async function submit(found: FieldErrors, work: () => Promise<void>) {
    if (busy) return false;
    clear();
    setErrors(found);
    if (Object.keys(found).length) return false;
    setBusy(true);
    try {
      await work();
      return true;
    } catch (err) {
      const fields = ownerFieldErrors(err);
      setErrors(fields);
      fail(errorMessageKey(err), { focus: Object.keys(fields).length === 0 });
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { errors, busy, notice, form, submit };
}

interface SectionFormProps {
  initial?: OwnerMenuSection;
  submitLabel: string;
  onSubmit: (body: { name: string; description: string | null }) => Promise<void>;
  onCancel?: () => void;
  /** Empty the form after saving. */
  reset?: boolean;
}

function SectionForm({ initial, submitLabel, onSubmit, onCancel, reset }: SectionFormProps) {
  const { t } = useI18n();
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const { errors, busy, notice, form, submit } = useSubmit();

  async function onForm(e: React.FormEvent) {
    e.preventDefault();
    const found: FieldErrors = {
      ...((!name.trim() || name.trim().length > 80) && { name: "owner.menu.nameRequired" as const }),
      ...(description.trim().length > 300 && { description: "owner.fieldError.description" as const }),
    };
    const saved = await submit(found, () =>
      onSubmit({ name: name.trim(), description: description.trim() || null }),
    );
    if (saved && reset) {
      setName("");
      setDescription("");
    }
  }

  return (
    <form ref={form} onSubmit={onForm} noValidate className="space-y-3">
      <Notice notice={notice} />
      <Field
        label={t("owner.menu.sectionName")}
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={errors.name && t(errors.name)}
      />
      <Field
        label={t("owner.menu.description")}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        error={errors.description && t(errors.description)}
      />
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

interface ItemBody {
  name: string;
  description: string | null;
  price: { amount: string; currency: "USD" };
  sectionId: string;
}

interface ItemFormProps {
  initial?: OwnerMenuItem;
  sections?: OwnerMenuSection[];
  submitLabel: string;
  onSubmit: (body: ItemBody) => Promise<void>;
  onCancel: () => void;
}

function ItemForm({ initial, sections, submitLabel, onSubmit, onCancel }: ItemFormProps) {
  const { t } = useI18n();
  const [name, setName] = useState(initial?.name ?? "");
  const [price, setPrice] = useState(initial?.price.amount ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [sectionId, setSectionId] = useState(initial?.sectionId ?? "");
  const { errors, busy, notice, form, submit } = useSubmit();

  function onForm(e: React.FormEvent) {
    e.preventDefault();
    const amount = normalizeAmount(price);
    const found: FieldErrors = {
      ...((!name.trim() || name.trim().length > 120) && { name: "owner.menu.nameRequired" as const }),
      ...(amount === null && { "price.amount": "owner.menu.priceError" as const }),
      ...(description.trim().length > 500 && { description: "owner.fieldError.description" as const }),
    };
    void submit(found, () =>
      onSubmit({
        name: name.trim(),
        description: description.trim() || null,
        price: { amount: amount!, currency: "USD" },
        sectionId,
      }),
    );
  }

  return (
    <form ref={form} onSubmit={onForm} noValidate className="space-y-3">
      <Notice notice={notice} />
      <Field
        label={t("owner.menu.itemName")}
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={errors.name && t(errors.name)}
      />
      <Field
        label={t("owner.menu.price")}
        inputMode="decimal"
        value={price}
        onChange={(e) => setPrice(e.target.value)}
        hint={t("owner.menu.priceHint")}
        error={errors["price.amount"] && t(errors["price.amount"])}
      />
      <TextAreaField
        label={t("owner.menu.description")}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        error={errors.description && t(errors.description)}
        rows={2}
      />
      {sections && (
        <SelectField
          label={t("owner.menu.section")}
          value={sectionId}
          onChange={(e) => setSectionId(e.target.value)}
          error={errors.sectionId && t(errors.sectionId)}
        >
          {sections.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </SelectField>
      )}
      <div className="flex gap-3">
        <Button type="submit" busy={busy}>
          {busy ? t("owner.actions.saving") : submitLabel}
        </Button>
        <Button type="button" variant="secondary" onClick={onCancel}>
          {t("owner.actions.cancel")}
        </Button>
      </div>
    </form>
  );
}
