import { useNavigate } from "react-router";
import { Button } from "@shoptify/ui";
import { ApiError } from "../lib/api";
import { getErrorMessage } from "../lib/format";

export interface ErrorAlertProps {
  error: unknown;
  onRetry?: () => void;
  retryLabel?: string;
}

export function isPaymentRequiredError(error: unknown): boolean {
  return error instanceof ApiError && error.status === 402;
}

export function isForbiddenError(error: unknown): boolean {
  return error instanceof ApiError && error.status === 403;
}

export function ErrorAlert({
  error,
  onRetry,
  retryLabel = "Thử lại",
}: ErrorAlertProps) {
  const navigate = useNavigate();
  if (!error) return null;

  const message = typeof error === "string" ? error : getErrorMessage(error);
  const needsUpgrade = isPaymentRequiredError(error);

  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-[var(--space-3)] rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_8%,var(--color-surface))] px-[var(--space-4)] py-[var(--space-3)] text-[length:var(--font-base)] text-[var(--color-danger)]"
    >
      <span className="min-w-0 flex-1 break-words">{message}</span>
      <div className="flex flex-wrap items-center gap-[var(--space-2)]">
        {needsUpgrade && (
          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate("/billing")}
          >
            Nâng cấp
          </Button>
        )}
        {onRetry && (
          <Button variant="secondary" size="sm" onClick={onRetry}>
            {retryLabel}
          </Button>
        )}
      </div>
    </div>
  );
}
