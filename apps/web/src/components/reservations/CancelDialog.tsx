"use client";

import { useId, useRef, useState } from "react";

import { Button } from "@/components/ui/Button";
import { controlClass } from "@/components/ui/styles";
import { cancelMyReservation } from "@/lib/api/booking";
import { errorMessageKey } from "@/lib/api/errorMessages";
import { ApiError } from "@/lib/api/errors";
import type { Reservation } from "@/lib/api/types";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { MessageKey } from "@/lib/i18n/translate";

interface Props {
  reservationId: string;
  onCancelled: (reservation: Reservation) => void;
  /** The reservation changed underneath us (deadline passed, already final): show why and reload it. */
  onStale: (message: MessageKey) => void;
  /** The opener's look; the detail page keeps the default. */
  buttonClassName?: string;
  /** Added to the opener's name for screen readers, so several of them on one page are told apart. */
  reference?: string;
}

/** A native modal dialog: the browser makes the page behind it inert, which keeps focus inside. */
export function CancelDialog({ reservationId, onCancelled, onStale, buttonClassName, reference }: Props) {
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const reasonInput = useRef<HTMLTextAreaElement>(null);
  const titleId = useId();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);

  function open() {
    setError(null);
    dialog.current?.showModal();
    reasonInput.current?.focus();
  }

  function close() {
    dialog.current?.close();
    opener.current?.focus();
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(null);
    if (reason.length > 500) {
      setError("errors.field.reason");
      reasonInput.current?.focus();
      return;
    }
    setBusy(true);
    try {
      const updated = await cancelMyReservation(reservationId, reason.trim());
      close();
      onCancelled(updated);
    } catch (err) {
      const code = err instanceof ApiError ? err.code : "";
      if (code === "CANCELLATION_WINDOW_PASSED" || code === "INVALID_STATUS_TRANSITION") {
        close();
        onStale(errorMessageKey(err));
      } else {
        setError(errorMessageKey(err));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        ref={opener}
        type="button"
        onClick={open}
        className={
          buttonClassName ??
          "rounded-lg border border-red-300 bg-white px-5 py-2.5 text-sm font-semibold text-red-800 hover:bg-red-50"
        }
      >
        {t("reservations.cancel")}
        {reference && <span className="sr-only"> {reference}</span>}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            close();
          }
        }}
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        className="m-auto w-[min(28rem,calc(100%-2rem))] rounded-3xl border border-stone-200 p-6 backdrop:bg-stone-950/55"
      >
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <h2 id={titleId} className="text-lg font-semibold">
            {t("reservations.dialogTitle")}
          </h2>
          {error && (
            <p role="alert" className="text-sm text-red-700">
              {t(error)}
            </p>
          )}
          <label className="block text-sm font-medium text-stone-800">
            {t("reservations.dialogReason")} <span className="font-normal text-stone-600">{t("common.optional")}</span>
            <textarea
              ref={reasonInput}
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className={controlClass}
            />
          </label>
          <div className="flex flex-wrap justify-end gap-3">
            <Button type="button" variant="secondary" onClick={close}>
              {t("reservations.keep")}
            </Button>
            <Button type="submit" busy={busy}>
              {busy ? t("reservations.cancelling") : t("reservations.cancel")}
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
