import { isValidElement, type ReactNode } from "react";
import { cn } from "../utils/cn";
import { Button } from "./Button";
import { Card } from "./Card";
import { EmptyState, type EmptyStateAction, type EmptyStateProps } from "./EmptyState";
import { Input } from "./Input";
import { Select, type SelectOption } from "./Select";
import { Table, type TableColumn } from "./Table";

export interface ResourceListLabels {
  loading?: string;
  retry?: string;
  previous?: string;
  next?: string;
  pageSummary?: (page: number, totalPages: number, totalItems: number) => string;
}

export interface ResourceListFilter {
  key: string;
  label?: string;
  value: string;
  options: SelectOption[];
  placeholder?: string;
  onChange: (value: string) => void;
}

export interface ResourceListProps<T> {
  title?: ReactNode;
  subtitle?: ReactNode;
  primaryAction?: EmptyStateAction | ReactNode;
  items: T[];
  columns?: TableColumn<T>[];
  renderItem?: (item: T, index: number) => ReactNode;
  rowKey: keyof T | ((row: T, index: number) => string | number);
  onRowClick?: (item: T) => void;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  filters?: ResourceListFilter[];
  toolbarActions?: ReactNode;
  page?: number;
  pageSize?: number;
  total?: number;
  onPageChange?: (page: number) => void;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyState?: EmptyStateProps;
  labels?: ResourceListLabels;
  className?: string;
}

function isActionObject(value: unknown): value is EmptyStateAction {
  return (
    typeof value === "object" &&
    value !== null &&
    !isValidElement(value) &&
    "label" in value &&
    "onClick" in value
  );
}

export function ResourceList<T>({
  title,
  subtitle,
  primaryAction,
  items,
  columns,
  renderItem,
  rowKey,
  onRowClick,
  searchValue = "",
  onSearchChange,
  searchPlaceholder = "Tìm kiếm...",
  filters,
  toolbarActions,
  page = 1,
  pageSize = 20,
  total,
  onPageChange,
  loading = false,
  error = null,
  onRetry,
  emptyState,
  labels,
  className,
}: ResourceListProps<T>) {
  const loadingText = labels?.loading ?? "Đang tải...";
  const retryText = labels?.retry ?? "Thử lại";
  const previousText = labels?.previous ?? "Trước";
  const nextText = labels?.next ?? "Sau";
  const pageSummaryText =
    labels?.pageSummary ??
    ((p: number, tp: number, ti: number) => `Trang ${p} / ${tp} (${ti} mục)`);
  const hasToolbar =
    Boolean(onSearchChange) ||
    Boolean(filters && filters.length > 0) ||
    toolbarActions != null;

  const totalItems = total ?? items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / Math.max(1, pageSize)));
  const showPagination = Boolean(onPageChange) && (totalItems > pageSize || page > 1);

  const headerActionNode =
    primaryAction == null ? undefined : isActionObject(primaryAction) ? (
      <Button
        variant={primaryAction.variant ?? "primary"}
        onClick={primaryAction.onClick}
        loading={primaryAction.loading}
      >
        {primaryAction.label}
      </Button>
    ) : (
      primaryAction
    );

  const renderContent = () => {
    if (loading) {
      return (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-col gap-[var(--space-3)] p-[var(--space-4)]"
        >
          <span className="sr-only">{loadingText}</span>
          {[0, 1, 2, 3].map((row) => (
            <div
              key={row}
              className="h-[var(--space-8)] w-full animate-pulse motion-reduce:animate-none rounded-[var(--radius-sm)] bg-[var(--color-bg)]"
            />
          ))}
        </div>
      );
    }

    if (error) {
      return (
        <div className="p-[var(--space-4)]">
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-[var(--space-3)] rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_8%,var(--color-surface))] p-[var(--space-4)] text-[length:var(--font-base)] text-[var(--color-danger)]"
          >
            <span>{error}</span>
            {onRetry && (
              <Button variant="secondary" size="sm" onClick={onRetry}>
                {retryText}
              </Button>
            )}
          </div>
        </div>
      );
    }

    if (items.length === 0) {
      return (
        <EmptyState
          title={emptyState?.title ?? "Không có dữ liệu"}
          body={
            emptyState?.body ??
            "Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc, hoặc tạo mục mới."
          }
          action={emptyState?.action}
          secondaryAction={emptyState?.secondaryAction}
          icon={emptyState?.icon}
          illustration={emptyState?.illustration}
        />
      );
    }

    if (columns && columns.length > 0) {
      return (
        <Table
          columns={columns}
          data={items}
          rowKey={rowKey}
          onRowClick={onRowClick}
          className="p-[var(--space-3)] md:p-0"
        />
      );
    }

    if (renderItem) {
      return (
        <ul className="divide-y divide-[var(--color-border)]">
          {items.map((item, index) => {
            const key =
              typeof rowKey === "function"
                ? rowKey(item, index)
                : String(item[rowKey] ?? index);
            return (
              <li
                key={key}
                onClick={onRowClick ? () => onRowClick(item) : undefined}
                className={cn(
                  "px-[var(--space-4)] py-[var(--space-3)]",
                  onRowClick &&
                    "cursor-pointer hover:bg-[color-mix(in_srgb,var(--color-bg)_60%,var(--color-surface))]"
                )}
              >
                {renderItem(item, index)}
              </li>
            );
          })}
        </ul>
      );
    }

    return null;
  };

  return (
    <Card
      title={title}
      subtitle={subtitle}
      actions={headerActionNode}
      padding="none"
      className={className}
      footer={
        showPagination ? (
          <div className="flex flex-wrap items-center justify-between gap-[var(--space-3)] text-[length:var(--font-base)] text-[var(--color-muted)]">
            <span>
              {pageSummaryText(page, totalPages, totalItems)}
            </span>
            <div className="flex items-center gap-[var(--space-2)]">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1 || loading}
                onClick={() => onPageChange?.(page - 1)}
              >
                {previousText}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= totalPages || loading}
                onClick={() => onPageChange?.(page + 1)}
              >
                {nextText}
              </Button>
            </div>
          </div>
        ) : undefined
      }
    >
      {hasToolbar && (
        <div className="flex flex-wrap items-end justify-between gap-[var(--space-3)] border-b border-[var(--color-border)] p-[var(--space-4)]">
          <div className="flex w-full min-w-0 flex-1 flex-wrap items-end gap-[var(--space-3)]">
            {onSearchChange && (
              <div className="w-full sm:w-auto sm:min-w-48 sm:flex-1">
                <Input
                  type="search"
                  value={searchValue}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={searchPlaceholder}
                  aria-label={searchPlaceholder}
                />
              </div>
            )}
            {filters?.map((filter) => (
              <div key={filter.key} className="w-full sm:w-auto sm:min-w-40">
                <Select
                  label={filter.label}
                  value={filter.value}
                  options={filter.options}
                  placeholder={filter.placeholder}
                  onChange={(e) => filter.onChange(e.target.value)}
                />
              </div>
            ))}
          </div>
          {toolbarActions != null && (
            <div className="flex shrink-0 items-center gap-[var(--space-2)]">
              {toolbarActions}
            </div>
          )}
        </div>
      )}

      {renderContent()}
    </Card>
  );
}
