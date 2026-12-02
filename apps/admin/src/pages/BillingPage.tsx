import { useState } from "react";
import { useSearchParams } from "react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Badge, Button, Card, type BadgeTone } from "@shoptify/ui";
import { ErrorAlert, isForbiddenError } from "../components/ErrorAlert";
import { ApiError, api } from "../lib/api";
import { formatDateTime } from "../lib/format";
import type { PlanInfo, PlanKey } from "../types";
import { ForbiddenPage } from "./ForbiddenPage";

const UPGRADE_PLAN_KEYS: Array<"basic" | "pro" | "business"> = [
  "basic",
  "pro",
  "business",
];

function formatNumber(val: number): string {
  return new Intl.NumberFormat("vi-VN").format(val);
}

function formatLimit(limit: number): string {
  if (limit >= 1_000_000) return "1.000.000";
  return formatNumber(limit);
}

function formatFeePct(pct: number): string {
  const value = Math.round(pct * 10000) / 100;
  return `${value}%`;
}

function getSubscriptionStatusMeta(
  status: string | undefined,
  active: boolean
): { label: string; tone: BadgeTone } {
  if (!active) {
    return { label: "Hết hiệu lực", tone: "danger" };
  }
  switch (status) {
    case "active":
      return { label: "Đang hoạt động", tone: "success" };
    case "trialing":
      return { label: "Đang dùng thử", tone: "warning" };
    case "past_due":
      return { label: "Quá hạn thanh toán", tone: "danger" };
    case "canceled":
      return { label: "Đã hủy", tone: "neutral" };
    default:
      return { label: status || "Không rõ", tone: "neutral" };
  }
}

function UsageBar({
  label,
  used,
  limit,
}: {
  label: string;
  used: number;
  limit: number;
}) {
  const safeLimit = Math.max(1, limit);
  const pct = Math.min(100, Math.round((used / safeLimit) * 100));
  const atLimit = used >= limit;

  return (
    <div className="flex flex-col gap-[var(--space-2)]">
      <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)] text-[length:var(--font-base)]">
        <span className="font-medium text-[var(--color-text)]">{label}</span>
        <span
          className={
            atLimit
              ? "font-semibold text-[var(--color-danger)]"
              : "font-medium text-[var(--color-text)]"
          }
        >
          {formatNumber(used)} / {formatLimit(limit)}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-[var(--radius-pill)] bg-[var(--color-bg)]">
        <div
          style={{ width: `${pct}%` }}
          className={`h-full rounded-[var(--radius-pill)] transition-all motion-reduce:transition-none ${
            atLimit
              ? "bg-[var(--color-danger)]"
              : pct >= 80
                ? "bg-[var(--color-warning)]"
                : "bg-[var(--color-primary)]"
          }`}
        />
      </div>
    </div>
  );
}

export function BillingPage() {
  const [searchParams] = useSearchParams();
  const checkoutOk = searchParams.get("ok") === "1";

  const [pendingPlan, setPendingPlan] = useState<string | null>(null);
  const [notConfiguredMessage, setNotConfiguredMessage] = useState<
    string | null
  >(null);
  const [subscribeError, setSubscribeError] = useState<unknown>(null);

  const billingQuery = useQuery({
    queryKey: ["billing"],
    queryFn: api.getBilling,
  });

  const subscribeMutation = useMutation({
    mutationFn: (planKey: "basic" | "pro" | "business") =>
      api.subscribeBilling(planKey),
    onMutate: (planKey) => {
      setPendingPlan(planKey);
      setNotConfiguredMessage(null);
      setSubscribeError(null);
    },
    onSuccess: (res) => {
      if (res.url) {
        window.location.assign(res.url);
        return;
      }
      if (res.activated) {
        window.location.reload();
      }
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 501) {
        setNotConfiguredMessage(err.message);
      } else {
        setSubscribeError(err);
      }
    },
    onSettled: () => {
      setPendingPlan(null);
    },
  });

  if (billingQuery.isPending) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col gap-[var(--space-4)]"
      >
        <span className="sr-only">Đang tải thông tin gói dịch vụ...</span>
        <div className="h-36 animate-pulse motion-reduce:animate-none rounded-[var(--radius-md)] bg-[var(--color-surface)]" />
        <div className="h-44 animate-pulse motion-reduce:animate-none rounded-[var(--radius-md)] bg-[var(--color-surface)]" />
        <div className="grid grid-cols-1 gap-[var(--space-4)] md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-64 animate-pulse motion-reduce:animate-none rounded-[var(--radius-md)] bg-[var(--color-surface)]"
            />
          ))}
        </div>
      </div>
    );
  }

  if (billingQuery.isError) {
    if (isForbiddenError(billingQuery.error)) {
      return <ForbiddenPage message={billingQuery.error.message} />;
    }
    return (
      <Card title="Gói & Thanh toán">
        <ErrorAlert
          error={billingQuery.error}
          onRetry={() => billingQuery.refetch()}
        />
      </Card>
    );
  }

  const data = billingQuery.data;
  const statusMeta = getSubscriptionStatusMeta(
    data.subscription?.status,
    data.active
  );
  const currentPlanKey = data.subscription?.planKey as PlanKey | undefined;
  const periodEnd =
    data.subscription?.currentPeriodEnd || data.subscription?.trialEndsAt;

  return (
    <div className="flex flex-col gap-[var(--space-6)]">
      {checkoutOk && (
        <div
          role="status"
          className="rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-success)_10%,var(--color-surface))] px-[var(--space-4)] py-[var(--space-3)] text-[length:var(--font-base)] text-[var(--color-success)]"
        >
          Thanh toán hoàn tất. Trạng thái gói của bạn sẽ được cập nhật ngay khi
          hệ thống xác nhận.
        </div>
      )}

      {notConfiguredMessage && (
        <div
          role="status"
          className="rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-warning)_35%,transparent)] bg-[color-mix(in_srgb,var(--color-warning)_12%,var(--color-surface))] px-[var(--space-4)] py-[var(--space-3)] text-[length:var(--font-base)] text-[var(--color-text)]"
        >
          <p className="font-semibold">
            Cổng thanh toán trực tuyến chưa được bật trên hệ thống
          </p>
          <p className="mt-[var(--space-1)] text-[var(--color-muted)]">
            Chi tiết từ máy chủ: {notConfiguredMessage}. Vui lòng liên hệ quản
            trị viên để cấu hình thanh toán trước khi đăng ký gói.
          </p>
        </div>
      )}

      {subscribeError != null && <ErrorAlert error={subscribeError} />}

      <div className="grid grid-cols-1 gap-[var(--space-4)] lg:grid-cols-2">
        <Card
          title="Gói hiện tại"
          actions={<Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>}
        >
          <dl className="flex flex-col gap-[var(--space-3)] text-[length:var(--font-base)]">
            <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
              <dt className="text-[var(--color-muted)]">Tên gói</dt>
              <dd className="font-semibold text-[length:var(--font-title)] text-[var(--color-text)]">
                {data.plan.name}
              </dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
              <dt className="text-[var(--color-muted)]">Chi phí hàng tháng</dt>
              <dd className="font-medium text-[var(--color-text)]">
                {data.plan.priceMonthlyUsd === 0
                  ? "Miễn phí"
                  : `$${data.plan.priceMonthlyUsd} USD / tháng`}
              </dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
              <dt className="text-[var(--color-muted)]">Phí giao dịch</dt>
              <dd className="font-medium text-[var(--color-text)]">
                {formatFeePct(data.plan.transactionFeePct)}
              </dd>
            </div>
            {periodEnd && (
              <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
                <dt className="text-[var(--color-muted)]">
                  {data.subscription?.status === "trialing"
                    ? "Hết hạn dùng thử"
                    : "Chu kỳ hiện tại đến"}
                </dt>
                <dd className="font-medium text-[var(--color-text)]">
                  {formatDateTime(periodEnd) || "—"}
                </dd>
              </div>
            )}
          </dl>
        </Card>

        <Card
          title="Mức sử dụng hiện tại"
          subtitle="So sánh mức dùng thực tế với giới hạn gói"
        >
          <div className="flex flex-col gap-[var(--space-4)]">
            <UsageBar
              label="Cửa hàng (toàn tổ chức)"
              used={data.usage.stores}
              limit={data.plan.limits.stores}
            />
            <UsageBar
              label="Nhân viên (toàn tổ chức)"
              used={data.usage.staff}
              limit={data.plan.limits.staff}
            />
            <UsageBar
              label="Sản phẩm (cửa hàng hiện tại)"
              used={data.usage.products}
              limit={data.plan.limits.products}
            />
          </div>
        </Card>
      </div>

      <div className="flex flex-col gap-[var(--space-3)]">
        <div>
          <h2 className="font-semibold text-[length:var(--font-title)] text-[var(--color-text)]">
            Các gói dịch vụ
          </h2>
          <p className="text-[length:var(--font-base)] text-[var(--color-muted)]">
            Chọn gói phù hợp với quy mô cửa hàng của bạn (giá tham khảo theo
            USD/tháng)
          </p>
        </div>

        <div className="grid grid-cols-1 gap-[var(--space-4)] md:grid-cols-3">
          {UPGRADE_PLAN_KEYS.map((key) => {
            const plan: PlanInfo | undefined = data.plans[key];
            if (!plan) return null;
            const isCurrent = data.active && currentPlanKey === key;
            const isLoading = pendingPlan === key;

            return (
              <Card
                key={key}
                title={plan.name}
                actions={
                  isCurrent ? (
                    <Badge tone="success">Đang dùng</Badge>
                  ) : undefined
                }
                footer={
                  <Button
                    variant={isCurrent ? "secondary" : "primary"}
                    fullWidth
                    disabled={isCurrent || pendingPlan !== null}
                    loading={isLoading}
                    onClick={() => subscribeMutation.mutate(key)}
                  >
                    {isCurrent ? "Đang sử dụng" : "Nâng cấp"}
                  </Button>
                }
              >
                <div className="flex flex-col gap-[var(--space-4)]">
                  <div>
                    <span className="font-semibold text-[length:var(--font-hero)] leading-none text-[var(--color-text)]">
                      ${plan.priceMonthlyUsd}
                    </span>
                    <span className="ml-[var(--space-1)] text-[length:var(--font-base)] text-[var(--color-muted)]">
                      USD / tháng
                    </span>
                  </div>

                  <dl className="flex flex-col gap-[var(--space-2)] border-t border-[var(--color-border)] pt-[var(--space-3)] text-[length:var(--font-base)]">
                    <div className="flex items-center justify-between gap-[var(--space-2)]">
                      <dt className="text-[var(--color-muted)]">Cửa hàng tối đa</dt>
                      <dd className="font-medium text-[var(--color-text)]">
                        {formatLimit(plan.limits.stores)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-[var(--space-2)]">
                      <dt className="text-[var(--color-muted)]">Nhân viên tối đa</dt>
                      <dd className="font-medium text-[var(--color-text)]">
                        {formatLimit(plan.limits.staff)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-[var(--space-2)]">
                      <dt className="text-[var(--color-muted)]">Sản phẩm / cửa hàng</dt>
                      <dd className="font-medium text-[var(--color-text)]">
                        {formatLimit(plan.limits.products)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-[var(--space-2)]">
                      <dt className="text-[var(--color-muted)]">Phí giao dịch</dt>
                      <dd className="font-medium text-[var(--color-text)]">
                        {formatFeePct(plan.transactionFeePct)}
                      </dd>
                    </div>
                  </dl>
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}
