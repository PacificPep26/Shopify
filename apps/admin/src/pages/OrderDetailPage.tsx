import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Table,
  type TableColumn,
} from "@shoptify/ui";
import { CancelOrderModal } from "../components/order/CancelOrderModal";
import {
  FulfillOrderModal,
  getRemainingFulfillQty,
} from "../components/order/FulfillOrderModal";
import { OrderCustomerCard } from "../components/order/OrderCustomerCard";
import { OrderNotesTagsCard } from "../components/order/OrderNotesTagsCard";
import { OrderTimelineCard } from "../components/order/OrderTimelineCard";
import {
  getMaxRefundableAmount,
  RefundOrderModal,
} from "../components/order/RefundOrderModal";
import { ApiError, api } from "../lib/api";
import {
  formatDateTime,
  formatOrderCode,
  formatVnd,
  getErrorMessage,
  getFinancialStatusLabel,
  getFulfillmentStatusLabel,
  isOrderCancelled,
  isOrderClosed,
} from "../lib/format";
import type {
  CancelOrderPayload,
  CreateFulfillmentPayload,
  CreateRefundPayload,
  Order,
  OrderCustomer,
  OrderItem,
  OrderPatchPayload,
} from "../types";

function isSafeHttpUrl(url: string | undefined): boolean {
  if (!url) return false;
  return /^https?:\/\//i.test(url.trim());
}

export function OrderDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [fulfillModalOpen, setFulfillModalOpen] = useState(false);
  const [refundModalOpen, setRefundModalOpen] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [isConflict, setIsConflict] = useState(false);

  const orderQuery = useQuery({
    queryKey: ["order", id],
    queryFn: () => api.getOrder(id!),
    enabled: Boolean(id),
  });

  const syncOrderCache = (updated: Order) => {
    queryClient.setQueryData(["order", id], updated);
    queryClient.invalidateQueries({ queryKey: ["orders"] });
    queryClient.invalidateQueries({ queryKey: ["analytics"] });
  };

  const handleMutationError = (err: unknown, inModal: boolean) => {
    const msg = getErrorMessage(err);
    const conflict = err instanceof ApiError && err.status === 409;
    setIsConflict(conflict);
    if (inModal) {
      setModalError(msg);
    } else {
      setActionError(msg);
    }
    if (conflict) {
      orderQuery.refetch();
    }
  };

  const markPaidMutation = useMutation({
    mutationFn: () => api.markOrderPaid(id!),
    onMutate: () => {
      setActionError(null);
      setIsConflict(false);
    },
    onSuccess: (updated) => {
      syncOrderCache(updated);
    },
    onError: (err) => handleMutationError(err, false),
  });

  const fulfillMutation = useMutation({
    mutationFn: (payload: CreateFulfillmentPayload) =>
      api.createFulfillment(id!, payload),
    onMutate: () => {
      setModalError(null);
      setActionError(null);
      setIsConflict(false);
    },
    onSuccess: (updated) => {
      syncOrderCache(updated);
      queryClient.invalidateQueries({ queryKey: ["products"] });
      setFulfillModalOpen(false);
    },
    onError: (err) => handleMutationError(err, true),
  });

  const refundMutation = useMutation({
    mutationFn: (payload: CreateRefundPayload) => api.createRefund(id!, payload),
    onMutate: () => {
      setModalError(null);
      setActionError(null);
      setIsConflict(false);
    },
    onSuccess: (updated) => {
      syncOrderCache(updated);
      queryClient.invalidateQueries({ queryKey: ["products"] });
      setRefundModalOpen(false);
    },
    onError: (err) => handleMutationError(err, true),
  });

  const cancelMutation = useMutation({
    mutationFn: (payload: CancelOrderPayload) => api.cancelOrder(id!, payload),
    onMutate: () => {
      setModalError(null);
      setActionError(null);
      setIsConflict(false);
    },
    onSuccess: (updated) => {
      syncOrderCache(updated);
      queryClient.invalidateQueries({ queryKey: ["products"] });
      setCancelModalOpen(false);
    },
    onError: (err) => handleMutationError(err, true),
  });

  const closeMutation = useMutation({
    mutationFn: () => api.closeOrder(id!),
    onMutate: () => {
      setActionError(null);
      setIsConflict(false);
    },
    onSuccess: syncOrderCache,
    onError: (err) => handleMutationError(err, false),
  });

  const openMutation = useMutation({
    mutationFn: () => api.openOrder(id!),
    onMutate: () => {
      setActionError(null);
      setIsConflict(false);
    },
    onSuccess: syncOrderCache,
    onError: (err) => handleMutationError(err, false),
  });

  const commentMutation = useMutation({
    mutationFn: (message: string) => api.addOrderComment(id!, message),
    onSuccess: syncOrderCache,
  });

  const patchNotesMutation = useMutation({
    mutationFn: (payload: OrderPatchPayload) => api.patchOrder(id!, payload),
    onSuccess: syncOrderCache,
  });

  const patchCustomerMutation = useMutation({
    mutationFn: (customer: OrderCustomer) =>
      api.patchOrder(id!, { customer }),
    onSuccess: syncOrderCache,
  });

  const order = orderQuery.data;

  const itemById = useMemo(() => {
    const map = new Map<string, OrderItem>();
    for (const it of order?.items ?? []) {
      if (it._id) map.set(String(it._id), it);
    }
    return map;
  }, [order?.items]);

  if (orderQuery.isPending) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col gap-[var(--space-4)]"
      >
        <span className="sr-only">Đang tải chi tiết đơn hàng...</span>
        <div className="h-24 animate-pulse motion-reduce:animate-none rounded-[var(--radius-md)] bg-[var(--color-surface)]" />
        <div className="h-64 animate-pulse motion-reduce:animate-none rounded-[var(--radius-md)] bg-[var(--color-surface)]" />
      </div>
    );
  }

  if (orderQuery.isError) {
    return (
      <Card title="Không thể tải đơn hàng">
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-[var(--space-3)] rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_8%,var(--color-surface))] p-[var(--space-4)] text-[length:var(--font-base)] text-[var(--color-danger)]"
        >
          <span>{getErrorMessage(orderQuery.error)}</span>
          <div className="flex gap-[var(--space-2)]">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate("/orders")}
            >
              Quay lại
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => orderQuery.refetch()}
            >
              Thử lại
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  if (!order) {
    return (
      <Card>
        <EmptyState
          title="Không tìm thấy đơn hàng"
          body="Đơn hàng không tồn tại hoặc đã bị xóa."
          action={{
            label: "Về danh sách đơn hàng",
            onClick: () => navigate("/orders"),
          }}
        />
      </Card>
    );
  }

  const cancelled = isOrderCancelled(order);
  const closed = isOrderClosed(order);
  const financialInfo = getFinancialStatusLabel(order.financialStatus);
  const fulfillmentInfo = getFulfillmentStatusLabel(order.fulfillmentStatus);

  const isPendingPayment = (order.financialStatus ?? "pending") === "pending";
  const isBankTransferPending =
    !cancelled &&
    isPendingPayment &&
    order.payment?.method === "bank_transfer";
  const hasFulfillableItems = (order.items ?? []).some(
    (it) => getRemainingFulfillQty(it) > 0
  );
  const hasAnyFulfilled =
    (order.items ?? []).some((it) => (it.fulfilledQty ?? 0) > 0) ||
    order.fulfillmentStatus === "partially_fulfilled" ||
    order.fulfillmentStatus === "fulfilled";
  const maxRefundable = getMaxRefundableAmount(order);

  const busy =
    markPaidMutation.isPending ||
    fulfillMutation.isPending ||
    refundMutation.isPending ||
    cancelMutation.isPending ||
    closeMutation.isPending ||
    openMutation.isPending;

  const computedSubtotal =
    order.items?.reduce((sum, it) => sum + (it.price || 0) * (it.qty || 0), 0) ??
    0;
  const subtotal =
    typeof order.subtotal === "number" && Number.isFinite(order.subtotal)
      ? order.subtotal
      : computedSubtotal || order.total;
  const discountTotal =
    typeof order.discountTotal === "number" &&
    Number.isFinite(order.discountTotal)
      ? order.discountTotal
      : 0;
  const shippingTotal =
    typeof order.shippingTotal === "number" &&
    Number.isFinite(order.shippingTotal)
      ? order.shippingTotal
      : 0;
  const taxTotal =
    typeof order.taxTotal === "number" && Number.isFinite(order.taxTotal)
      ? order.taxTotal
      : 0;
  const totalPaid =
    typeof order.totalPaid === "number" && Number.isFinite(order.totalPaid)
      ? order.totalPaid
      : 0;
  const totalRefunded =
    typeof order.totalRefunded === "number" &&
    Number.isFinite(order.totalRefunded)
      ? order.totalRefunded
      : 0;

  const columns: TableColumn<OrderItem>[] = [
    {
      key: "title",
      header: "Sản phẩm",
      render: (item) => {
        const fulfilledQty = item.fulfilledQty ?? 0;
        const refundedQty = item.refundedQty ?? 0;
        return (
          <div className="min-w-0">
            <div className="font-medium text-[var(--color-text)] break-words">
              {item.title}
            </div>
            {item.variantTitle && (
              <div className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                Biến thể: {item.variantTitle}
              </div>
            )}
            {(fulfilledQty > 0 || refundedQty > 0) && (
              <div className="mt-[var(--space-1)] flex flex-wrap gap-[var(--space-2)] text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                {fulfilledQty > 0 && (
                  <span>
                    Đã giao: {fulfilledQty}/{item.qty}
                  </span>
                )}
                {refundedQty > 0 && <span>Đã hoàn: {refundedQty}</span>}
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: "price",
      header: "Đơn giá",
      align: "right",
      render: (item) => (
        <span className="whitespace-nowrap">{formatVnd(item.price)}</span>
      ),
    },
    {
      key: "qty",
      header: "Số lượng",
      align: "right",
      render: (item) => item.qty,
    },
    {
      key: "subtotal",
      header: "Thành tiền",
      align: "right",
      render: (item) => (
        <span className="whitespace-nowrap font-semibold text-[var(--color-text)]">
          {formatVnd((item.price || 0) * (item.qty || 0))}
        </span>
      ),
    },
  ];

  const fulfillments = [...(order.fulfillments ?? [])].reverse();
  const refunds = [...(order.refunds ?? [])].reverse();

  return (
    <>
      <div className="flex flex-col gap-[var(--space-4)]">
        <div className="flex flex-wrap items-center justify-between gap-[var(--space-3)]">
          <div className="flex flex-wrap items-center gap-[var(--space-2)]">
            <h2 className="font-semibold text-[length:var(--font-title)] text-[var(--color-text)]">
              Đơn hàng {formatOrderCode(order)}
            </h2>
            <Badge tone={isBankTransferPending ? "warning" : financialInfo.tone}>
              {isBankTransferPending ? "Chờ nhận tiền" : financialInfo.label}
            </Badge>
            <Badge tone={fulfillmentInfo.tone}>{fulfillmentInfo.label}</Badge>
            {cancelled && <Badge tone="danger">Đã hủy</Badge>}
            {closed && <Badge tone="neutral">Đã lưu trữ</Badge>}
          </div>

          <div className="flex flex-wrap items-center gap-[var(--space-2)]">
            {!cancelled && isPendingPayment && (
              <Button
                variant="secondary"
                disabled={busy}
                loading={markPaidMutation.isPending}
                onClick={() => markPaidMutation.mutate()}
              >
                Đánh dấu đã thanh toán
              </Button>
            )}
            {!cancelled && hasFulfillableItems && (
              <Button
                variant="primary"
                disabled={busy}
                onClick={() => {
                  setActionError(null);
                  setModalError(null);
                  setFulfillModalOpen(true);
                }}
              >
                Giao hàng
              </Button>
            )}
            {!cancelled && maxRefundable > 0 && (
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  setActionError(null);
                  setModalError(null);
                  setRefundModalOpen(true);
                }}
              >
                Hoàn tiền
              </Button>
            )}
            {!cancelled && !hasAnyFulfilled && (
              <Button
                variant="danger"
                disabled={busy}
                onClick={() => {
                  setActionError(null);
                  setModalError(null);
                  setCancelModalOpen(true);
                }}
              >
                Hủy đơn
              </Button>
            )}
            {!cancelled && (
              <Button
                variant="secondary"
                disabled={busy}
                loading={
                  closed ? openMutation.isPending : closeMutation.isPending
                }
                onClick={() =>
                  closed ? openMutation.mutate() : closeMutation.mutate()
                }
              >
                {closed ? "Mở lại" : "Lưu trữ"}
              </Button>
            )}
            <Button variant="secondary" onClick={() => navigate("/orders")}>
              Quay lại danh sách
            </Button>
          </div>
        </div>

        {isBankTransferPending && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-[var(--space-3)] rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-warning)_40%,transparent)] bg-[color-mix(in_srgb,var(--color-warning)_12%,var(--color-surface))] px-[var(--space-4)] py-[var(--space-3)] text-[length:var(--font-base)] text-[var(--color-text)]"
          >
            <div className="flex min-w-0 flex-wrap items-center gap-[var(--space-2)]">
              <Badge tone="warning">Chờ nhận tiền</Badge>
              <span>
                Khách chọn thanh toán <strong>Chuyển khoản</strong>
                {order.payment?.reference
                  ? ` — Mã tham chiếu: ${order.payment.reference}`
                  : ""}
                . Hãy kiểm tra tài khoản trước khi xác nhận đã thanh toán.
              </span>
            </div>
            <Button
              variant="primary"
              size="sm"
              disabled={busy}
              loading={markPaidMutation.isPending}
              onClick={() => markPaidMutation.mutate()}
            >
              Đánh dấu đã thanh toán
            </Button>
          </div>
        )}

        {!cancelled && hasAnyFulfilled && (
          <p className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
            Đơn hàng đã phát sinh giao hàng nên không thể hủy — hãy dùng chức
            năng Hoàn tiền nếu cần xử lý hoàn trả.
          </p>
        )}

        {actionError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-[var(--space-2)] rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_8%,var(--color-surface))] px-[var(--space-4)] py-[var(--space-3)] text-[length:var(--font-base)] text-[var(--color-danger)]"
          >
            <span className="min-w-0 break-words">{actionError}</span>
            {isConflict && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => orderQuery.refetch()}
              >
                Tải lại đơn
              </Button>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 gap-[var(--space-4)] lg:grid-cols-3">
          <div className="flex flex-col gap-[var(--space-4)] lg:col-span-2">
            <Card
              title="Sản phẩm trong đơn"
              padding="none"
              footer={
                <div className="flex flex-col gap-[var(--space-2)] text-[length:var(--font-base)]">
                  <div className="flex items-center justify-between gap-[var(--space-3)]">
                    <span className="text-[var(--color-muted)]">Tạm tính</span>
                    <span className="whitespace-nowrap font-medium text-[var(--color-text)]">
                      {formatVnd(subtotal)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
                    <div className="flex flex-wrap items-center gap-[var(--space-2)] text-[var(--color-muted)]">
                      <span>Giảm giá</span>
                      {order.discountCode && (
                        <Badge tone="info">{order.discountCode}</Badge>
                      )}
                    </div>
                    <span
                      className={
                        discountTotal > 0
                          ? "whitespace-nowrap font-medium text-[var(--color-success)]"
                          : "whitespace-nowrap font-medium text-[var(--color-text)]"
                      }
                    >
                      {discountTotal > 0
                        ? `-${formatVnd(discountTotal)}`
                        : formatVnd(0)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-[var(--space-3)]">
                    <span className="text-[var(--color-muted)]">
                      Phí vận chuyển
                    </span>
                    <span className="whitespace-nowrap font-medium text-[var(--color-text)]">
                      {formatVnd(shippingTotal)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-[var(--space-3)]">
                    <span className="text-[var(--color-muted)]">Thuế</span>
                    <span className="whitespace-nowrap font-medium text-[var(--color-text)]">
                      {formatVnd(taxTotal)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-[var(--space-3)] border-t border-[var(--color-border)] pt-[var(--space-2)]">
                    <span className="font-medium text-[var(--color-text)]">
                      Tổng
                    </span>
                    <span className="whitespace-nowrap font-semibold text-[length:var(--font-title)] text-[var(--color-text)]">
                      {formatVnd(order.total)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-[var(--space-3)] border-t border-[var(--color-border)] pt-[var(--space-2)]">
                    <span className="text-[var(--color-muted)]">Đã thu</span>
                    <span className="whitespace-nowrap font-medium text-[var(--color-success)]">
                      {formatVnd(totalPaid)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-[var(--space-3)]">
                    <span className="text-[var(--color-muted)]">Đã hoàn</span>
                    <span className="whitespace-nowrap font-medium text-[var(--color-text)]">
                      {formatVnd(totalRefunded)}
                    </span>
                  </div>
                </div>
              }
            >
              {order.items?.length ? (
                <Table
                  columns={columns}
                  data={order.items}
                  rowKey={(item, idx) =>
                    item._id ||
                    (item.variantId
                      ? `${item.productId ?? "item"}-${item.variantId}-${idx}`
                      : item.productId || `${item.title}-${idx}`)
                  }
                  className="p-[var(--space-3)] md:p-0"
                />
              ) : (
                <EmptyState
                  title="Đơn hàng chưa có sản phẩm"
                  body="Không có dòng sản phẩm nào được ghi nhận."
                />
              )}
            </Card>

            <Card title="Lịch sử giao hàng" padding="md">
              {fulfillments.length === 0 ? (
                <p className="text-[length:var(--font-base)] text-[var(--color-muted)]">
                  Chưa có lần giao hàng nào.
                </p>
              ) : (
                <div className="flex flex-col gap-[var(--space-3)]">
                  {fulfillments.map((f, index) => {
                    const shipmentNum = fulfillments.length - index;
                    const totalUnits = (f.items ?? []).reduce(
                      (sum, x) => sum + (x.qty || 0),
                      0
                    );
                    return (
                      <div
                        key={f._id || `${f.at}-${index}`}
                        className="flex flex-col gap-[var(--space-2)] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] p-[var(--space-3)]"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
                          <div className="flex flex-wrap items-center gap-[var(--space-2)]">
                            <Badge tone="success">Đợt giao #{shipmentNum}</Badge>
                            <span className="text-[length:var(--font-base)] font-medium text-[var(--color-text)]">
                              {totalUnits} sản phẩm
                            </span>
                          </div>
                          <time className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                            {formatDateTime(f.at)}
                          </time>
                        </div>

                        {(f.trackingCompany ||
                          f.trackingNumber ||
                          f.trackingUrl) && (
                          <div className="flex flex-wrap items-center gap-x-[var(--space-4)] gap-y-[var(--space-1)] text-[length:var(--font-base)]">
                            {f.trackingCompany && (
                              <span className="text-[var(--color-text)]">
                                <span className="text-[var(--color-muted)]">
                                  Hãng:{" "}
                                </span>
                                {f.trackingCompany}
                              </span>
                            )}
                            {f.trackingNumber && (
                              <span className="break-all text-[var(--color-text)]">
                                <span className="text-[var(--color-muted)]">
                                  Mã vận đơn:{" "}
                                </span>
                                {f.trackingNumber}
                              </span>
                            )}
                            {f.trackingUrl &&
                              (isSafeHttpUrl(f.trackingUrl) ? (
                                <a
                                  href={f.trackingUrl.trim()}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex min-h-11 items-center break-all font-medium text-[var(--color-accent)] underline md:min-h-0"
                                >
                                  Theo dõi vận đơn
                                </a>
                              ) : (
                                <span className="break-all text-[var(--color-muted)]">
                                  {f.trackingUrl}
                                </span>
                              ))}
                          </div>
                        )}

                        <ul className="flex flex-col gap-[var(--space-1)] border-t border-[var(--color-border)] pt-[var(--space-2)] text-[length:var(--font-base)]">
                          {(f.items ?? []).map((fi, idx) => {
                            const matched = itemById.get(String(fi.itemId));
                            return (
                              <li
                                key={fi._id || `${fi.itemId}-${idx}`}
                                className="flex items-center justify-between gap-[var(--space-2)]"
                              >
                                <span className="min-w-0 break-words text-[var(--color-text)]">
                                  {matched
                                    ? matched.variantTitle
                                      ? `${matched.title} (${matched.variantTitle})`
                                      : matched.title
                                    : fi.itemId}
                                </span>
                                <span className="shrink-0 font-medium text-[var(--color-text)]">
                                  × {fi.qty}
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            {refunds.length > 0 && (
              <Card title="Lịch sử hoàn tiền" padding="md">
                <div className="flex flex-col gap-[var(--space-3)]">
                  {refunds.map((r, index) => (
                    <div
                      key={r._id || `${r.at}-${index}`}
                      className="flex flex-col gap-[var(--space-2)] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] p-[var(--space-3)]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
                        <div className="flex flex-wrap items-center gap-[var(--space-2)]">
                          <span className="font-semibold text-[var(--color-text)]">
                            {formatVnd(r.amount)}
                          </span>
                          <Badge tone={r.restock ? "info" : "neutral"}>
                            {r.restock ? "Có hoàn kho" : "Không hoàn kho"}
                          </Badge>
                        </div>
                        <time className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                          {formatDateTime(r.at)}
                        </time>
                      </div>

                      {r.reason && (
                        <p className="break-words text-[length:var(--font-base)] text-[var(--color-muted)]">
                          Lý do: {r.reason}
                        </p>
                      )}

                      {(r.items ?? []).length > 0 && (
                        <ul className="flex flex-col gap-[var(--space-1)] border-t border-[var(--color-border)] pt-[var(--space-2)] text-[length:var(--font-base)]">
                          {r.items.map((ri, idx) => {
                            const matched = itemById.get(String(ri.itemId));
                            return (
                              <li
                                key={ri._id || `${ri.itemId}-${idx}`}
                                className="flex items-center justify-between gap-[var(--space-2)]"
                              >
                                <span className="min-w-0 break-words text-[var(--color-text)]">
                                  {matched
                                    ? matched.variantTitle
                                      ? `${matched.title} (${matched.variantTitle})`
                                      : matched.title
                                    : ri.itemId}
                                </span>
                                <span className="shrink-0 font-medium text-[var(--color-text)]">
                                  × {ri.qty}
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              </Card>
            )}

            <OrderTimelineCard
              events={order.events ?? []}
              submitting={commentMutation.isPending}
              error={
                commentMutation.error
                  ? getErrorMessage(commentMutation.error)
                  : null
              }
              onSubmitComment={async (msg) => {
                await commentMutation.mutateAsync(msg);
              }}
            />
          </div>

          <div className="flex flex-col gap-[var(--space-4)]">
            <OrderCustomerCard
              order={order}
              discountTotal={discountTotal}
              disabled={cancelled}
              saving={patchCustomerMutation.isPending}
              error={
                patchCustomerMutation.error
                  ? getErrorMessage(patchCustomerMutation.error)
                  : null
              }
              onSaveCustomer={async (customer) => {
                await patchCustomerMutation.mutateAsync(customer);
              }}
            />

            <OrderNotesTagsCard
              order={order}
              disabled={cancelled}
              saving={patchNotesMutation.isPending}
              error={
                patchNotesMutation.error
                  ? getErrorMessage(patchNotesMutation.error)
                  : null
              }
              onSave={async (payload) => {
                await patchNotesMutation.mutateAsync(payload);
              }}
            />
          </div>
        </div>
      </div>

      <FulfillOrderModal
        open={fulfillModalOpen}
        order={order}
        loading={fulfillMutation.isPending}
        error={modalError}
        onReloadOrder={() => {
          setModalError(null);
          orderQuery.refetch();
        }}
        onClose={() => setFulfillModalOpen(false)}
        onSubmit={(payload) => fulfillMutation.mutate(payload)}
      />

      <RefundOrderModal
        open={refundModalOpen}
        order={order}
        loading={refundMutation.isPending}
        error={modalError}
        onReloadOrder={() => {
          setModalError(null);
          orderQuery.refetch();
        }}
        onClose={() => setRefundModalOpen(false)}
        onSubmit={(payload) => refundMutation.mutate(payload)}
      />

      <CancelOrderModal
        open={cancelModalOpen}
        order={order}
        loading={cancelMutation.isPending}
        error={modalError}
        onClose={() => setCancelModalOpen(false)}
        onSubmit={(payload) => cancelMutation.mutate(payload)}
      />
    </>
  );
}
