import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "../utils/cn";

export type BadgeTone = "neutral" | "success" | "warning" | "danger" | "info";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  children: ReactNode;
}

const toneClasses: Record<BadgeTone, string> = {
  neutral:
    "bg-[var(--color-bg)] text-[var(--color-muted)] border-[var(--color-border)]",
  success:
    "bg-[color-mix(in_srgb,var(--color-success)_12%,var(--color-surface))] text-[var(--color-success)] border-[color-mix(in_srgb,var(--color-success)_28%,transparent)]",
  warning:
    "bg-[color-mix(in_srgb,var(--color-warning)_12%,var(--color-surface))] text-[var(--color-warning)] border-[color-mix(in_srgb,var(--color-warning)_28%,transparent)]",
  danger:
    "bg-[color-mix(in_srgb,var(--color-danger)_12%,var(--color-surface))] text-[var(--color-danger)] border-[color-mix(in_srgb,var(--color-danger)_28%,transparent)]",
  info:
    "bg-[color-mix(in_srgb,var(--color-accent)_12%,var(--color-surface))] text-[var(--color-accent)] border-[color-mix(in_srgb,var(--color-accent)_28%,transparent)]",
};

export function Badge({
  tone = "neutral",
  className,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-[var(--space-1)] border px-[var(--space-2)] py-[var(--space-1)]",
        "rounded-[var(--radius-pill)] font-medium leading-none",
        "text-[length:calc(var(--font-base)*0.857)]",
        toneClasses[tone],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
