import { useId } from "react";

import { controlClass } from "./styles";

interface FieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
  /** A control drawn inside the field's right edge, such as the password toggle. */
  end?: React.ReactNode;
}

/** Labelled input with an accessible error and hint (NFR-006). */
export function Field({ label, error, hint, id, className, end, ...input }: FieldProps) {
  const generated = useId();
  const inputId = id ?? generated;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={className}>
      <label htmlFor={inputId} className="block text-sm font-medium text-stone-800">
        {label}
      </label>
      <div className="relative">
        <input
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`${controlClass} ${end ? "pr-12" : ""}`}
          {...input}
        />
        {end}
      </div>
      {hint && !error && (
        <p id={hintId} className="mt-1.5 text-sm text-stone-600">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="mt-1.5 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

/** The same label, hint and error wiring for the other controls. */
function useDescribed(id: string | undefined, hint: string | undefined, error: string | undefined) {
  const generated = useId();
  const controlId = id ?? generated;
  const hintId = hint && !error ? `${controlId}-hint` : undefined;
  const errorId = error ? `${controlId}-error` : undefined;
  return {
    control: {
      id: controlId,
      "aria-invalid": error ? true : undefined,
      "aria-describedby": hintId ?? errorId,
    },
    note: hintId ? (
      <p id={hintId} className="mt-1.5 text-sm text-stone-600">
        {hint}
      </p>
    ) : errorId ? (
      <p id={errorId} className="mt-1.5 text-sm text-red-700">
        {error}
      </p>
    ) : null,
  };
}

interface Extra {
  label: string;
  error?: string;
  hint?: string;
}

export function TextAreaField({
  label,
  error,
  hint,
  id,
  className,
  ...input
}: Extra & React.ComponentProps<"textarea">) {
  const { control, note } = useDescribed(id, hint, error);
  return (
    <div className={className}>
      <label htmlFor={control.id} className="block text-sm font-medium text-stone-800">
        {label}
      </label>
      <textarea rows={3} className={controlClass} {...input} {...control} />
      {note}
    </div>
  );
}

export function SelectField({ label, error, hint, id, className, ...input }: Extra & React.ComponentProps<"select">) {
  const { control, note } = useDescribed(id, hint, error);
  return (
    <div className={className}>
      <label htmlFor={control.id} className="block text-sm font-medium text-stone-800">
        {label}
      </label>
      <select className={controlClass} {...input} {...control} />
      {note}
    </div>
  );
}
