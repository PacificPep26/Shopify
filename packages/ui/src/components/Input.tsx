import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "../utils/cn";

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "prefix"> {
  label?: ReactNode;
  error?: string;
  hint?: ReactNode;
  prefix?: ReactNode;
  suffix?: ReactNode;
  fullWidth?: boolean;
  containerClassName?: string;
}

export function Input({
  label,
  error,
  hint,
  prefix,
  suffix,
  fullWidth = true,
  id,
  className,
  containerClassName,
  disabled,
  ...props
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;

  const describedBy =
    [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") ||
    undefined;

  return (
    <div
      className={cn(
        "flex flex-col gap-[var(--space-1)]",
        fullWidth && "w-full",
        containerClassName
      )}
    >
      {label != null && (
        <label
          htmlFor={inputId}
          className="font-medium text-[length:var(--font-base)] text-[var(--color-text)]"
        >
          {label}
        </label>
      )}
      <div
        className={cn(
          "flex min-h-11 items-center gap-[var(--space-2)] border bg-[var(--color-surface)] px-[var(--space-3)] py-[var(--space-2)] md:min-h-0",
          "rounded-[var(--radius-sm)] transition-colors motion-reduce:transition-none",
          "focus-within:border-[var(--color-accent)] focus-within:outline-1 focus-within:outline-[var(--color-accent)]",
          error
            ? "border-[var(--color-danger)] focus-within:border-[var(--color-danger)] focus-within:outline-[var(--color-danger)]"
            : "border-[var(--color-input-border)]",
          disabled && "bg-[var(--color-bg)] opacity-70"
        )}
      >
        {prefix != null && (
          <span className="shrink-0 text-[length:max(1rem,var(--font-base))] text-[var(--color-muted)] md:text-[length:var(--font-base)]">
            {prefix}
          </span>
        )}
        <input
          id={inputId}
          disabled={disabled}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={describedBy}
          className={cn(
            "w-full min-w-0 bg-transparent text-[length:max(1rem,var(--font-base))] text-[var(--color-text)] md:text-[length:var(--font-base)]",
            "placeholder:text-[var(--color-muted)] focus:outline-none disabled:cursor-not-allowed",
            className
          )}
          {...props}
        />
        {suffix != null && (
          <span className="shrink-0 text-[length:max(1rem,var(--font-base))] text-[var(--color-muted)] md:text-[length:var(--font-base)]">
            {suffix}
          </span>
        )}
      </div>
      {error ? (
        <p
          id={errorId}
          role="alert"
          className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-danger)]"
        >
          {error}
        </p>
      ) : (
        hint != null && (
          <p
            id={hintId}
            className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]"
          >
            {hint}
          </p>
        )
      )}
    </div>
  );
}
