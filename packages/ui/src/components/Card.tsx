import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "../utils/cn";

export type CardPadding = "none" | "sm" | "md" | "lg";

export interface CardProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  title?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  footer?: ReactNode;
  padding?: CardPadding;
  children: ReactNode;
}

const paddingClasses: Record<CardPadding, string> = {
  none: "",
  sm: "p-[var(--space-3)]",
  md: "p-[var(--space-4)]",
  lg: "p-[var(--space-6)]",
};

export function Card({
  title,
  subtitle,
  actions,
  footer,
  padding = "md",
  className,
  children,
  ...props
}: CardProps) {
  const hasHeader = title != null || subtitle != null || actions != null;

  return (
    <section
      className={cn(
        "border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)]",
        "rounded-[var(--radius-md)] shadow-[var(--shadow-card)]",
        className
      )}
      {...props}
    >
      {hasHeader && (
        <header className="flex flex-wrap items-start justify-between gap-[var(--space-3)] border-b border-[var(--color-border)] px-[var(--space-4)] py-[var(--space-3)]">
          <div className="min-w-0 flex-1">
            {title != null && (
              <h2 className="font-semibold text-[length:var(--font-title)] leading-snug text-[var(--color-text)]">
                {title}
              </h2>
            )}
            {subtitle != null && (
              <p className="mt-[var(--space-1)] text-[length:var(--font-base)] text-[var(--color-muted)]">
                {subtitle}
              </p>
            )}
          </div>
          {actions != null && (
            <div className="flex shrink-0 items-center gap-[var(--space-2)]">
              {actions}
            </div>
          )}
        </header>
      )}

      <div className={paddingClasses[padding]}>{children}</div>

      {footer != null && (
        <footer className="border-t border-[var(--color-border)] px-[var(--space-4)] py-[var(--space-3)]">
          {footer}
        </footer>
      )}
    </section>
  );
}
