import { useEffect, useState, type FormEvent } from "react";
import { Button, Input, Modal } from "@shoptify/ui";
import { formatOrderCode, formatVnd } from "../../lib/format";
import type { CancelOrderPayload, Order } from "../../types";

export interface CancelOrderModalProps {
  open: boolean;
  order: Order;
  loading: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (payload: CancelOrderPayload) => void;
}

export function CancelOrderModal({
  open,
  order,
  loading,
  error,
  onClose,
  onSubmit,
}: CancelOrderModalProps) {
  const [reason, setReason] = useState("");
  const [restock, setRestock] = useState(true);

  useEffect(() => {
    if (!open) return;
    setReason("");
    setRestock(true);
  }, [open]);

  const refundLeft = Math.max(
    0,
    (order.totalPaid ?? 0) - (order.totalRefunded ?? 0)
  );

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit({
      restock,
      reason: reason.trim() || undefined,
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Hủy đơn hàng"
      closeLabel="Đóng"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Đóng
          </Button>
          <Button
            type="submit"
            form="cancel-order-form"
            variant="danger"
            loading={loading}
          >
            Xác nhận hủy đơn
          </Button>
        </>
      }
    >
      <form
        id="cancel-order-form"
        onSubmit={handleSubmit}
        className="flex flex-col gap-[var(--space-4)]"
      >
        <p className="text-[length:var(--font-base)] text-[var(--color-muted)]">
          Bạn có chắc muốn hủy đơn hàng {formatOrderCode(order)}? Hành động này
          không thể hoàn tác.
          {refundLeft > 0 &&
            ` Số tiền đã thu (${formatVnd(refundLeft)}) sẽ được tự động hoàn lại.`}
        </p>

        {error && (
          <div
            role="alert"
            className="rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_8%,var(--color-surface))] px-[var(--space-3)] py-[var(--space-2)] text-[length:var(--font-base)] text-[var(--color-danger)]"
          >
            {error}
          </div>
        )}

        <Input
          label="Lý do hủy đơn"
          placeholder="Ví dụ: Khách yêu cầu hủy, hết hàng..."
          value={reason}
          disabled={loading}
          onChange={(e) => setReason(e.target.value)}
        />

        <label className="flex min-h-11 cursor-pointer items-center gap-[var(--space-3)] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-[var(--space-3)] py-[var(--space-2)]">
          <input
            type="checkbox"
            checked={restock}
            disabled={loading}
            onChange={(e) => setRestock(e.target.checked)}
            className="h-5 w-5 shrink-0 accent-[var(--color-primary)]"
          />
          <span className="font-medium text-[length:var(--font-base)] text-[var(--color-text)]">
            Hoàn lại tồn kho sản phẩm
          </span>
        </label>
      </form>
    </Modal>
  );
}
