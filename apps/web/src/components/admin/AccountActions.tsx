"use client";

import { useEffect, useState } from "react";

import { ConfirmDialog } from "@/components/owner/ConfirmDialog";
import { dangerButtonClass, smallButtonClass } from "@/components/owner/ui";
import { issuePasswordLink, reactivateUser, suspendUser, type ResetLink, type UserDetail } from "@/lib/api/admin";
import { ApiError } from "@/lib/api/errors";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { MessageKey } from "@/lib/i18n/translate";

import { ResetLinkPanel } from "./ResetLinkPanel";

interface Props {
  user: UserDetail;
  /** The signed-in administrator's own account can't be suspended. */
  own: boolean;
  onChanged: (updated: UserDetail, message: MessageKey) => void;
  onStale: () => void;
}

export function AccountActions({ user, own, onChanged, onStale }: Props) {
  const { t } = useI18n();
  const [link, setLink] = useState<ResetLink | null>(null);
  // A kept page is hidden, not discarded: forget the link when leaving.
  useEffect(() => () => setLink(null), []);

  async function act<T>(work: () => Promise<T>, then: (result: T) => void) {
    try {
      const result = await work();
      return () => then(result);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) return onStale;
      throw err;
    }
  }

  return (
    <div className="space-y-4">
      {own && <p className="text-sm text-stone-600">{t("admin.users.self")}</p>}
      <div className="flex flex-wrap gap-2">
        {user.status === "ACTIVE" ? (
          <>
            <ConfirmDialog
              trigger={t("admin.users.passwordLink")}
              triggerClassName={smallButtonClass}
              title={t("admin.users.passwordLinkTitle")}
              body={t("admin.users.passwordLinkBody")}
              confirmLabel={t("admin.users.passwordLink")}
              onConfirm={() => act(() => issuePasswordLink(user.id), setLink)}
            />
            {!own && (
              <ConfirmDialog
                trigger={t("admin.users.suspend")}
                triggerClassName={dangerButtonClass}
                title={t("admin.users.suspendTitle")}
                body={
                  user.role === "RESTAURANT_OWNER"
                    ? `${t("admin.users.suspendBody")} ${t("admin.users.ownerWarning")}`
                    : t("admin.users.suspendBody")
                }
                confirmLabel={t("admin.users.suspend")}
                reason={{
                  label: t("admin.users.suspendReason"),
                  hint: t("admin.users.suspendHint"),
                  error: t("admin.review.reasonRequired"),
                }}
                onConfirm={(reason) =>
                  act(
                    () => suspendUser(user.id, reason),
                    (updated) => {
                      setLink(null);
                      onChanged(updated, "admin.users.suspended");
                    },
                  )
                }
              />
            )}
          </>
        ) : (
          <ConfirmDialog
            trigger={t("admin.users.reactivate")}
            triggerClassName={smallButtonClass}
            title={t("admin.users.reactivateTitle")}
            confirmLabel={t("admin.users.reactivate")}
            onConfirm={() =>
              act(
                () => reactivateUser(user.id),
                (updated) => onChanged(updated, "admin.users.reactivated"),
              )
            }
          />
        )}
      </div>
      {link && <ResetLinkPanel link={link} name={user.displayName} language={user.preferredLocale} />}
    </div>
  );
}
