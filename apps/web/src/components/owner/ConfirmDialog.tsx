"use client";

import { useId, useRef, useState } from "react";

import { Button } from "@/components/ui/Button";
import { TextAreaField } from "@/components/ui/Field";
import { errorMessageKey } from "@/lib/api/errorMessages";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { MessageKey } from "@/lib/i18n/translate";

interface Props {
  trigger: React.ReactNode;
  triggerClassName: string;
  title: string;
  body?: string;
  confirmLabel: string;
  keepLabel?: string;
  /** Asks for a required reason of 1–500 characters. */
  reason?: { label: string; hint: string; error: string };
  /** Does the work and returns what to do once the dialog is closed. A thrown error stays in the dialog. */
  onConfirm: (reason: string) => Promise<() => void>;
}

/** A native modal dialog, as for the customer's cancellation: the page behind it is inert. */
export function ConfirmDialog(props: Props) {
  const { trigger, triggerClassName, title, body, confirmLabel, keepLabel, reason, onConfirm } = props;
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  const reasonInput = useRef<HTMLTextAreaElement>(null);
  const titleId = useId();
  const [text, setText] = useState("");
  const [reasonError, setReasonError] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);

  function open() {
    setText("");
    setReasonError(false);
    setError(null);
    dialog.current?.showModal();
    // Never start on the confirming button: these actions cannot be undone.
    (reason ? reasonInput.current : first.current)?.focus();
  }

  function close() {
    dialog.current?.close();
    opener.current?.focus();
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(null);
    if (reason && (!text.trim() || text.trim().length > 500)) {
      setReasonError(true);
      reasonInput.current?.focus();
      return;
    }
    setReasonError(false);
    setBusy(true);
    try {
      const done = await onConfirm(text.trim());
      close();
      done();
    } catch (err) {
      setError(errorMessageKey(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button ref={opener} type="button" onClick={open} className={triggerClassName}>
        {trigger}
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
        className="m-auto w-[min(28rem,calc(100%-2rem))] rounded-3xl border border-stone-200 p-6 text-left backdrop:bg-stone-950/55"
      >
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <h2 id={titleId} className="text-lg font-semibold">
            {title}
          </h2>
          {body && <p className="text-sm text-stone-700">{body}</p>}
          {error && (
            <p role="alert" className="text-sm text-red-700">
              {t(error)}
            </p>
          )}
          {reason && (
            <TextAreaField
              ref={reasonInput}
              label={reason.label}
              hint={reason.hint}
              error={reasonError ? reason.error : undefined}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          )}
          <div className="flex flex-wrap justify-end gap-3">
            <Button ref={first} type="button" variant="secondary" onClick={close}>
              {keepLabel ?? t("owner.actions.cancel")}
            </Button>
            <Button type="submit" busy={busy}>
              {busy ? t("owner.actions.working") : confirmLabel}
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
