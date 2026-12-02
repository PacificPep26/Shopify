import type { ReactNode } from "react";
import { cn } from "../utils/cn";

export interface TopBarUser {
  name: string;
  email?: string;
}

export interface TopBarProps {
  title?: ReactNode;
  subtitle?: ReactNode;
  leading?: ReactNode;
  actions?: ReactNode;
  user?: TopBarUser;
  onMenuClick?: () => void;
  menuOpen?: boolean;
  menuLabel?: string;
  className?: string;
}

export function TopBar({
  title,
  subtitle,
  leading,
  actions,
  user,
  onMenuClick,
  menuOpen,
  menuLabel = "Mở menu điều hướng",
  className,
}: TopBarProps) {
  return (
    <header
      className={cn(
        "flex min-h-[var(--space-8)] flex-wrap items-center justify-between gap-[var(--space-3)]",
        "border-b border-[var(--color-border)] bg-[var(--color-surface)] px-[var(--space-4)] py-[var(--space-3)] text-[var(--color-text)]",
        className
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-[var(--space-3)]">
        {onMenuClick && (
          <button
            type="button"
            onClick={onMenuClick}
            aria-label={menuLabel}
            aria-expanded={menuOpen}
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border)] text-[var(--color-text)] transition-colors motion-reduce:transition-none hover:bg-[var(--color-bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] cursor-pointer md:hidden"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="h-[var(--space-4)] w-[var(--space-4)]"
            >
              <path
                fillRule="evenodd"
                d="M2 4.75A.75.75 0 0 1 2.75 4h14.5a.75.75 0 0 1 0 1.5H2.75A.75.75 0 0 1 2 4.75Zm0 5A.75.75 0 0 1 2.75 9h14.5a.75.75 0 0 1 0 1.5H2.75A.75.75 0 0 1 2 9.75Zm0 5a.75.75 0 0 1 .75-.75h14.5a.75.75 0 0 1 0 1.5H2.75a.75.75 0 0 1-.75-.75Z"
                clipRule="evenodd"
              />
            </svg>
          </button>
        )}
        {leading}
        {(title != null || subtitle != null) && (
          <div className="min-w-0">
            {title != null && (
              <h1 className="truncate font-semibold text-[length:var(--font-title)] text-[var(--color-text)]">
                {title}
              </h1>
            )}
            {subtitle != null && (
              <p className="truncate text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                {subtitle}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-[var(--space-2)] sm:gap-[var(--space-3)]">
        {actions}
        {user && (
          <div className="flex items-center gap-[var(--space-2)] rounded-[var(--radius-pill)] border border-[var(--color-border)] bg-[var(--color-bg)] px-[var(--space-3)] py-[var(--space-1)]">
            <span className="inline-flex h-[var(--space-6)] w-[var(--space-6)] items-center justify-center rounded-[var(--radius-pill)] bg-[var(--color-primary)] font-semibold text-[length:calc(var(--font-base)*0.857)] text-[var(--color-primary-text)]">
              {user.name.slice(0, 1).toUpperCase()}
            </span>
            <div className="hidden sm:block leading-tight">
              <div className="font-medium text-[length:calc(var(--font-base)*0.857)] text-[var(--color-text)]">
                {user.name}
              </div>
              {user.email && (
                <div className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                  {user.email}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
