import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "../utils/cn";

export type ButtonVariant = "primary" | "secondary" | "danger";
export type ButtonSize = "sm" | "md";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  icon?: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-[var(--color-primary)] text-[var(--color-primary-text)] border-[var(--color-primary)] hover:bg-[color-mix(in_srgb,var(--color-primary)_88%,var(--color-surface))]",
  secondary:
    "bg-[var(--color-surface)] text-[var(--color-text)] border-[var(--color-border)] hover:bg-[var(--color-bg)]",
  danger:
    "bg-[var(--color-danger)] text-[var(--color-primary-text)] border-[var(--color-danger)] hover:bg-[color-mix(in_srgb,var(--color-danger)_88%,var(--color-surface))]",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "min-h-11 min-w-11 px-[var(--space-3)] py-[var(--space-1)] text-[length:var(--font-base)] md:min-h-0 md:min-w-0",
  md: "min-h-11 min-w-11 px-[var(--space-4)] py-[var(--space-2)] text-[length:var(--font-base)] md:min-h-0 md:min-w-0",
};

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  fullWidth = false,
  disabled,
  icon,
  type = "button",
  className,
  children,
  ...props
}: ButtonProps) {
  const isDisabled = Boolean(disabled || loading);

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={cn(
        "inline-flex items-center justify-center gap-[var(--space-2)] border font-medium leading-snug transition-colors motion-reduce:transition-none",
        "rounded-[var(--radius-sm)] shadow-[var(--shadow-card)]",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]",
        "disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer",
        variantClasses[variant],
        sizeClasses[size],
        fullWidth && "w-full",
        className
      )}
      {...props}
    >
      {loading ? (
        <span
          aria-hidden="true"
          className="inline-block h-[var(--space-3)] w-[var(--space-3)] animate-spin motion-reduce:animate-none rounded-[var(--radius-pill)] border-2 border-current border-t-transparent"
        />
      ) : (
        icon
      )}
      {children}
    </button>
  );
}
