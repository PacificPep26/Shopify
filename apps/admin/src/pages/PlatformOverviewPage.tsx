import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Table,
  type TableColumn,
} from "@shoptify/ui";
import { ErrorAlert, isForbiddenError } from "../components/ErrorAlert";
import { SignupsChart } from "../components/SignupsChart";
import { api } from "../lib/api";
import {
  formatNumber,
  formatVnd,
  getPlanLabel,
  getStorefrontUrl,
  getSubscriptionStatusMeta,
} from "../lib/format";
import type { PlatformSubscriptionCount, PlatformTopStore } from "../types";
import { ForbiddenPage } from "./ForbiddenPage";

export function PlatformOverviewPage() {
  const navigate = useNavigate();

  const statsQuery = useQuery({
    queryKey: ["platform", "stats"],
    queryFn: api.getPlatformStats,
  });

  if (statsQuery.isPending) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col gap-[var(--space-4)]"
      >
        <span className="sr-only">Đang tải thống kê nền tảng...</span>
        <div className="grid grid-cols-1 gap-[var(--space-4)] sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((idx) => (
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

  if (statsQuery.isError) {
    if (isForbiddenError(statsQuery.error)) {
      return <ForbiddenPage message={statsQuery.error.message} />;
    }
    return (
      <Card title="Tổng quan nền tảng">
        <ErrorAlert
          error={statsQuery.error}
          onRetry={() => statsQuery.refetch()}
        />
      </Card>
    );
  }

  const data = statsQuery.data;
  const { totals, last30d, subscriptions, signupsByDay, topStores } = data;

  const subscriptionColumns: TableColumn<PlatformSubscriptionCount>[] = [
    {
      key: "plan",
      header: "Gói thuê bao",
      render: (row) => (
        <span className="font-medium text-[var(--color-text)]">
          {getPlanLabel(row.plan)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Trạng thái",
      render: (row) => {
        const meta = getSubscriptionStatusMeta(row.status);
        return (
          <Badge tone={meta.tone} className="whitespace-nowrap">
            {meta.label}
          </Badge>
        );
      },
    },
    {
      key: "count",
      header: "Số lượng",
      align: "right",
      render: (row) => (
        <span className="whitespace-nowrap font-semibold text-[var(--color-text)]">
          {formatNumber(row.count)}
        </span>
      ),
    },
  ];

  const topStoreColumns: TableColumn<PlatformTopStore>[] = [
    {
      key: "name",
      header: "Cửa hàng",
      render: (row) => (
        <div className="min-w-0">
          <div className="break-words font-medium text-[var(--color-text)]">
            {row.name || "Chưa đặt tên"}
          </div>
          {row.slug && (
            <a
              href={getStorefrontUrl(row.slug)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center text-[length:calc(var(--font-base)*0.857)] text-[var(--color-accent)] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] md:min-h-0"
            >
              /{row.slug}
            </a>
          )}
        </div>
      ),
    },
    {
      key: "orders",
      header: "Số đơn",
      align: "right",
      render: (row) => (
        <span className="whitespace-nowrap">
          {formatNumber(row.orders)} đơn
        </span>
      ),
    },
    {
      key: "revenue",
      header: "Doanh thu",
      align: "right",
      render: (row) => (
        <span className="whitespace-nowrap font-semibold text-[var(--color-text)]">
          {formatVnd(row.revenue)}
        </span>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-[var(--space-6)]">
      <div className="flex flex-wrap items-center justify-between gap-[var(--space-3)]">
        <div>
          <h2 className="font-semibold text-[length:var(--font-title)] text-[var(--color-text)]">
            Số liệu toàn nền tảng
          </h2>
          <p className="text-[length:var(--font-base)] text-[var(--color-muted)]">
            GMV tính theo tổng giá trị đơn hàng chưa hủy (VND)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-[var(--space-2)]">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate("/platform/orgs")}
          >
            Quản lý tổ chức
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate("/platform/audit")}
          >
            Xem nhật ký
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-[var(--space-4)] sm:grid-cols-2 lg:grid-cols-3">
        <Card padding="md">
          <p className="text-[length:var(--font-base)] text-[var(--color-muted)]">
            Tổ chức
          </p>
          <p className="mt-[var(--space-2)] font-semibold text-[length:var(--font-title)] text-[var(--color-text)]">
            {formatNumber(totals.organizations)}
          </p>
          <p className="mt-[var(--space-1)] text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
            Tổng số tổ chức đã đăng ký
          </p>
        </Card>

        <Card padding="md">
          <p className="text-[length:var(--font-base)] text-[var(--color-muted)]">
            Cửa hàng
          </p>
          <p className="mt-[var(--space-2)] font-semibold text-[length:var(--font-title)] text-[var(--color-text)]">
            {formatNumber(totals.stores)}
          </p>
          <p className="mt-[var(--space-1)] text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
            Tổng số storefront trên hệ thống
          </p>
        </Card>

        <Card padding="md">
          <p className="text-[length:var(--font-base)] text-[var(--color-muted)]">
            Người dùng
          </p>
          <p className="mt-[var(--space-2)] font-semibold text-[length:var(--font-title)] text-[var(--color-text)]">
            {formatNumber(totals.users)}
          </p>
          <p className="mt-[var(--space-1)] text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
            Chủ shop và nhân viên
          </p>
        </Card>

        <Card padding="md">
          <p className="text-[length:var(--font-base)] text-[var(--color-muted)]">
            Tổng đơn hàng
          </p>
          <p className="mt-[var(--space-2)] font-semibold text-[length:var(--font-title)] text-[var(--color-text)]">
            {formatNumber(totals.orders)}
          </p>
          <p className="mt-[var(--space-1)] text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
            Không tính đơn đã hủy
          </p>
        </Card>

        <Card padding="md">
          <p className="text-[length:var(--font-base)] text-[var(--color-muted)]">
            GMV tổng
          </p>
          <p className="mt-[var(--space-2)] break-words font-semibold text-[length:var(--font-title)] text-[var(--color-text)]">
            {formatVnd(totals.gmv)}
          </p>
          <p className="mt-[var(--space-1)] text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
            Tổng giá trị giao dịch toàn thời gian
          </p>
        </Card>

        <Card padding="md">
          <p className="text-[length:var(--font-base)] text-[var(--color-muted)]">
            GMV 30 ngày
          </p>
          <p className="mt-[var(--space-2)] break-words font-semibold text-[length:var(--font-title)] text-[var(--color-success)]">
            {formatVnd(last30d.gmv)}
          </p>
          <p className="mt-[var(--space-1)] text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
            {formatNumber(last30d.orders)} đơn trong 30 ngày qua
          </p>
        </Card>
      </div>

      <Card
        title="Đăng ký mới theo ngày"
        subtitle="Số tổ chức tạo mới trong 30 ngày gần nhất"
        padding="md"
      >
        <SignupsChart days={30} signupsByDay={signupsByDay} />
      </Card>

      <div className="grid grid-cols-1 gap-[var(--space-4)] lg:grid-cols-2">
        <Card
          title="Gói thuê bao theo trạng thái"
          subtitle="Phân bổ gói dịch vụ hiện tại của các tổ chức"
          padding="none"
        >
          {subscriptions.length === 0 ? (
            <EmptyState
              title="Chưa có dữ liệu thuê bao"
              body="Khi có tổ chức đăng ký gói dịch vụ, thống kê sẽ hiển thị tại đây."
            />
          ) : (
            <Table
              columns={subscriptionColumns}
              data={subscriptions}
              rowKey={(row) => `${row.plan || "none"}-${row.status || "none"}`}
              className="p-[var(--space-3)] md:p-0"
            />
          )}
        </Card>

        <Card
          title="Cửa hàng doanh thu cao nhất (30 ngày)"
          subtitle="Top cửa hàng theo doanh thu trong 30 ngày qua"
          padding="none"
        >
          {topStores.length === 0 ? (
            <EmptyState
              title="Chưa có doanh thu 30 ngày"
              body="Chưa có cửa hàng nào phát sinh đơn hàng hợp lệ trong 30 ngày qua."
            />
          ) : (
            <Table
              columns={topStoreColumns}
              data={topStores}
              rowKey={(row, idx) => row.storeId || `${row.slug || idx}`}
              className="p-[var(--space-3)] md:p-0"
            />
          )}
        </Card>
      </div>
    </div>
  );
}
