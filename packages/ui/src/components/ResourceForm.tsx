import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { cn } from "../utils/cn";
import { Badge, type BadgeTone } from "./Badge";
import { Button } from "./Button";

export interface ResourceFormLabels {
  unsavedChanges?: string;
  draftAvailable?: string;
  restoreDraft?: string;
  discardDraft?: string;
}

export interface ResourceFormProps<TDraft = unknown> {
  title?: ReactNode;
  subtitle?: ReactNode;
  statusBadge?: {
    label: string;
    tone?: BadgeTone;
  };
  onSubmit: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
  onSaveDraft?: () => void | Promise<void>;
  onCancel?: () => void;
  onDelete?: () => void;
  submitting?: boolean;
  savingDraft?: boolean;
  dirty?: boolean;
  error?: string | null;
  submitLabel?: string;
  draftLabel?: string;
  cancelLabel?: string;
  deleteLabel?: string;
  draftKey?: string;
  draftValue?: TDraft;
  onRestoreDraft?: (draft: TDraft) => void;
  hideDraftButton?: boolean;
  aside?: ReactNode;
  labels?: ResourceFormLabels;
  children: ReactNode;
  className?: string;
}

export function ResourceForm<TDraft = unknown>({
  title,
  subtitle,
  statusBadge,
  onSubmit,
  onSaveDraft,
  onCancel,
  onDelete,
  submitting = false,
  savingDraft = false,
  dirty = false,
  error = null,
  submitLabel = "Lưu",
  draftLabel = "Lưu nháp",
  cancelLabel = "Hủy",
  deleteLabel = "Xóa",
  draftKey,
  draftValue,
  onRestoreDraft,
  hideDraftButton = false,
  aside,
  labels,
  children,
  className,
}: ResourceFormProps<TDraft>) {
  const unsavedChangesText = labels?.unsavedChanges ?? "Chưa lưu thay đổi";
  const draftAvailableText =
    labels?.draftAvailable ?? "Có bản nháp đã lưu cục bộ cho biểu mẫu này.";
  const restoreDraftText = labels?.restoreDraft ?? "Khôi phục nháp";
  const discardDraftText = labels?.discardDraft ?? "Xóa nháp";
  const [hasStoredDraft, setHasStoredDraft] = useState(false);

  useEffect(() => {
    if (!draftKey || typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(draftKey);
      if (raw != null) {
        setHasStoredDraft(true);
      }
    } catch {
      // Ignore storage access errors in restricted environments.
    }
  }, [draftKey]);

  const persistLocalDraft = () => {
    if (!draftKey || draftValue === undefined || typeof window === "undefined") {
      return;
    }
    try {
      window.localStorage.setItem(draftKey, JSON.stringify(draftValue));
      setHasStoredDraft(true);
    } catch {
      // Ignore storage quota/access errors.
    }
  };

  const clearLocalDraft = () => {
    if (!draftKey || typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(draftKey);
      setHasStoredDraft(false);
    } catch {
      // Ignore storage access errors.
    }
  };

  const handleRestoreDraft = () => {
    if (!draftKey || !onRestoreDraft || typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(draftKey);
      if (raw != null) {
        onRestoreDraft(JSON.parse(raw) as TDraft);
      }
    } catch {
      // Ignore malformed stored drafts.
    }
  };

  const handleFormSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      await onSubmit(event);
      clearLocalDraft();
    } catch {
      // Lỗi đã được trang hiển thị qua trạng thái mutation; không ném tiếp (tránh promise bị bỏ rơi) và giữ bản nháp.
    }
  };

  const handleSaveDraftClick = async () => {
    persistLocalDraft();
    await onSaveDraft?.();
  };

  const showDraftButton =
    !hideDraftButton &&
    (Boolean(onSaveDraft) || Boolean(draftKey && draftValue !== undefined));

  return (
    <form
      onSubmit={handleFormSubmit}
      className={cn("flex flex-col gap-[var(--space-4)]", className)}
    >
      {(title != null || statusBadge != null || dirty) && (
        <div className="flex flex-wrap items-center justify-between gap-[var(--space-3)]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-[var(--space-2)]">
              {title != null && (
                <h1 className="font-semibold text-[length:var(--font-title)] text-[var(--color-text)]">
                  {title}
                </h1>
              )}
              {statusBadge != null && (
                <Badge tone={statusBadge.tone ?? "neutral"}>
                  {statusBadge.label}
                </Badge>
              )}
              {dirty && <Badge tone="warning">{unsavedChangesText}</Badge>}
            </div>
            {subtitle != null && (
              <p className="mt-[var(--space-1)] text-[length:var(--font-base)] text-[var(--color-muted)]">
                {subtitle}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-[var(--space-2)]">
            {onCancel && (
              <Button
                variant="secondary"
                onClick={onCancel}
                disabled={submitting || savingDraft}
              >
                {cancelLabel}
              </Button>
            )}
            {showDraftButton && (
              <Button
                variant="secondary"
                onClick={handleSaveDraftClick}
                loading={savingDraft}
                disabled={submitting}
              >
                {draftLabel}
              </Button>
            )}
            <Button
              type="submit"
              variant="primary"
              loading={submitting}
              disabled={savingDraft}
            >
              {submitLabel}
            </Button>
          </div>
        </div>
      )}

      {hasStoredDraft && onRestoreDraft && (
        <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-[var(--space-4)] py-[var(--space-2)] text-[length:var(--font-base)] text-[var(--color-text)] shadow-[var(--shadow-card)]">
          <span className="text-[var(--color-muted)]">
            {draftAvailableText}
          </span>
          <div className="flex items-center gap-[var(--space-2)]">
            <Button variant="secondary" size="sm" onClick={handleRestoreDraft}>
              {restoreDraftText}
            </Button>
            <Button variant="secondary" size="sm" onClick={clearLocalDraft}>
              {discardDraftText}
            </Button>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_8%,var(--color-surface))] px-[var(--space-4)] py-[var(--space-3)] text-[length:var(--font-base)] text-[var(--color-danger)]"
        >
          {error}
        </div>
      )}

      <div
        className={cn(
          "grid gap-[var(--space-4)]",
          aside != null ? "grid-cols-1 lg:grid-cols-3" : "grid-cols-1"
        )}
      >
        <div
          className={cn(
            "flex min-w-0 flex-col gap-[var(--space-4)]",
            aside != null && "lg:col-span-2"
          )}
        >
          {children}
        </div>

        {aside != null && (
          <div className="flex min-w-0 flex-col gap-[var(--space-4)]">{aside}</div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-[var(--space-3)] border-t border-[var(--color-border)] pt-[var(--space-4)]">
        <div>
          {onDelete && (
            <Button
              variant="danger"
              onClick={onDelete}
              disabled={submitting || savingDraft}
            >
              {deleteLabel}
            </Button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-[var(--space-2)]">
          {onCancel && (
            <Button
              variant="secondary"
              onClick={onCancel}
              disabled={submitting || savingDraft}
            >
              {cancelLabel}
            </Button>
          )}
          {showDraftButton && (
            <Button
              variant="secondary"
              onClick={handleSaveDraftClick}
              loading={savingDraft}
              disabled={submitting}
            >
              {draftLabel}
            </Button>
          )}
          <Button
            type="submit"
            variant="primary"
            loading={submitting}
            disabled={savingDraft}
          >
            {submitLabel}
          </Button>
        </div>
      </div>
    </form>
  );
}
