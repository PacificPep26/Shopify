import { isValidElement, type ReactNode } from "react";
import { cn } from "../utils/cn";
import { Button, type ButtonVariant } from "./Button";

export interface EmptyStateAction {
  label: string;
  onClick: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
}

export interface EmptyStateProps {
  title: string;
  body?: ReactNode;
  action?: EmptyStateAction | ReactNode;
  secondaryAction?: EmptyStateAction | ReactNode;
  icon?: ReactNode;
  /** Hình minh họa lớn (ví dụ IllustrationOrders). Dùng thay cho icon khi muốn trang trống có hình. */
  illustration?: ReactNode;
  className?: string;
}

function isActionConfig(value: unknown): value is EmptyStateAction {
  return (
    typeof value === "object" &&
    value !== null &&
    !isValidElement(value) &&
    "label" in value &&
    "onClick" in value
  );
}

export function EmptyState({
  title,
  body,
  action,
  secondaryAction,
  icon,
  illustration,
  className,
}: EmptyStateProps) {
  const renderAction = (
    item: EmptyStateAction | ReactNode | undefined,
    defaultVariant: ButtonVariant
  ) => {
    if (item == null) return null;
    if (isActionConfig(item)) {
      return (
        <Button
          variant={item.variant ?? defaultVariant}
          onClick={item.onClick}
          loading={item.loading}
        >
          {item.label}
        </Button>
      );
    }
    return item;
  };

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center px-[var(--space-6)] py-[var(--space-8)] text-center",
        className
      )}
    >
      {illustration != null && <div className="mb-[var(--space-2)]">{illustration}</div>}
      {icon != null && illustration == null && (
        <div className="mb-[var(--space-3)] flex h-[var(--space-8)] w-[var(--space-8)] items-center justify-center rounded-[var(--radius-pill)] bg-[var(--color-bg)] text-[var(--color-muted)]">
          {icon}
        </div>
      )}

      <h3 className="font-semibold text-[length:var(--font-title)] text-[var(--color-text)]">
        {title}
      </h3>

      {body != null && (
        <p className="mt-[var(--space-2)] max-w-md text-[length:var(--font-base)] text-[var(--color-muted)]">
          {body}
        </p>
      )}

      {(action != null || secondaryAction != null) && (
        <div className="mt-[var(--space-4)] flex flex-wrap items-center justify-center gap-[var(--space-2)]">
          {renderAction(secondaryAction, "secondary")}
          {renderAction(action, "primary")}
        </div>
      )}
    </div>
  );
}
