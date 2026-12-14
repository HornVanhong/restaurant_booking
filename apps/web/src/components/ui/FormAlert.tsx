import { alertClass } from "./styles";

/** Form-level error summary, announced by screen readers when it appears. */
export function FormAlert({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <div role="alert" className={alertClass}>
      {message}
    </div>
  );
}
