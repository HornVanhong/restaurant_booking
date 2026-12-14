"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { useI18n } from "@/lib/i18n/I18nProvider";
import type { MessageKey, Values } from "@/lib/i18n/translate";

export interface NoticeState {
  id: number;
  tone: "success" | "error";
  message: MessageKey;
  values?: Values;
  /** Move focus here, for actions that remove the control that started them. */
  focus?: boolean;
}

export function useNotice() {
  const [notice, setNotice] = useState<NoticeState | null>(null);
  const count = useRef(0);
  const show = useCallback((tone: NoticeState["tone"], message: MessageKey, values?: Values, focus?: boolean) => {
    count.current += 1;
    setNotice({ id: count.current, tone, message, values, focus });
  }, []);
  const succeed = useCallback(
    (message: MessageKey, options: { values?: Values; focus?: boolean } = {}) =>
      show("success", message, options.values, options.focus),
    [show],
  );
  const fail = useCallback(
    (message: MessageKey, options: { focus?: boolean } = {}) => show("error", message, undefined, options.focus),
    [show],
  );
  const clear = useCallback(() => setNotice(null), []);
  return { notice, succeed, fail, clear };
}

/** The success region is always in the page, so a screen reader announces what appears in it. */
export function Notice({ notice }: { notice: NoticeState | null }) {
  const { t } = useI18n();
  const success = useRef<HTMLParagraphElement>(null);
  const error = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (notice?.focus) (notice.tone === "success" ? success : error).current?.focus();
  }, [notice]);
  const text = notice && t(notice.message, notice.values);
  return (
    <>
      <p
        ref={success}
        role="status"
        tabIndex={-1}
        className={
          notice?.tone === "success"
            ? "rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
            : "sr-only"
        }
      >
        {notice?.tone === "success" ? text : ""}
      </p>
      {notice?.tone === "error" && (
        <div
          key={notice.id}
          ref={error}
          role="alert"
          tabIndex={-1}
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {text}
        </div>
      )}
    </>
  );
}
