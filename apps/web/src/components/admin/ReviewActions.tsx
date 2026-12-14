"use client";

import { ConfirmDialog } from "@/components/owner/ConfirmDialog";
import { dangerButtonClass, smallButtonClass } from "@/components/owner/ui";
import { moderate, type AdminRestaurant } from "@/lib/api/admin";
import { ApiError } from "@/lib/api/errors";
import type { RestaurantStatus } from "@/lib/api/types";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { MessageKey } from "@/lib/i18n/translate";

interface Props {
  id: string;
  status: RestaurantStatus;
  onChanged: (updated: AdminRestaurant, message: MessageKey) => void;
  /** Someone else decided first. */
  onStale: () => void;
}

/** Only the decisions the current status allows (SPEC-002 §2.3). The API decides for real. */
export function ReviewActions({ id, status, onChanged, onStale }: Props) {
  const { t } = useI18n();
  const reason = {
    label: t("admin.review.reasonLabel"),
    hint: t("admin.review.reasonHint"),
    error: t("admin.review.reasonRequired"),
  };

  async function act(action: "approve" | "reject" | "suspend" | "reinstate", message: MessageKey, text?: string) {
    try {
      const updated = await moderate(id, action, text);
      return () => onChanged(updated, message);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) return onStale;
      throw err;
    }
  }

  if (status === "PENDING_REVIEW") {
    return (
      <div className="flex flex-wrap gap-2">
        <ConfirmDialog
          trigger={t("admin.review.approve")}
          triggerClassName={smallButtonClass}
          title={t("admin.review.approveTitle")}
          body={t("admin.review.approveBody")}
          confirmLabel={t("admin.review.approve")}
          onConfirm={() => act("approve", "admin.review.approved")}
        />
        <ConfirmDialog
          trigger={t("admin.review.reject")}
          triggerClassName={dangerButtonClass}
          title={t("admin.review.rejectTitle")}
          confirmLabel={t("admin.review.reject")}
          reason={reason}
          onConfirm={(text) => act("reject", "admin.review.rejected", text)}
        />
      </div>
    );
  }
  if (status === "APPROVED") {
    return (
      <ConfirmDialog
        trigger={t("admin.review.suspend")}
        triggerClassName={dangerButtonClass}
        title={t("admin.review.suspendTitle")}
        body={t("admin.review.suspendBody")}
        confirmLabel={t("admin.review.suspend")}
        reason={reason}
        onConfirm={(text) => act("suspend", "admin.review.suspended", text)}
      />
    );
  }
  if (status === "SUSPENDED") {
    return (
      <ConfirmDialog
        trigger={t("admin.review.reinstate")}
        triggerClassName={smallButtonClass}
        title={t("admin.review.reinstateTitle")}
        confirmLabel={t("admin.review.reinstate")}
        onConfirm={() => act("reinstate", "admin.review.reinstated")}
      />
    );
  }
  return <p className="text-sm text-stone-600">{t("admin.review.noActions")}</p>;
}
