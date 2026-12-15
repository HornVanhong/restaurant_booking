"use client";

import { useState } from "react";

import { EyeIcon } from "@/components/icons";
import { useI18n } from "@/lib/i18n/I18nProvider";

import { Field } from "./Field";

/** A password field with a show/hide toggle button. aria-pressed tells screen readers its state. */
export function PasswordField(props: Omit<React.ComponentProps<typeof Field>, "type" | "end">) {
  const { t } = useI18n();
  const [shown, setShown] = useState(false);
  return (
    <Field
      {...props}
      type={shown ? "text" : "password"}
      end={
        <button
          type="button"
          aria-pressed={shown}
          onClick={() => setShown((s) => !s)}
          className="group/eye absolute top-1/2 right-1.5 flex size-10 -translate-y-[calc(50%-0.1875rem)] items-center justify-center rounded-lg text-stone-600 transition-colors duration-200 hover:bg-stone-100 hover:text-stone-900 aria-pressed:text-orange-700"
        >
          <EyeIcon className="size-5 transition-transform duration-300 ease-(--ease-spring) group-active/eye:scale-75 group-aria-pressed/eye:scale-110" />
          <span className="sr-only">{t("auth.showPassword")}</span>
        </button>
      }
    />
  );
}
