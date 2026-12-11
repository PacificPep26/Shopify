import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge, Button, ResourceList, type TableColumn } from "@shoptify/ui";
import { ConfirmModal } from "../components/ConfirmModal";
import { LoadedFilterNotice } from "../components/LoadedFilterNotice";
import { api } from "../lib/api";
import {
  formatDateTime,
  formatNumber,
  formatOrderCode,
  formatVnd,
  getDraftOrderStatusLabel,
  getErrorMessage,
} from "../lib/format";
import { viResourceListLabels } from "../lib/ui-labels";
import type { DraftOrder, Product } from "../types";

const PAGE_SIZE = 25;

function computeDraftSubtotal(
  draft: DraftOrder,
  productMap: Map<string, Product>
): number {
  return (draft.items ?? []).reduce((sum, item) => {
    const qty = item.qty || 0;
    if (typeof item.price === "number" && Number.isFinite(item.price)) {
      return sum + item.price * qty;
    }
    const product = productMap.get(String(item.productId));
    const variant = product?.variants?.find(
      (v) => v._id && String(v._id) === String(item.variantId)
    );
    const unitPrice = variant?.price ?? product?.price ?? 0;
    return sum + unitPrice * qty;
  }, 0);
}

export function DraftOrdersPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<DraftOrder | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const draftsQuery = useQuery({
    queryKey: ["draft-orders", "page", page],
    queryFn: () => api.getDraftOrdersPage({ page, limit: PAGE_SIZE }),
  });

  const loadedDrafts = draftsQuery.data?.items ?? [];
  const total = draftsQuery.data?.total ?? loadedDrafts.length;

  const productsQuery = useQuery({
    queryKey: ["products"],
    queryFn: api.getProducts,
  });

  const productMap = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of productsQuery.data ?? []) {
      map.set(String(p._id), p);
    }
    return map;
  }, [productsQuery.data]);

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteDraftOrder(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["draft-orders"] });
      setDeleteTarget(null);
      setDeleteError(null);
    },
    onError: (err) => {
      setDeleteError(getErrorMessage(err));
    },
  });

  const filteredDrafts = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return loadedDrafts.filter((draft) => {
      const status = draft.status ?? "open";
      if (statusFilter !== "all" && status !== statusFilter) {
        return false;
      }
      if (!keyword) return true;
      return (
        draft._id.toLowerCase().includes(keyword) ||
        formatOrderCode(draft._id).toLowerCase().includes(keyword) ||
        (draft.customer?.name ?? "").toLowerCase().includes(keyword) ||
        (draft.customer?.email ?? "").toLowerCase().includes(keyword) ||
        (draft.discountCode ?? "").toLowerCase().includes(keyword) ||
        (draft.note ?? "").toLowerCase().includes(keyword)
      );
    });
  }, [loadedDrafts, search, statusFilter]);

  const columns: TableColumn<DraftOrder>[] = [
    {
      key: "code",
      header: "Mã nháp",
      render: (draft) => {
        const badge = getDraftOrderStatusLabel(draft.status);
        return (
          <div className="inline-flex flex-wrap items-center gap-[var(--space-2)]">
            <span className="font-semibold text-[var(--color-text)]">
              {formatOrderCode(draft._id)}
            </span>
            <Badge tone={badge.tone} className="whitespace-nowrap">
              {badge.label}
            </Badge>
          </div>
        );
      },
    },
    {
      key: "customer",
      header: "Khách hàng",
      render: (draft) => (
        <div className="min-w-0">
          <div className="truncate font-medium text-[var(--color-text)]">
            {draft.customer?.name || "Khách lẻ"}
          </div>
          {draft.customer?.email && (
            <div className="truncate text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
              {draft.customer.email}
            </div>
          )}
        </div>
      ),
    },
    {
      key: "items",
      header: "Sản phẩm",
      align: "right",
      render: (draft) => {
        const totalQty =
          draft.items?.reduce((sum, it) => sum + (it.qty || 0), 0) ?? 0;
        return (
          <div className="flex flex-col items-end">
            <span className="whitespace-nowrap">{totalQty} sản phẩm</span>
            {draft.discountCode && (
              <span className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                Mã: {draft.discountCode}
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: "subtotal",
      header: "Tạm tính",
      align: "right",
      render: (draft) => (
        <span className="whitespace-nowrap font-semibold text-[var(--color-text)]">
          {formatVnd(computeDraftSubtotal(draft, productMap))}
        </span>
      ),
    },
    {
      key: "updatedAt",
      header: "Cập nhật",
      render: (draft) => (
        <span className="whitespace-nowrap text-[var(--color-muted)]">
          {formatDateTime(draft.updatedAt ?? draft.createdAt) || "—"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Thao tác",
      align: "right",
      render: (draft) => {
        const isOpen = (draft.status ?? "open") === "open";
        return (
          <div
            className="flex flex-wrap items-center justify-end gap-[var(--space-2)]"
            onClick={(e) => e.stopPropagation()}
          >
            {isOpen ? (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => navigate(`/draft-orders/${draft._id}`)}
                >
                  Sửa
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => {
                    setDeleteError(null);
                    setDeleteTarget(draft);
                  }}
                >
                  Xóa
                </Button>
              </>
            ) : (
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  navigate(
                    draft.orderId
                      ? `/orders/${draft.orderId}`
                      : `/draft-orders/${draft._id}`
                  )
                }
              >
                {draft.orderId ? "Xem đơn" : "Xem"}
              </Button>
            )}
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
          loadedCount={loadedDrafts.length}
          total={total}
          hasFilters={hasFilters}
        />

        <ResourceList<DraftOrder>
          title="Đơn hàng nháp"
          subtitle="Tạo đơn hộ khách qua chat, điện thoại và chuyển thành đơn hàng chính thức"
          primaryAction={{
            label: "Tạo đơn nháp",
            onClick: () => navigate("/draft-orders/new"),
          }}
          items={filteredDrafts}
          columns={columns}
          rowKey="_id"
          onRowClick={(draft) => navigate(`/draft-orders/${draft._id}`)}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Tìm theo mã nháp, khách hàng, ghi chú hoặc mã giảm giá..."
          filters={[
            {
              key: "status",
              label: "Trạng thái",
              value: statusFilter,
              onChange: setStatusFilter,
              options: [
                { label: "Tất cả trạng thái", value: "all" },
                { label: "Đang mở", value: "open" },
                { label: "Đã tạo đơn", value: "completed" },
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
          loading={draftsQuery.isPending}
          error={
            deleteError ??
            (draftsQuery.isError ? getErrorMessage(draftsQuery.error) : null)
          }
          onRetry={() => draftsQuery.refetch()}
          labels={viResourceListLabels}
          emptyState={{
            title: hasFilters
              ? "Không tìm thấy đơn nháp phù hợp"
              : "Chưa có đơn hàng nháp nào",
            body: hasFilters
              ? "Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc trạng thái."
              : "Tạo đơn nháp khi khách đặt hàng qua tin nhắn hoặc điện thoại.",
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
                  label: "Tạo đơn nháp",
                  onClick: () => navigate("/draft-orders/new"),
                },
          }}
        />
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Xóa đơn nháp"
        description={`Bạn có chắc muốn xóa đơn nháp ${deleteTarget ? formatOrderCode(deleteTarget._id) : ""}? Hành động này không thể hoàn tác.`}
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
