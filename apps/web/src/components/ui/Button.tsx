import { primaryButtonClass, secondaryButtonClass } from "./styles";

interface ButtonProps extends React.ComponentProps<"button"> {
  variant?: "primary" | "secondary";
  busy?: boolean;
}

export function Button({ variant = "primary", busy, disabled, className = "", children, ...rest }: ButtonProps) {
  const styles = variant === "primary" ? primaryButtonClass : secondaryButtonClass;
  return (
    <button
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={`${styles} disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
      {...rest}
    >
      {busy && (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 shrink-0 animate-spin">
          <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="3" opacity="0.3" />
          <path d="M21 12a9 9 0 0 0-9-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        </svg>
      )}
      {children}
    </button>
  );
}
