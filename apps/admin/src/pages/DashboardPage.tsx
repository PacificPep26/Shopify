import { useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { Badge, Button, Card, EmptyState, Table, type TableColumn } from "@shoptify/ui";
import { ErrorAlert, isForbiddenError } from "../components/ErrorAlert";
import { RevenueChart } from "../components/RevenueChart";
import { api } from "../lib/api";
import {
  formatOrderCode,
  formatVnd,
  getFinancialStatusLabel,
  getFulfillmentStatusLabel,
  isOrderCancelled,
  isOrderClosed,
} from "../lib/format";
import { useSession } from "../lib/session";
import type { Order } from "../types";
import { ForbiddenPage } from "./ForbiddenPage";

export function DashboardPage() {
  const navigate = useNavigate();
  const { hasAccess, me, currentStore } = useSession();
  const canViewOrders = hasAccess("orders");

  const ordersQuery = useQuery({
    queryKey: ["orders"],
    queryFn: api.getOrders,
    enabled: canViewOrders,
  });

  const analyticsQuery = useQuery({
    queryKey: ["analytics", 30],
    queryFn: () => api.getAnalytics(30),
    enabled: canViewOrders,
  });

  if (!canViewOrders) {
    return (
      <div className="flex flex-col gap-[var(--space-4)]">
        <Card
          title={`Xin chào${me?.user?.name ? `, ${me.user.name}` : ""}`}
          subtitle={`Bạn đang làm việc tại cửa hàng ${currentStore?.name || ""}`}
        >
          <div className="flex flex-col gap-[var(--space-4)]">
            <p className="text-[length:var(--font-base)] text-[var(--color-muted)]">
              Chọn một mục chức năng được cấp quyền bên dưới để bắt đầu làm việc.
            </p>
            <div className="flex flex-wrap gap-[var(--space-2)]">
              {hasAccess("products") && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => navigate("/products")}
                >
                  Quản lý sản phẩm
                </Button>
              )}
              {hasAccess("products") && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => navigate("/collections")}
                >
                  Bộ sưu tập
                </Button>
              )}
              {hasAccess("customers") && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => navigate("/customers")}
                >
                  Khách hàng
                </Button>
              )}
              {hasAccess("discounts") && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => navigate("/discounts")}
                >
                  Giảm giá
                </Button>
              )}
              {hasAccess("theme") && (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => navigate("/theme")}
                  >
                    Giao diện
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => navigate("/pages")}
                  >
                    Trang nội dung
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => navigate("/menus")}
                  >
                    Menu
                  </Button>
                </>
              )}
              {hasAccess("settings") && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => navigate("/settings")}
                >
                  Cài đặt
                </Button>
              )}
            </div>
          </div>
        </Card>
      </div>
    );
  }

  if (ordersQuery.isPending) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col gap-[var(--space-4)]"
      >
        <span className="sr-only">Đang tải dữ liệu tổng quan...</span>
        <div className="grid grid-cols-1 gap-[var(--space-4)] sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse motion-reduce:animate-none rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]"
            />
          ))}
        </div>
        <div className="h-64 animate-pulse motion-reduce:animate-none rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]" />
      </div>
    );
  }

  if (ordersQuery.isError) {
    if (isForbiddenError(ordersQuery.error)) {
      return <ForbiddenPage message={ordersQuery.error.message} />;
    }
    return (
      <Card title="Tổng quan">
        <ErrorAlert
          error={ordersQuery.error}
          onRetry={() => ordersQuery.refetch()}
        />
      </Card>
    );
  }

  const orders = ordersQuery.data ?? [];
  const totalOrders = orders.length;
  const totalRevenue = orders
    .filter((order) => !isOrderCancelled(order))
    .reduce((sum, order) => sum + (order.total || 0), 0);
  const pendingOrders = orders.filter(
    (order) =>
      !isOrderCancelled(order) &&
      !isOrderClosed(order) &&
      ((order.financialStatus ?? "pending") === "pending" ||
        (order.fulfillmentStatus ?? "unfulfilled") !== "fulfilled")
  ).length;
  const recentOrders = [...orders]
    .sort((a, b) => (b.number ?? 0) - (a.number ?? 0))
    .slice(0, 5);

  const columns: TableColumn<Order>[] = [
    {
      key: "code",
      header: "Mã đơn",
      render: (order) => (
        <div className="inline-flex flex-wrap items-center gap-[var(--space-2)]">
          <span className="font-medium text-[var(--color-text)]">
            {formatOrderCode(order)}
          </span>
          {isOrderCancelled(order) && (
            <Badge tone="danger" className="whitespace-nowrap">
              Đã hủy
            </Badge>
          )}
          {isOrderClosed(order) && (
            <Badge tone="neutral" className="whitespace-nowrap">
              Đã lưu trữ
            </Badge>
          )}
        </div>
      ),
    },
    {
      key: "customer",
      header: "Khách hàng",
      render: (order) => (
        <span className="text-[var(--color-text)]">
          {order.customer?.name || order.customer?.email || "Khách lẻ"}
        </span>
      ),
    },
    {
      key: "items",
      header: "Số lượng",
      align: "right",
      render: (order) =>
        `${order.items?.reduce((acc, it) => acc + (it.qty || 0), 0) ?? 0} sp`,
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
        <span className="whitespace-nowrap font-semibold text-[var(--color-text)]">
          {formatVnd(order.total)}
        </span>
      ),
    },
  ];

  const analytics = analyticsQuery.data;

  return (
    <div className="flex flex-col gap-[var(--space-6)]">
      <div className="grid grid-cols-1 gap-[var(--space-4)] sm:grid-cols-2 lg:grid-cols-3">
        <Card padding="md">
          <p className="text-[length:var(--font-base)] text-[var(--color-muted)]">
            Tổng số đơn hàng
          </p>
          <p className="mt-[var(--space-2)] font-semibold text-[length:var(--font-title)] leading-tight text-[var(--color-text)] xl:text-[length:var(--font-hero)]">
            {totalOrders}
          </p>
          <p className="mt-[var(--space-1)] text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
            {pendingOrders} đơn cần xử lý
          </p>
        </Card>

        <Card padding="md">
          <p className="text-[length:var(--font-base)] text-[var(--color-muted)]">
            Tổng doanh thu
          </p>
          <p className="mt-[var(--space-2)] whitespace-nowrap font-semibold text-[length:var(--font-title)] leading-tight text-[var(--color-text)] xl:text-[length:var(--font-hero)]">
            {formatVnd(totalRevenue)}
          </p>
          <p className="mt-[var(--space-1)] text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
            Tính trên các đơn hàng chưa hủy
          </p>
        </Card>

        <Card padding="md" className="sm:col-span-2 lg:col-span-1">
          <p className="text-[length:var(--font-base)] text-[var(--color-muted)]">
            Thao tác nhanh
          </p>
          <div className="mt-[var(--space-3)] flex flex-wrap gap-[var(--space-2)]">
            {hasAccess("products") && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => navigate("/products/new")}
              >
                Thêm sản phẩm
              </Button>
            )}
            {hasAccess("discounts") && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => navigate("/discounts/new")}
              >
                Tạo giảm giá
              </Button>
            )}
            {hasAccess("admin") && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => navigate("/ai")}
              >
                Tạo cửa hàng AI
              </Button>
            )}
          </div>
        </Card>
      </div>

      <Card
        title="Tóm tắt 30 ngày qua"
        subtitle="Số liệu doanh thu, đơn hàng, sản phẩm bán chạy và giỏ bỏ dở"
        padding="md"
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate("/analytics")}
          >
            Xem phân tích chi tiết
          </Button>
        }
      >
        {analyticsQuery.isPending ? (
          <div
            role="status"
            aria-live="polite"
            className="h-44 animate-pulse motion-reduce:animate-none rounded-[var(--radius-sm)] bg-[var(--color-bg)]"
          >
            <span className="sr-only">Đang tải tóm tắt 30 ngày...</span>
          </div>
        ) : analyticsQuery.isError ? (
          <ErrorAlert
            error={analyticsQuery.error}
            onRetry={() => analyticsQuery.refetch()}
          />
        ) : analytics ? (
          <div className="flex flex-col gap-[var(--space-4)]">
            <div className="grid grid-cols-1 gap-[var(--space-3)] sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] p-[var(--space-3)]">
                <div className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                  Doanh thu 30 ngày
                </div>
                <div className="mt-[var(--space-1)] whitespace-nowrap font-semibold text-[length:var(--font-title)] text-[var(--color-text)]">
                  {formatVnd(analytics.totals.revenue)}
                </div>
              </div>
              <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] p-[var(--space-3)]">
                <div className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                  Đơn hợp lệ / Giá trị TB
                </div>
                <div className="mt-[var(--space-1)] font-semibold text-[length:var(--font-title)] text-[var(--color-text)]">
                  {analytics.totals.orders} đơn
                </div>
                <div className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                  TB: {formatVnd(analytics.totals.averageOrder)}
                </div>
              </div>
              <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] p-[var(--space-3)]">
                <div className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                  Đã thu / Hoàn tiền
                </div>
                <div className="mt-[var(--space-1)] whitespace-nowrap font-semibold text-[length:var(--font-title)] text-[var(--color-success)]">
                  {formatVnd(analytics.totals.collected)}
                </div>
                <div className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                  Hoàn: {formatVnd(analytics.totals.refunded)}
                </div>
              </div>
              <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] p-[var(--space-3)]">
                <div className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                  Giỏ bỏ dở & Khôi phục
                </div>
                <div className="mt-[var(--space-1)] font-semibold text-[length:var(--font-title)] text-[var(--color-text)]">
                  {analytics.abandonedCheckouts.recoveryRate}%
                </div>
                <div className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                  {analytics.abandonedCheckouts.recovered}/
                  {analytics.abandonedCheckouts.total} giỏ
                </div>
              </div>
            </div>

            <RevenueChart days={30} byDay={analytics.byDay} compact />

            {analytics.topProducts.length > 0 && (
              <div className="flex flex-col gap-[var(--space-2)] border-t border-[var(--color-border)] pt-[var(--space-3)]">
                <h3 className="font-semibold text-[length:var(--font-base)] text-[var(--color-text)]">
                  Sản phẩm bán chạy (30 ngày)
                </h3>
                <ul className="divide-y divide-[var(--color-border)] rounded-[var(--radius-sm)] border border-[var(--color-border)]">
                  {analytics.topProducts.slice(0, 5).map((item, idx) => (
                    <li
                      key={item.productId || `${item.title}-${idx}`}
                      className="flex flex-wrap items-center justify-between gap-[var(--space-2)] px-[var(--space-3)] py-[var(--space-2)] text-[length:var(--font-base)]"
                    >
                      <span className="min-w-0 flex-1 break-words font-medium text-[var(--color-text)]">
                        {item.title}
                      </span>
                      <span className="shrink-0 text-[var(--color-muted)]">
                        {item.qty} sp
                      </span>
                      <span className="shrink-0 whitespace-nowrap font-semibold text-[var(--color-text)]">
                        {formatVnd(item.revenue)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : null}
      </Card>

      <Card
        title="Đơn hàng gần đây"
        subtitle="5 đơn hàng mới nhất của cửa hàng"
        padding="none"
        actions={
          orders.length > 0 ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate("/orders")}
            >
              Xem tất cả
            </Button>
          ) : undefined
        }
      >
        {orders.length === 0 ? (
          <EmptyState
            title="Chưa có đơn hàng nào"
            body="Khi khách hàng đặt mua từ cửa hàng của bạn, đơn hàng và doanh thu sẽ hiển thị tại đây."
            action={{
              label: "Quản lý sản phẩm",
              onClick: () => navigate("/products"),
            }}
          />
        ) : (
          <Table
            columns={columns}
            data={recentOrders}
            rowKey="_id"
            onRowClick={(order) => navigate(`/orders/${order._id}`)}
            className="p-[var(--space-3)] md:p-0"
          />
        )}
      </Card>
    </div>
  );
}
