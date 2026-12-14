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
      {children}
    </button>
  );
}
