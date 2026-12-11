import { useId, type ReactNode, type SelectHTMLAttributes } from "react";
import { cn } from "../utils/cn";

export interface SelectOption {
  label: string;
  value: string;
  disabled?: boolean;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: ReactNode;
  error?: string;
  hint?: ReactNode;
  options: SelectOption[];
  placeholder?: string;
  fullWidth?: boolean;
  containerClassName?: string;
}

export function Select({
  label,
  error,
  hint,
  options,
  placeholder,
  fullWidth = true,
  id,
  className,
  containerClassName,
  disabled,
  ...props
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const errorId = `${selectId}-error`;
  const hintId = `${selectId}-hint`;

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
          htmlFor={selectId}
          className="font-medium text-[length:var(--font-base)] text-[var(--color-text)]"
        >
          {label}
        </label>
      )}
      <select
        id={selectId}
        disabled={disabled}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={describedBy}
        className={cn(
          "min-h-11 w-full border bg-[var(--color-surface)] px-[var(--space-3)] py-[var(--space-2)] md:min-h-0",
          "rounded-[var(--radius-sm)] text-[length:max(1rem,var(--font-base))] text-[var(--color-text)] md:text-[length:var(--font-base)]",
          "transition-colors motion-reduce:transition-none focus:border-[var(--color-accent)] focus:outline-1 focus:outline-[var(--color-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]",
          error
            ? "border-[var(--color-danger)] focus:border-[var(--color-danger)] focus:outline-[var(--color-danger)] focus-visible:outline-[var(--color-danger)]"
            : "border-[var(--color-input-border)]",
          disabled && "cursor-not-allowed bg-[var(--color-bg)] opacity-70",
          className
        )}
        {...props}
      >
        {placeholder != null && (
          <option value="" disabled={props.required}>
            {placeholder}
          </option>
        )}
        {options.map((option) => (
          <option
            key={option.value}
            value={option.value}
            disabled={option.disabled}
          >
            {option.label}
          </option>
        ))}
      </select>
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
