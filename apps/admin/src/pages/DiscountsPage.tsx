import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge, Button, ResourceList, type TableColumn, IllustrationDiscounts } from "@shoptify/ui";
import { ConfirmModal } from "../components/ConfirmModal";
import { LoadedFilterNotice } from "../components/LoadedFilterNotice";
import { api } from "../lib/api";
import { formatNumber, formatVnd, getErrorMessage } from "../lib/format";
import { viResourceListLabels } from "../lib/ui-labels";
import type { Discount } from "../types";

const PAGE_SIZE = 25;

export function DiscountsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<Discount | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const discountsQuery = useQuery({
    queryKey: ["discounts", "page", page],
    queryFn: () => api.getDiscountsPage({ page, limit: PAGE_SIZE }),
  });

  const loadedDiscounts = discountsQuery.data?.items ?? [];
  const total = discountsQuery.data?.total ?? loadedDiscounts.length;

  const toggleMutation = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      api.updateDiscount(id, { active }),
    onMutate: ({ id }) => {
      setActionError(null);
      setTogglingId(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["discounts"] });
    },
    onError: (err) => {
      setActionError(getErrorMessage(err));
    },
    onSettled: () => {
      setTogglingId(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteDiscount(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["discounts"] });
      setDeleteTarget(null);
      setActionError(null);
    },
    onError: (err) => {
      setActionError(getErrorMessage(err));
    },
  });

  const filteredDiscounts = useMemo(() => {
    const list = [...loadedDiscounts].reverse();
    const keyword = search.trim().toLowerCase();

    return list.filter((discount) => {
      const isActive = discount.active !== false;
      if (statusFilter === "active" && !isActive) return false;
      if (statusFilter === "inactive" && isActive) return false;
      if (!keyword) return true;
      return discount.code.toLowerCase().includes(keyword);
    });
  }, [loadedDiscounts, search, statusFilter]);

  const columns: TableColumn<Discount>[] = [
    {
      key: "code",
      header: "Mã giảm giá",
      render: (discount) => (
        <div className="min-w-0">
          <div className="font-semibold text-[var(--color-text)]">
            {discount.code}
          </div>
          <div className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
            {discount.type === "percentage" ? "Theo phần trăm" : "Số tiền cố định"}
          </div>
        </div>
      ),
    },
    {
      key: "value",
      header: "Giá trị",
      align: "right",
      render: (discount) => (
        <span className="whitespace-nowrap font-semibold text-[var(--color-text)]">
          {discount.type === "percentage"
            ? `${discount.value}%`
            : formatVnd(discount.value)}
        </span>
      ),
    },
    {
      key: "minSubtotal",
      header: "Đơn tối thiểu",
      align: "right",
      render: (discount) => (
        <span className="whitespace-nowrap text-[var(--color-text)]">
          {discount.minSubtotal && discount.minSubtotal > 0
            ? formatVnd(discount.minSubtotal)
            : "Không yêu cầu"}
        </span>
      ),
    },
    {
      key: "usage",
      header: "Đã dùng",
      align: "right",
      render: (discount) => {
        const used = discount.usedCount ?? 0;
        const limit = discount.usageLimit;
        const exhausted = limit != null && used >= limit;
        return (
          <div className="inline-flex flex-wrap items-center justify-end gap-[var(--space-2)]">
            <span className="whitespace-nowrap text-[var(--color-text)]">
              {limit != null ? `${used} / ${limit}` : `${used} / Không giới hạn`}
            </span>
            {exhausted && (
              <Badge tone="warning" className="whitespace-nowrap">
                Hết lượt
              </Badge>
            )}
          </div>
        );
      },
    },
    {
      key: "active",
      header: "Trạng thái",
      render: (discount) => {
        const isActive = discount.active !== false;
        return (
          <Badge tone={isActive ? "success" : "neutral"} className="whitespace-nowrap">
            {isActive ? "Đang bật" : "Đã tắt"}
          </Badge>
        );
      },
    },
    {
      key: "actions",
      header: "Thao tác",
      align: "right",
      render: (discount) => {
        const isActive = discount.active !== false;
        const isToggling = togglingId === discount._id;
        return (
          <div
            className="flex flex-wrap items-center justify-end gap-[var(--space-2)]"
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              variant="secondary"
              size="sm"
              loading={isToggling}
              onClick={() =>
                toggleMutation.mutate({
                  id: discount._id,
                  active: !isActive,
                })
              }
            >
              {isActive ? "Tắt" : "Bật"}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate(`/discounts/${discount._id}`)}
            >
              Sửa
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                setActionError(null);
                setDeleteTarget(discount);
              }}
            >
              Xóa
            </Button>
          </div>
        );
      },
    },
  ];

  const hasFilters = Boolean(search.trim()) || statusFilter !== "all";

  return (
    <>
      <div className="flex flex-col gap-[var(--space-3)]">
        <LoadedFilterNotice
          loadedCount={loadedDiscounts.length}
          total={total}
          hasFilters={hasFilters}
        />

        <ResourceList<Discount>
          title="Danh sách mã giảm giá"
          subtitle="Quản lý mã khuyến mãi, điều kiện đơn tối thiểu và lượt sử dụng"
          primaryAction={{
            label: "Tạo mã giảm giá",
            onClick: () => navigate("/discounts/new"),
          }}
          items={filteredDiscounts}
          columns={columns}
          rowKey="_id"
          onRowClick={(discount) => navigate(`/discounts/${discount._id}`)}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Tìm theo mã giảm giá..."
          filters={[
            {
              key: "status",
              value: statusFilter,
              onChange: setStatusFilter,
              options: [
                { label: "Tất cả trạng thái", value: "all" },
                { label: "Đang bật", value: "active" },
                { label: "Đã tắt", value: "inactive" },
              ],
            },
          ]}
          toolbarActions={
            <Badge tone="neutral" className="whitespace-nowrap">
              Tổng: {formatNumber(total)}
            </Badge>
          }
          page={page}
          pageSize={PAGE_SIZE}
          total={total}
          onPageChange={setPage}
          loading={discountsQuery.isPending}
          error={
            actionError ??
            (discountsQuery.isError
              ? getErrorMessage(discountsQuery.error)
              : null)
          }
          onRetry={() => discountsQuery.refetch()}
          labels={viResourceListLabels}
          emptyState={{
          illustration: hasFilters ? undefined : <IllustrationDiscounts />,
            title: hasFilters
              ? "Không tìm thấy mã giảm giá phù hợp"
              : "Chưa có mã giảm giá nào",
            body: hasFilters
              ? "Thử thay đổi từ khóa hoặc bộ lọc trạng thái."
              : "Tạo mã giảm giá đầu tiên để khuyến khích khách hàng mua sắm.",
            action: hasFilters
              ? {
                  label: "Xóa bộ lọc",
                  variant: "secondary",
                  onClick: () => {
                    setSearch("");
                    setStatusFilter("all");
                  },
                }
              : {
                  label: "Tạo mã giảm giá",
                  onClick: () => navigate("/discounts/new"),
                },
          }}
        />
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Xóa mã giảm giá"
        description={`Bạn có chắc muốn xóa mã "${deleteTarget?.code ?? ""}"? Hành động này không thể hoàn tác.`}
        loading={deleteMutation.isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            deleteMutation.mutate(deleteTarget._id);
          }
        }}
      />
    </>
  );
}
