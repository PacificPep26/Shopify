import { useEffect, useId, type ReactNode } from "react";
import { cn } from "../utils/cn";

export type ModalSize = "sm" | "md" | "lg";

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: ModalSize;
  closeOnBackdrop?: boolean;
  closeLabel?: string;
  className?: string;
}

const sizeClasses: Record<ModalSize, string> = {
  sm: "max-w-md",
  md: "max-w-lg",
  lg: "max-w-2xl",
};

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  size = "md",
  closeOnBackdrop = true,
  closeLabel = "Đóng",
  className,
}: ModalProps) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-[var(--space-4)]"
      role="dialog"
      aria-modal="true"
      aria-labelledby={title != null ? titleId : undefined}
    >
      <div
        aria-hidden="true"
        onClick={closeOnBackdrop ? onClose : undefined}
        className="fixed inset-0 bg-[color-mix(in_srgb,var(--color-sidebar)_55%,transparent)]"
      />

      <div
        className={cn(
          "relative z-10 flex w-full flex-col overflow-hidden border border-[var(--color-border)]",
          "bg-[var(--color-surface)] text-[var(--color-text)] rounded-[var(--radius-lg)] shadow-[var(--shadow-card)]",
          sizeClasses[size],
          className
        )}
      >
        {title != null && (
          <header className="flex items-center justify-between gap-[var(--space-3)] border-b border-[var(--color-border)] px-[var(--space-4)] py-[var(--space-3)]">
            <h2
              id={titleId}
              className="font-semibold text-[length:var(--font-title)] text-[var(--color-text)]"
            >
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[var(--radius-sm)] p-[var(--space-1)] text-[var(--color-muted)] transition-colors motion-reduce:transition-none hover:bg-[var(--color-bg)] hover:text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] cursor-pointer md:min-h-0 md:min-w-0"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="h-[var(--space-4)] w-[var(--space-4)]"
              >
                <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
              </svg>
            </button>
          </header>
        )}

        <div className="max-h-[75vh] overflow-y-auto p-[var(--space-4)] text-[length:var(--font-base)]">
          {children}
        </div>

        {footer != null && (
          <footer className="flex flex-wrap items-center justify-end gap-[var(--space-2)] border-t border-[var(--color-border)] px-[var(--space-4)] py-[var(--space-3)]">
            {footer}
          </footer>
        )}
      </div>
    </div>
  );
}
