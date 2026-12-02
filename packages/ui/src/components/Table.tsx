import type { ReactNode } from "react";
import { cn } from "../utils/cn";

export interface TableColumn<T> {
  key: string;
  header: ReactNode;
  accessor?: keyof T;
  render?: (row: T, index: number) => ReactNode;
  align?: "left" | "center" | "right";
  width?: string;
}

export interface TableProps<T> {
  columns: TableColumn<T>[];
  data: T[];
  rowKey: keyof T | ((row: T, index: number) => string | number);
  onRowClick?: (row: T) => void;
  emptyState?: ReactNode;
  className?: string;
}

const alignClasses: Record<"left" | "center" | "right", string> = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
};

function resolveRowKey<T>(
  row: T,
  index: number,
  rowKey: keyof T | ((row: T, index: number) => string | number)
): string | number {
  if (typeof rowKey === "function") {
    return rowKey(row, index);
  }
  const value = row[rowKey];
  if (typeof value === "string" || typeof value === "number") {
    return value;
  }
  return index;
}

function getCellContent<T>(
  column: TableColumn<T>,
  row: T,
  index: number
): ReactNode {
  if (column.render) {
    return column.render(row, index);
  }
  if (column.accessor != null) {
    return row[column.accessor] as ReactNode;
  }
  return null;
}

export function Table<T>({
  columns,
  data,
  rowKey,
  onRowClick,
  emptyState,
  className,
}: TableProps<T>) {
  if (data.length === 0 && emptyState != null) {
    return <>{emptyState}</>;
  }

  return (
    <div className={cn("w-full", className)}>
      <div className="flex flex-col gap-[var(--space-3)] md:hidden">
        {data.map((row, index) => {
          const key = resolveRowKey(row, index, rowKey);
          const clickable = Boolean(onRowClick);

          return (
            <div
              key={key}
              role={clickable ? "button" : undefined}
              tabIndex={clickable ? 0 : undefined}
              onClick={clickable ? () => onRowClick?.(row) : undefined}
              onKeyDown={
                clickable
                  ? (event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onRowClick?.(row);
                      }
                    }
                  : undefined
              }
              className={cn(
                "rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-[var(--space-4)]",
                "text-[length:var(--font-base)] text-[var(--color-text)] shadow-[var(--shadow-card)] transition-colors motion-reduce:transition-none",
                clickable &&
                  "cursor-pointer hover:bg-[color-mix(in_srgb,var(--color-bg)_60%,var(--color-surface))] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
              )}
            >
              <dl className="flex flex-col gap-[var(--space-2)]">
                {columns.map((column) => (
                  <div
                    key={column.key}
                    className="flex items-start justify-between gap-[var(--space-3)] border-b border-[var(--color-border)] pb-[var(--space-2)] last:border-b-0 last:pb-0"
                  >
                    <dt className="shrink-0 font-medium text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                      {column.header}
                    </dt>
                    <dd className="min-w-0 break-words text-right text-[length:var(--font-base)] text-[var(--color-text)]">
                      {getCellContent(column, row, index)}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          );
        })}
      </div>

      <div className="hidden w-full overflow-x-auto md:block">
        <table className="w-full border-collapse text-[length:var(--font-base)] text-[var(--color-text)]">
          <thead>
            <tr className="border-b border-[var(--color-border)] bg-[var(--color-bg)]">
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  style={column.width ? { width: column.width } : undefined}
                  className={cn(
                    "px-[var(--space-4)] py-[var(--space-2)] font-medium text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)] whitespace-nowrap",
                    alignClasses[column.align ?? "left"]
                  )}
                >
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border)] bg-[var(--color-surface)]">
            {data.map((row, index) => {
              const key = resolveRowKey(row, index, rowKey);
              const clickable = Boolean(onRowClick);

              return (
                <tr
                  key={key}
                  onClick={clickable ? () => onRowClick?.(row) : undefined}
                  className={cn(
                    "transition-colors motion-reduce:transition-none",
                    clickable &&
                      "cursor-pointer hover:bg-[color-mix(in_srgb,var(--color-bg)_60%,var(--color-surface))]"
                  )}
                >
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={cn(
                        "px-[var(--space-4)] py-[var(--space-3)] align-middle",
                        alignClasses[column.align ?? "left"]
                      )}
                    >
                      {getCellContent(column, row, index)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
