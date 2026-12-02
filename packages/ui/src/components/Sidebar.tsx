import { useEffect, type ReactNode } from "react";
import { cn } from "../utils/cn";

export interface SidebarItem {
  id: string;
  label: string;
  href?: string;
  icon?: ReactNode;
  badge?: ReactNode;
  active?: boolean;
  onClick?: () => void;
  children?: SidebarItem[];
}

export interface SidebarProps {
  brand?: ReactNode;
  items: SidebarItem[];
  activeId?: string;
  onSelect?: (item: SidebarItem) => void;
  footer?: ReactNode;
  open?: boolean;
  onClose?: () => void;
  closeLabel?: string;
  navLabel?: string;
  className?: string;
}

export function Sidebar({
  brand,
  items,
  activeId,
  onSelect,
  footer,
  open = false,
  onClose,
  closeLabel = "Đóng menu điều hướng",
  navLabel = "Menu chính",
  className,
}: SidebarProps) {
  useEffect(() => {
    if (!open || !onClose) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  return (
    <>
      {open && (
        <div
          aria-hidden="true"
          onClick={onClose}
          className="fixed inset-0 z-40 bg-[color-mix(in_srgb,var(--color-sidebar)_55%,transparent)] md:hidden"
        />
      )}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex h-full w-60 max-w-[85vw] shrink-0 flex-col bg-[var(--color-sidebar)] text-[var(--color-sidebar-text)]",
          "text-[length:var(--font-base)] shadow-[var(--shadow-card)] transition-transform duration-200 ease-out motion-reduce:transition-none",
          "md:static md:inset-auto md:z-auto md:max-w-none md:translate-x-0 md:visible md:pointer-events-auto md:shadow-none",
          open
            ? "translate-x-0 visible pointer-events-auto"
            : "-translate-x-full invisible pointer-events-none",
          className
        )}
      >
        {(brand != null || onClose != null) && (
          <div className="flex items-center justify-between gap-[var(--space-2)] border-b border-[color-mix(in_srgb,var(--color-sidebar-text)_14%,transparent)] px-[var(--space-4)] py-[var(--space-3)] md:py-[var(--space-4)]">
            <div className="min-w-0 flex-1">{brand}</div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label={closeLabel}
                className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-sidebar-text)] hover:bg-[color-mix(in_srgb,var(--color-sidebar-text)_10%,var(--color-sidebar))] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] cursor-pointer md:hidden"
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
            )}
          </div>
        )}

        <nav aria-label={navLabel} className="flex-1 overflow-y-auto p-[var(--space-3)]">
          <ul className="flex flex-col gap-[var(--space-1)]">
            {items.map((item) => {
              const renderItemLink = (entry: SidebarItem, isChild = false) => {
                const isActive = entry.active ?? entry.id === activeId;
                const sharedClassName = cn(
                  "flex min-h-11 w-full items-center justify-between gap-[var(--space-2)] rounded-[var(--radius-sm)] md:min-h-0",
                  isChild
                    ? "px-[var(--space-3)] py-[var(--space-2)] text-[length:calc(var(--font-base)*0.928)]"
                    : "px-[var(--space-3)] py-[var(--space-2)]",
                  "text-left transition-colors motion-reduce:transition-none",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]",
                  isActive
                    ? "bg-[color-mix(in_srgb,var(--color-sidebar-text)_16%,var(--color-sidebar))] font-semibold text-[var(--color-sidebar-text)]"
                    : "text-[color-mix(in_srgb,var(--color-sidebar-text)_82%,transparent)] hover:bg-[color-mix(in_srgb,var(--color-sidebar-text)_10%,var(--color-sidebar))] hover:text-[var(--color-sidebar-text)]"
                );

                const content = (
                  <>
                    <span className="flex min-w-0 items-center gap-[var(--space-2)]">
                      {entry.icon != null && (
                        <span className="shrink-0">{entry.icon}</span>
                      )}
                      <span className="truncate">{entry.label}</span>
                    </span>
                    {entry.badge != null && (
                      <span className="shrink-0">{entry.badge}</span>
                    )}
                  </>
                );

                const handleItemClick = () => {
                  entry.onClick?.();
                  onSelect?.(entry);
                  onClose?.();
                };

                return entry.href ? (
                  <a
                    href={entry.href}
                    aria-current={isActive ? "page" : undefined}
                    onClick={handleItemClick}
                    className={sharedClassName}
                  >
                    {content}
                  </a>
                ) : (
                  <button
                    type="button"
                    aria-current={isActive ? "page" : undefined}
                    onClick={handleItemClick}
                    className={cn(sharedClassName, "cursor-pointer")}
                  >
                    {content}
                  </button>
                );
              };

              return (
                <li key={item.id}>
                  {renderItemLink(item)}
                  {item.children && item.children.length > 0 && (
                    <ul className="mt-[var(--space-1)] ml-[var(--space-4)] flex flex-col gap-[var(--space-1)] border-l border-[color-mix(in_srgb,var(--color-sidebar-text)_14%,transparent)] pl-[var(--space-2)]">
                      {item.children.map((child) => (
                        <li key={child.id}>{renderItemLink(child, true)}</li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>

        {footer != null && (
          <div className="border-t border-[color-mix(in_srgb,var(--color-sidebar-text)_14%,transparent)] p-[var(--space-3)]">
            {footer}
          </div>
        )}
      </aside>
    </>
  );
}
