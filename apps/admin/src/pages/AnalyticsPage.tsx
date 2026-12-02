import { useState } from "react";
import { useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { Button, Card, EmptyState, Table, type TableColumn } from "@shoptify/ui";
import { ErrorAlert, isForbiddenError } from "../components/ErrorAlert";
import { RevenueChart } from "../components/RevenueChart";
import { api } from "../lib/api";
import { formatVnd } from "../lib/format";
import type { AnalyticsTopProduct } from "../types";
import { ForbiddenPage } from "./ForbiddenPage";

const DAY_OPTIONS = [7, 30, 90] as const;
type DayRange = (typeof DAY_OPTIONS)[number];

export function AnalyticsPage() {
  const navigate = useNavigate();
  const [days, setDays] = useState<DayRange>(30);

  const analyticsQuery = useQuery({
    queryKey: ["analytics", days],
    queryFn: () => api.getAnalytics(days),
  });

  if (analyticsQuery.isPending) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col gap-[var(--space-4)]"
      >
        <span className="sr-only">Đang tải dữ liệu phân tích...</span>
        <div className="grid grid-cols-1 gap-[var(--space-4)] sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((idx) => (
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

  if (analyticsQuery.isError) {
    if (isForbiddenError(analyticsQuery.error)) {
      return <ForbiddenPage message={analyticsQuery.error.message} />;
    }
    return (
      <Card title="Phân tích cửa hàng">
        <ErrorAlert
          error={analyticsQuery.error}
          onRetry={() => analyticsQuery.refetch()}
        />
      </Card>
    );
  }

  const data = analyticsQuery.data;
  const { totals, byDay, topProducts, abandonedCheckouts } = data;

  const topProductColumns: TableColumn<AnalyticsTopProduct>[] = [
    {
      key: "title",
      header: "Sản phẩm",
      render: (item) => (
        <span className="break-words font-medium text-[var(--color-text)]">
          {item.title}
        </span>
      ),
    },
    {
      key: "qty",
      header: "Đã bán",
      align: "right",
      render: (item) => (
        <span className="whitespace-nowrap">{item.qty} sp</span>
      ),
    },
    {
      key: "revenue",
      header: "Doanh thu",
      align: "right",
      render: (item) => (
        <span className="whitespace-nowrap font-semibold text-[var(--color-text)]">
          {formatVnd(item.revenue)}
        </span>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-[var(--space-6)]">
      <div className="flex flex-wrap items-center justify-between gap-[var(--space-3)]">
        <div>
          <h2 className="font-semibold text-[length:var(--font-title)] text-[var(--color-text)]">
            Báo cáo {days} ngày qua
          </h2>
          <p className="text-[length:var(--font-base)] text-[var(--color-muted)]">
            Doanh thu không bao gồm các đơn hàng đã hủy
          </p>
        </div>

        <div
          role="group"
          aria-label="Chọn khoảng thời gian phân tích"
          className="flex flex-wrap items-center gap-[var(--space-2)]"
        >
          {DAY_OPTIONS.map((option) => (
            <Button
              key={option}
              variant={days === option ? "primary" : "secondary"}
              size="sm"
              aria-pressed={days === option}
              onClick={() => setDays(option)}
            >
              {option} ngày
            </Button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-[var(--space-4)] sm:grid-cols-2 lg:grid-cols-4">
        <Card padding="md">
          <p className="text-[length:var(--font-base)] text-[var(--color-muted)]">
            Doanh thu
          </p>
          <p className="mt-[var(--space-2)] whitespace-nowrap font-semibold text-[length:var(--font-title)] text-[var(--color-text)]">
            {formatVnd(totals.revenue)}
          </p>
          <p className="mt-[var(--space-1)] text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
            Đã trừ {totals.cancelled} đơn hủy
          </p>
        </Card>

        <Card padding="md">
          <p className="text-[length:var(--font-base)] text-[var(--color-muted)]">
            Đơn hàng hợp lệ
          </p>
          <p className="mt-[var(--space-2)] font-semibold text-[length:var(--font-title)] text-[var(--color-text)]">
            {totals.orders}
          </p>
          <p className="mt-[var(--space-1)] text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
            Giá trị TB: {formatVnd(totals.averageOrder)}
          </p>
        </Card>

        <Card padding="md">
          <p className="text-[length:var(--font-base)] text-[var(--color-muted)]">
            Thực thu
          </p>
          <p className="mt-[var(--space-2)] whitespace-nowrap font-semibold text-[length:var(--font-title)] text-[var(--color-success)]">
            {formatVnd(totals.collected)}
          </p>
          <p className="mt-[var(--space-1)] text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
            Đã hoàn: {formatVnd(totals.refunded)}
          </p>
        </Card>

        <Card padding="md">
          <p className="text-[length:var(--font-base)] text-[var(--color-muted)]">
            Tỷ lệ khôi phục giỏ
          </p>
          <p className="mt-[var(--space-2)] font-semibold text-[length:var(--font-title)] text-[var(--color-text)]">
            {abandonedCheckouts.recoveryRate}%
          </p>
          <p className="mt-[var(--space-1)] text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
            {abandonedCheckouts.recovered}/{abandonedCheckouts.total} giỏ bỏ dở
          </p>
        </Card>
      </div>

      <Card
        title="Doanh thu theo ngày"
        subtitle={`Biểu đồ cột trong ${days} ngày gần nhất (đơn vị VND)`}
        padding="md"
      >
        <RevenueChart days={days} byDay={byDay} />
      </Card>

      <div className="grid grid-cols-1 gap-[var(--space-4)] lg:grid-cols-3">
        <Card
          title="Sản phẩm bán chạy"
          subtitle="Top sản phẩm theo doanh thu (đã trừ số lượng hoàn)"
          padding="none"
          className="lg:col-span-2"
        >
          {topProducts.length === 0 ? (
            <EmptyState
              title="Chưa có dữ liệu sản phẩm"
              body={`Không có sản phẩm nào phát sinh đơn trong ${days} ngày qua.`}
            />
          ) : (
            <Table
              columns={topProductColumns}
              data={topProducts}
              rowKey={(item, idx) => item.productId || `${item.title}-${idx}`}
              onRowClick={(item) => {
                if (item.productId) {
                  navigate(`/products/${item.productId}`);
                }
              }}
              className="p-[var(--space-3)] md:p-0"
            />
          )}
        </Card>

        <Card
          title="Giỏ bỏ dở & Khôi phục"
          subtitle={`Tổng hợp trong ${days} ngày`}
          padding="md"
          actions={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate("/abandoned-checkouts")}
            >
              Xem giỏ bỏ dở
            </Button>
          }
        >
          <div className="flex flex-col gap-[var(--space-4)]">
            <div className="flex flex-col gap-[var(--space-2)]">
              <div className="flex items-center justify-between text-[length:var(--font-base)]">
                <span className="text-[var(--color-muted)]">
                  Tỷ lệ khôi phục
                </span>
                <span className="font-semibold text-[var(--color-text)]">
                  {abandonedCheckouts.recoveryRate}%
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-[var(--radius-pill)] bg-[var(--color-bg)]">
                <div
                  className="h-full rounded-[var(--radius-pill)] bg-[var(--color-success)] transition-all motion-reduce:transition-none"
                  style={{
                    width: `${Math.min(100, Math.max(0, abandonedCheckouts.recoveryRate))}%`,
                  }}
                />
              </div>
            </div>

            <dl className="flex flex-col gap-[var(--space-2)] border-t border-[var(--color-border)] pt-[var(--space-3)] text-[length:var(--font-base)]">
              <div className="flex items-center justify-between gap-[var(--space-2)]">
                <dt className="text-[var(--color-muted)]">Tổng giỏ bỏ dở</dt>
                <dd className="font-medium text-[var(--color-text)]">
                  {abandonedCheckouts.total}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-[var(--space-2)]">
                <dt className="text-[var(--color-muted)]">Đã khôi phục</dt>
                <dd className="font-medium text-[var(--color-success)]">
                  {abandonedCheckouts.recovered}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-[var(--space-2)]">
                <dt className="text-[var(--color-muted)]">Chưa hoàn tất</dt>
                <dd className="font-medium text-[var(--color-text)]">
                  {abandonedCheckouts.open}
                </dd>
              </div>
            </dl>
          </div>
        </Card>
      </div>
    </div>
  );
}
