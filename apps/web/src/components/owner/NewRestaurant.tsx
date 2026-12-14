"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { RequireRole } from "@/components/auth/RequireRole";
import { Button } from "@/components/ui/Button";
import { textLinkClass } from "@/components/ui/styles";
import { useFocusFirstInvalid } from "@/components/ui/useFocusFirstInvalid";
import { errorMessageKey, ownerFieldErrors } from "@/lib/api/errorMessages";
import { createRestaurant, listCuisines } from "@/lib/api/owner";
import type { OwnerRestaurant } from "@/lib/api/types";
import type { FieldErrors } from "@/lib/auth/validation";
import { useI18n } from "@/lib/i18n/I18nProvider";

import { Loaded } from "./Loaded";
import { Notice, useNotice } from "./Notice";
import { ProfileFields } from "./ProfileFields";
import { profileErrors, toCreateBody, toProfileDraft } from "./profileModel";
import { PageTitle } from "./ui";
import { useDraft } from "./useDraft";
import { useResource } from "./useResource";

export function NewRestaurant() {
  return (
    <RequireRole roles={["RESTAURANT_OWNER"]}>
      <CreateForm />
    </RequireRole>
  );
}

const EMPTY: OwnerRestaurant | null = null;

function CreateForm() {
  const { t, href } = useI18n();
  const router = useRouter();
  const cuisines = useResource(listCuisines, "cuisines");
  const { draft, set, reset } = useDraft(EMPTY, toProfileDraft);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const { notice, fail, clear } = useNotice();
  const form = useFocusFirstInvalid(errors);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    clear();
    const found = profileErrors(draft);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const created = await createRestaurant(toCreateBody(draft));
      reset(EMPTY);
      router.push(href(`/owner/restaurants/${created.id}`));
    } catch (err) {
      const fields = ownerFieldErrors(err);
      setErrors(fields);
      fail(errorMessageKey(err), { focus: Object.keys(fields).length === 0 });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-10 sm:px-6">
      <p>
        <Link href={href("/owner")} className={textLinkClass}>
          {t("owner.back")}
        </Link>
      </p>
      <PageTitle>{t("owner.newTitle")}</PageTitle>
      <p className="text-stone-600">{t("owner.newIntro")}</p>
      <Loaded resource={cuisines}>
        {(list) => (
          <form ref={form} onSubmit={onSubmit} noValidate className="space-y-4">
            <Notice notice={notice} />
            <ProfileFields draft={draft} set={set} errors={errors} cuisines={list} />
            <Button type="submit" busy={busy}>
              {busy ? t("owner.creating") : t("owner.create")}
            </Button>
          </form>
        )}
      </Loaded>
    </div>
  );
}
