export interface LoadedFilterNoticeProps {
  loadedCount: number;
  total: number;
  hasFilters: boolean;
  itemLabel?: string;
}

export function LoadedFilterNotice({
  loadedCount,
  total,
  hasFilters,
  itemLabel = "dòng",
}: LoadedFilterNoticeProps) {
  if (!hasFilters || total <= loadedCount) return null;

  return (
    <div
      role="status"
      className="rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-warning)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-warning)_10%,var(--color-surface))] px-[var(--space-4)] py-[var(--space-2)] text-[length:var(--font-base)] text-[var(--color-text)]"
    >
      Đang lọc trong <strong>{loadedCount}</strong> {itemLabel} đã tải (tổng{" "}
      <strong>{total}</strong>; tìm kiếm và bộ lọc hiện chỉ áp dụng trên phần
      đã tải, chưa có tìm kiếm phía server).
    </div>
  );
}
