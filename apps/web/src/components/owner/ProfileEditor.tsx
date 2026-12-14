"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { useFocusFirstInvalid } from "@/components/ui/useFocusFirstInvalid";
import { errorMessageKey, ownerFieldErrors } from "@/lib/api/errorMessages";
import { ApiError } from "@/lib/api/errors";
import { listCuisines, updateRestaurant } from "@/lib/api/owner";
import type { OwnerRestaurant } from "@/lib/api/types";
import type { FieldErrors } from "@/lib/auth/validation";
import { useI18n } from "@/lib/i18n/I18nProvider";

import { Loaded } from "./Loaded";
import { Notice, useNotice } from "./Notice";
import { ProfileFields } from "./ProfileFields";
import { profileErrors, toPatch, toProfileDraft } from "./profileModel";
import { useDraft } from "./useDraft";
import { useResource } from "./useResource";

interface Props {
  restaurant: OwnerRestaurant;
  onSaved: (restaurant: OwnerRestaurant) => void;
  /** Loads the restaurant again after a conflicting change. */
  onReload: () => void;
}

export function ProfileEditor({ restaurant, onSaved, onReload }: Props) {
  const { t, href } = useI18n();
  const cuisines = useResource(listCuisines, "cuisines");
  const { draft, set, reset } = useDraft(restaurant, toProfileDraft);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const { notice, succeed, fail, clear } = useNotice();
  const form = useFocusFirstInvalid(errors);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    clear();
    const found = profileErrors(draft);
    setErrors(found);
    if (Object.keys(found).length) return;
    const patch = toPatch(toProfileDraft(restaurant), draft);
    if (Object.keys(patch).length === 0) {
      succeed("owner.actions.saved");
      return;
    }
    setBusy(true);
    try {
      const saved = await updateRestaurant(restaurant.id, patch);
      reset(saved);
      onSaved(saved);
      succeed("owner.actions.saved");
    } catch (err) {
      const fields = ownerFieldErrors(err);
      setErrors(fields);
      fail(errorMessageKey(err), { focus: Object.keys(fields).length === 0 });
      // What was typed stays; the rest is loaded again.
      if (err instanceof ApiError && err.code === "CONCURRENT_MODIFICATION") onReload();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Loaded resource={cuisines}>
      {(list) => (
        <form ref={form} onSubmit={onSubmit} noValidate className="space-y-4">
          <Notice notice={notice} />
          <ProfileFields draft={draft} set={set} errors={errors} cuisines={list} />
          <p className="text-sm break-all text-stone-600">
            {t("owner.profile.webAddress", { path: href(`/restaurants/${restaurant.slug}`) })}
          </p>
          <Button type="submit" busy={busy}>
            {busy ? t("owner.actions.saving") : t("owner.actions.save")}
          </Button>
        </form>
      )}
    </Loaded>
  );
}
