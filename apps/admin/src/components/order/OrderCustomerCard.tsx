import { useEffect, useState, type FormEvent } from "react";
import { Badge, Button, Card, Input } from "@shoptify/ui";
import { formatDateTime, formatVnd } from "../../lib/format";
import type { Order, OrderCustomer } from "../../types";

export interface OrderCustomerCardProps {
  order: Order;
  discountTotal: number;
  disabled: boolean;
  saving: boolean;
  error: string | null;
  onSaveCustomer: (customer: OrderCustomer) => Promise<void>;
}

export function OrderCustomerCard({
  order,
  discountTotal,
  disabled,
  saving,
  error,
  onSaveCustomer,
}: OrderCustomerCardProps) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(order.customer?.name ?? "");
  const [email, setEmail] = useState(order.customer?.email ?? "");
  const [address, setAddress] = useState(order.customer?.address ?? "");

  useEffect(() => {
    setName(order.customer?.name ?? "");
    setEmail(order.customer?.email ?? "");
    setAddress(order.customer?.address ?? "");
    setEditing(false);
  }, [
    order._id,
    order.customer?.name,
    order.customer?.email,
    order.customer?.address,
  ]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    try {
      await onSaveCustomer({
        name: name.trim().slice(0, 300),
        email: email.trim().slice(0, 300),
        address: address.trim().slice(0, 300),
      });
      setEditing(false);
    } catch {
      // Error surfaced via props
    }
  };

  const cancelled = Boolean(order.cancelledAt) || order.status === "cancelled";
  const isBankTransfer = order.payment?.method === "bank_transfer";
  const isBankTransferPending =
    !cancelled &&
    isBankTransfer &&
    (order.financialStatus ?? "pending") === "pending";

  return (
    <Card
      title="Thông tin khách hàng"
      padding="md"
      actions={
        !disabled && !editing ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setEditing(true)}
          >
            Sửa
          </Button>
        ) : undefined
      }
    >
      {editing ? (
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-[var(--space-3)]"
        >
          {error && (
            <div
              role="alert"
              className="rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_8%,var(--color-surface))] px-[var(--space-3)] py-[var(--space-2)] text-[length:var(--font-base)] text-[var(--color-danger)]"
            >
              {error}
            </div>
          )}

          <Input
            label="Tên khách hàng"
            value={name}
            maxLength={300}
            disabled={saving}
            onChange={(e) => setName(e.target.value)}
          />
          <Input
            label="Email"
            type="email"
            value={email}
            maxLength={300}
            disabled={saving}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            label="Địa chỉ nhận hàng"
            value={address}
            maxLength={300}
            disabled={saving}
            onChange={(e) => setAddress(e.target.value)}
          />

          <div className="flex flex-wrap justify-end gap-[var(--space-2)]">
            <Button
              variant="secondary"
              size="sm"
              disabled={saving}
              onClick={() => {
                setName(order.customer?.name ?? "");
                setEmail(order.customer?.email ?? "");
                setAddress(order.customer?.address ?? "");
                setEditing(false);
              }}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={saving}
            >
              Lưu
            </Button>
          </div>
        </form>
      ) : (
        <dl className="flex flex-col gap-[var(--space-3)] text-[length:var(--font-base)]">
          <div>
            <dt className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
              Tên khách hàng
            </dt>
            <dd className="mt-[var(--space-1)] break-words font-medium text-[var(--color-text)]">
              {order.customer?.name || "Chưa cung cấp"}
            </dd>
          </div>
          <div>
            <dt className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
              Số điện thoại
            </dt>
            <dd className="mt-[var(--space-1)] break-all text-[var(--color-text)]">
              {order.customer?.phone || "Chưa cung cấp"}
            </dd>
          </div>
          <div>
            <dt className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
              Email
            </dt>
            <dd className="mt-[var(--space-1)] break-all text-[var(--color-text)]">
              {order.customer?.email || "Chưa cung cấp"}
            </dd>
          </div>
          <div>
            <dt className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
              Địa chỉ nhận hàng
            </dt>
            <dd className="mt-[var(--space-1)] break-words text-[var(--color-text)]">
              {order.customer?.address || "Chưa cung cấp"}
            </dd>
          </div>
          <div>
            <dt className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
              Tỉnh/Thành phố
            </dt>
            <dd className="mt-[var(--space-1)] break-words text-[var(--color-text)]">
              {order.customer?.province || "Chưa cung cấp"}
            </dd>
          </div>
          <div>
            <dt className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
              Cách thanh toán
            </dt>
            <dd className="mt-[var(--space-1)] flex flex-wrap items-center gap-[var(--space-2)] text-[var(--color-text)]">
              <span className="font-medium">
                {isBankTransfer
                  ? "Chuyển khoản"
                  : order.payment?.method === "cod"
                    ? "Thanh toán khi nhận hàng (COD)"
                    : "Chưa ghi nhận"}
              </span>
              {isBankTransfer && order.payment?.reference && (
                <Badge tone="info">{order.payment.reference}</Badge>
              )}
              {isBankTransferPending && (
                <Badge tone="warning">Chờ nhận tiền</Badge>
              )}
            </dd>
          </div>

          {order.discountCode && (
            <div>
              <dt className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                Mã giảm giá đã áp dụng
              </dt>
              <dd className="mt-[var(--space-1)] flex flex-wrap items-center gap-[var(--space-2)]">
                <Badge tone="info">{order.discountCode}</Badge>
                <span className="text-[var(--color-muted)]">
                  (-{formatVnd(discountTotal)})
                </span>
              </dd>
            </div>
          )}

          {order.closedAt && (
            <div>
              <dt className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                Thời gian lưu trữ
              </dt>
              <dd className="mt-[var(--space-1)] text-[var(--color-text)]">
                {formatDateTime(order.closedAt) || "Đã lưu trữ"}
              </dd>
            </div>
          )}

          {order.cancelledAt && (
            <div>
              <dt className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                Thời gian hủy đơn
              </dt>
              <dd className="mt-[var(--space-1)] text-[var(--color-danger)]">
                {formatDateTime(order.cancelledAt) || "Đã hủy"}
              </dd>
              {order.cancelReason && (
                <p className="mt-[var(--space-1)] break-words text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                  Lý do: {order.cancelReason}
                </p>
              )}
            </div>
          )}

          <div>
            <dt className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
              Mã tham chiếu đầy đủ
            </dt>
            <dd className="mt-[var(--space-1)] break-all text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
              {order._id}
            </dd>
          </div>
        </dl>
      )}
    </Card>
  );
}
