import { useId, type ReactNode, type TextareaHTMLAttributes } from "react";
import { cn } from "@shoptify/ui";

export interface TextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: ReactNode;
  error?: string;
  hint?: ReactNode;
  containerClassName?: string;
}

export function Textarea({
  label,
  error,
  hint,
  id,
  className,
  containerClassName,
  rows = 3,
  disabled,
  ...props
}: TextareaProps) {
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
        "flex w-full flex-col gap-[var(--space-1)]",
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
      <textarea
        id={inputId}
        rows={rows}
        disabled={disabled}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={describedBy}
        className={cn(
          "min-h-11 w-full rounded-[var(--radius-sm)] border bg-[var(--color-surface)] px-[var(--space-3)] py-[var(--space-2)]",
          "text-[length:max(1rem,var(--font-base))] text-[var(--color-text)] md:text-[length:var(--font-base)]",
          "placeholder:text-[var(--color-muted)] transition-colors motion-reduce:transition-none",
          "focus:border-[var(--color-accent)] focus:outline-1 focus:outline-[var(--color-accent)]",
          error
            ? "border-[var(--color-danger)] focus:border-[var(--color-danger)] focus:outline-[var(--color-danger)]"
            : "border-[var(--color-input-border)]",
          disabled && "cursor-not-allowed bg-[var(--color-bg)] opacity-70",
          className
        )}
        {...props}
      />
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
