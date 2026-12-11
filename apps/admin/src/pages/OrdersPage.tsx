import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { Badge, Button, ResourceList, type TableColumn, IllustrationOrders } from "@shoptify/ui";
import { LoadedFilterNotice } from "../components/LoadedFilterNotice";
import { api } from "../lib/api";
import {
  formatNumber,
  formatOrderCode,
  formatVnd,
  getErrorMessage,
  getFinancialStatusLabel,
  getFulfillmentStatusLabel,
  isOrderCancelled,
  isOrderClosed,
} from "../lib/format";
import { viResourceListLabels } from "../lib/ui-labels";
import type { Order } from "../types";

const PAGE_SIZE = 25;

export function OrdersPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [financialFilter, setFinancialFilter] = useState("all");
  const [fulfillmentFilter, setFulfillmentFilter] = useState("all");
  const [lifecycleFilter, setLifecycleFilter] = useState("all");
  const [page, setPage] = useState(1);

  const ordersQuery = useQuery({
    queryKey: ["orders", "page", page],
    queryFn: () => api.getOrdersPage({ page, limit: PAGE_SIZE }),
  });

  const loadedOrders = ordersQuery.data?.items ?? [];
  const total = ordersQuery.data?.total ?? loadedOrders.length;

  const filteredOrders = useMemo(() => {
    const list = [...loadedOrders].sort(
      (a, b) => (b.number ?? 0) - (a.number ?? 0)
    );
    const keyword = search.trim().toLowerCase();

    return list.filter((order) => {
      const cancelled = isOrderCancelled(order);
      const closed = isOrderClosed(order);
      const financial = order.financialStatus ?? "pending";
      const fulfillment = order.fulfillmentStatus ?? "unfulfilled";

      if (financialFilter !== "all") {
        if (financialFilter === "pending" && (cancelled || financial !== "pending")) {
          return false;
        }
        if (financialFilter === "paid" && (cancelled || financial !== "paid")) {
          return false;
        }
        if (
          financialFilter === "partially_refunded" &&
          financial !== "partially_refunded"
        ) {
          return false;
        }
        if (financialFilter === "refunded" && financial !== "refunded") {
          return false;
        }
      }

      if (fulfillmentFilter !== "all") {
        if (cancelled || fulfillment !== fulfillmentFilter) {
          return false;
        }
      }

      if (lifecycleFilter === "open" && (cancelled || closed)) return false;
      if (lifecycleFilter === "closed" && (!closed || cancelled)) return false;
      if (lifecycleFilter === "cancelled" && !cancelled) return false;

      if (!keyword) return true;
      return (
        order._id.toLowerCase().includes(keyword) ||
        formatOrderCode(order).toLowerCase().includes(keyword) ||
        String(order.number ?? "").includes(keyword) ||
        (order.discountCode ?? "").toLowerCase().includes(keyword) ||
        (order.customer?.name ?? "").toLowerCase().includes(keyword) ||
        (order.customer?.email ?? "").toLowerCase().includes(keyword) ||
        (order.tags ?? []).some((tag) => tag.toLowerCase().includes(keyword))
      );
    });
  }, [
    loadedOrders,
    search,
    financialFilter,
    fulfillmentFilter,
    lifecycleFilter,
  ]);

  const columns: TableColumn<Order>[] = [
    {
      key: "code",
      header: "Mã đơn",
      render: (order) => {
        const cancelled = isOrderCancelled(order);
        const closed = isOrderClosed(order);
        return (
          <div className="inline-flex flex-wrap items-center gap-[var(--space-2)]">
            <span className="font-semibold text-[var(--color-text)]">
              {formatOrderCode(order)}
            </span>
            {cancelled && (
              <Badge tone="danger" className="whitespace-nowrap">
                Đã hủy
              </Badge>
            )}
            {closed && (
              <Badge tone="neutral" className="whitespace-nowrap">
                Đã lưu trữ
              </Badge>
            )}
          </div>
        );
      },
    },
    {
      key: "customer",
      header: "Khách hàng",
      render: (order) => (
        <div className="min-w-0">
          <div className="truncate font-medium text-[var(--color-text)]">
            {order.customer?.name || "Khách lẻ"}
          </div>
          {order.customer?.email && (
            <div className="truncate text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
              {order.customer.email}
            </div>
          )}
        </div>
      ),
    },
    {
      key: "items",
      header: "Sản phẩm",
      align: "right",
      render: (order) =>
        `${order.items?.reduce((sum, it) => sum + (it.qty || 0), 0) ?? 0} sản phẩm`,
    },
    {
      key: "financialStatus",
      header: "Thanh toán",
      render: (order) => {
        const badge = getFinancialStatusLabel(order.financialStatus);
        return (
          <Badge tone={badge.tone} className="whitespace-nowrap">
            {badge.label}
          </Badge>
        );
      },
    },
    {
      key: "fulfillmentStatus",
      header: "Giao hàng",
      render: (order) => {
        const badge = getFulfillmentStatusLabel(order.fulfillmentStatus);
        return (
          <Badge tone={badge.tone} className="whitespace-nowrap">
            {badge.label}
          </Badge>
        );
      },
    },
    {
      key: "total",
      header: "Tổng tiền",
      align: "right",
      render: (order) => (
        <div className="flex flex-col items-end">
          <span className="whitespace-nowrap font-semibold text-[var(--color-text)]">
            {formatVnd(order.total)}
          </span>
          {order.discountCode && (
            <span className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
              Mã: {order.discountCode}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "action",
      header: "Chi tiết",
      align: "right",
      render: (order) => (
        <div onClick={(e) => e.stopPropagation()}>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate(`/orders/${order._id}`)}
          >
            Xem
          </Button>
        </div>
      ),
    },
  ];

  const hasFilters =
    Boolean(search.trim()) ||
    financialFilter !== "all" ||
    fulfillmentFilter !== "all" ||
    lifecycleFilter !== "all";

  return (
    <div className="flex flex-col gap-[var(--space-3)]">
      <LoadedFilterNotice
        loadedCount={loadedOrders.length}
        total={total}
        hasFilters={hasFilters}
      />

      <ResourceList<Order>
        title="Danh sách đơn hàng"
        subtitle="Theo dõi thanh toán, giao hàng và doanh thu từ khách hàng"
        items={filteredOrders}
        columns={columns}
        rowKey="_id"
        onRowClick={(order) => navigate(`/orders/${order._id}`)}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm theo #mã đơn, mã giảm giá, thẻ, tên hoặc email..."
        filters={[
          {
            key: "financial",
            label: "Thanh toán",
            value: financialFilter,
            onChange: setFinancialFilter,
            options: [
              { label: "Tất cả thanh toán", value: "all" },
              { label: "Chờ thanh toán", value: "pending" },
              { label: "Đã thanh toán", value: "paid" },
              { label: "Hoàn một phần", value: "partially_refunded" },
              { label: "Đã hoàn tiền", value: "refunded" },
            ],
          },
          {
            key: "fulfillment",
            label: "Giao hàng",
            value: fulfillmentFilter,
            onChange: setFulfillmentFilter,
            options: [
              { label: "Tất cả giao hàng", value: "all" },
              { label: "Chưa giao", value: "unfulfilled" },
              { label: "Giao một phần", value: "partially_fulfilled" },
              { label: "Đã giao", value: "fulfilled" },
            ],
          },
          {
            key: "lifecycle",
            label: "Tình trạng",
            value: lifecycleFilter,
            onChange: setLifecycleFilter,
            options: [
              { label: "Tất cả tình trạng", value: "all" },
              { label: "Đang mở", value: "open" },
              { label: "Đã lưu trữ", value: "closed" },
              { label: "Đã hủy", value: "cancelled" },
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
        loading={ordersQuery.isPending}
        error={ordersQuery.isError ? getErrorMessage(ordersQuery.error) : null}
        onRetry={() => ordersQuery.refetch()}
        labels={viResourceListLabels}
        emptyState={{
          illustration: hasFilters ? undefined : <IllustrationOrders />,
          title: hasFilters
            ? "Không tìm thấy đơn hàng phù hợp"
            : "Chưa có đơn hàng nào",
          body: hasFilters
            ? "Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc trạng thái."
            : "Đơn hàng mới từ cửa hàng sẽ xuất hiện tại đây.",
          action: hasFilters
            ? {
                label: "Xóa bộ lọc",
                variant: "secondary",
                onClick: () => {
                  setSearch("");
                  setFinancialFilter("all");
                  setFulfillmentFilter("all");
                  setLifecycleFilter("all");
                },
              }
            : undefined,
        }}
      />
    </div>
  );
}
