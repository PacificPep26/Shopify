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
  // Chữ và nền dùng cặp token đã kiểm tương phản >= 4.5:1 (test/contrast.test.mjs); màu gốc success/warning/danger chỉ dùng cho chấm, biểu tượng.
  success:
    "bg-[var(--color-success-bg)] text-[var(--color-success-text)] border-[color-mix(in_srgb,var(--color-success-text)_25%,transparent)]",
  warning:
    "bg-[var(--color-warning-bg)] text-[var(--color-warning-text)] border-[color-mix(in_srgb,var(--color-warning-text)_25%,transparent)]",
  danger:
    "bg-[var(--color-critical-bg)] text-[var(--color-critical-text)] border-[color-mix(in_srgb,var(--color-critical-text)_25%,transparent)]",
  info:
    "bg-[var(--color-info-bg)] text-[var(--color-info-text)] border-[color-mix(in_srgb,var(--color-info-text)_25%,transparent)]",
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
