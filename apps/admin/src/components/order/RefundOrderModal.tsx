import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Button, Input, Modal } from "@shoptify/ui";
import { formatVnd } from "../../lib/format";
import type { CreateRefundPayload, Order } from "../../types";

export interface RefundOrderModalProps {
  open: boolean;
  order: Order;
  loading: boolean;
  error: string | null;
  onReloadOrder?: () => void;
  onClose: () => void;
  onSubmit: (payload: CreateRefundPayload) => void;
}

export function getRefundableItemQty(item: Order["items"][number]): number {
  return Math.max(0, (item.qty || 0) - (item.refundedQty ?? 0));
}

export function getMaxRefundableAmount(order: Order): number {
  return Math.max(0, (order.totalPaid ?? 0) - (order.totalRefunded ?? 0));
}

export function RefundOrderModal({
  open,
  order,
  loading,
  error,
  onReloadOrder,
  onClose,
  onSubmit,
}: RefundOrderModalProps) {
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [amountText, setAmountText] = useState("");
  const [amountEdited, setAmountEdited] = useState(false);
  const [restock, setRestock] = useState(false);
  const [reason, setReason] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);

  const maxRefundable = getMaxRefundableAmount(order);

  const refundableItems = useMemo(
    () =>
      (order.items ?? []).filter(
        (it) => Boolean(it._id) && getRefundableItemQty(it) > 0
      ),
    [order.items]
  );

  useEffect(() => {
    if (!open) return;
    setQuantities({});
    setAmountText("");
    setAmountEdited(false);
    setRestock(false);
    setReason("");
    setValidationError(null);
  }, [open]);

  const selectedItemsTotal = useMemo(() => {
    return refundableItems.reduce((sum, it) => {
      const q = quantities[it._id!] ?? 0;
      return sum + (it.price || 0) * q;
    }, 0);
  }, [refundableItems, quantities]);

  const hasSelectedItems = useMemo(
    () => refundableItems.some((it) => (quantities[it._id!] ?? 0) > 0),
    [refundableItems, quantities]
  );

  const updateItemQty = (itemId: string, max: number, next: number) => {
    const clamped = Number.isFinite(next)
      ? Math.max(0, Math.min(max, Math.floor(next)))
      : 0;
    const nextMap = { ...quantities, [itemId]: clamped };
    setQuantities(nextMap);
    setValidationError(null);

    if (!amountEdited) {
      const nextByItems = refundableItems.reduce((sum, it) => {
        const q = nextMap[it._id!] ?? 0;
        return sum + (it.price || 0) * q;
      }, 0);
      setAmountText(
        nextByItems > 0
          ? String(Math.min(nextByItems, maxRefundable))
          : ""
      );
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const selectedItems = refundableItems
      .map((it) => ({
        itemId: it._id!,
        qty: quantities[it._id!] ?? 0,
      }))
      .filter((x) => x.qty > 0);

    const parsedAmount =
      amountText.trim() === "" ? selectedItemsTotal : Number(amountText);

    if (
      !Number.isFinite(parsedAmount) ||
      parsedAmount <= 0 ||
      parsedAmount > maxRefundable
    ) {
      setValidationError(
        `Số tiền hoàn phải lớn hơn 0 và không vượt quá ${formatVnd(maxRefundable)}.`
      );
      return;
    }

    onSubmit({
      items: selectedItems,
      amount: parsedAmount,
      restock: selectedItems.length > 0 ? restock : false,
      reason: reason.trim() || undefined,
    });
  };

  const displayError = validationError || error;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Hoàn tiền đơn hàng"
      closeLabel="Đóng"
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Đóng
          </Button>
          <Button
            type="submit"
            form="refund-order-form"
            variant="primary"
            loading={loading}
            disabled={maxRefundable <= 0}
          >
            Xác nhận hoàn tiền
          </Button>
        </>
      }
    >
      <form
        id="refund-order-form"
        onSubmit={handleSubmit}
        className="flex flex-col gap-[var(--space-4)]"
      >
        <div className="flex flex-col gap-[var(--space-1)] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] p-[var(--space-3)] text-[length:var(--font-base)]">
          <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
            <span className="text-[var(--color-muted)]">Đã thu:</span>
            <span className="font-medium text-[var(--color-text)]">
              {formatVnd(order.totalPaid ?? 0)}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
            <span className="text-[var(--color-muted)]">Đã hoàn trước đó:</span>
            <span className="font-medium text-[var(--color-text)]">
              {formatVnd(order.totalRefunded ?? 0)}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)] border-t border-[var(--color-border)] pt-[var(--space-1)]">
            <span className="font-medium text-[var(--color-text)]">
              Số tiền tối đa có thể hoàn:
            </span>
            <span className="font-semibold text-[var(--color-accent)]">
              {formatVnd(maxRefundable)}
            </span>
          </div>
        </div>

        {displayError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-[var(--space-2)] rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_8%,var(--color-surface))] px-[var(--space-3)] py-[var(--space-2)] text-[length:var(--font-base)] text-[var(--color-danger)]"
          >
            <span className="min-w-0 break-words">{displayError}</span>
            {onReloadOrder && error && (
              <Button
                variant="secondary"
                size="sm"
                onClick={onReloadOrder}
                disabled={loading}
              >
                Tải lại đơn
              </Button>
            )}
          </div>
        )}

        {refundableItems.length > 0 && (
          <div className="flex flex-col gap-[var(--space-2)]">
            <p className="font-medium text-[length:var(--font-base)] text-[var(--color-text)]">
              Chọn sản phẩm hoàn (tùy chọn)
            </p>
            <div className="flex flex-col gap-[var(--space-2)]">
              {refundableItems.map((it) => {
                const itemId = it._id!;
                const max = getRefundableItemQty(it);
                const qty = quantities[itemId] ?? 0;
                return (
                  <div
                    key={itemId}
                    className="flex flex-col gap-[var(--space-2)] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] p-[var(--space-3)] sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-[var(--color-text)] break-words">
                        {it.title}
                      </div>
                      {it.variantTitle && (
                        <div className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                          Biến thể: {it.variantTitle}
                        </div>
                      )}
                      <div className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                        {formatVnd(it.price)} × tối đa {max}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-[var(--space-2)]">
                      <Button
                        variant="secondary"
                        size="sm"
                        aria-label={`Giảm số lượng hoàn ${it.title}`}
                        disabled={loading || qty <= 0}
                        onClick={() => updateItemQty(itemId, max, qty - 1)}
                      >
                        -
                      </Button>
                      <div className="w-20">
                        <Input
                          type="number"
                          min={0}
                          max={max}
                          aria-label={`Số lượng hoàn ${it.title}`}
                          value={String(qty)}
                          disabled={loading}
                          onChange={(e) =>
                            updateItemQty(itemId, max, Number(e.target.value))
                          }
                        />
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        aria-label={`Tăng số lượng hoàn ${it.title}`}
                        disabled={loading || qty >= max}
                        onClick={() => updateItemQty(itemId, max, qty + 1)}
                      >
                        +
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex flex-col gap-[var(--space-2)]">
          <Input
            label={`Số tiền hoàn (tối đa ${formatVnd(maxRefundable)})`}
            type="number"
            min={1}
            max={maxRefundable}
            suffix="₫"
            placeholder="Nhập số tiền muốn hoàn"
            value={amountText}
            disabled={loading}
            onChange={(e) => {
              setAmountEdited(true);
              setAmountText(e.target.value);
              setValidationError(null);
            }}
            hint={
              selectedItemsTotal > 0
                ? `Tổng theo dòng đã chọn: ${formatVnd(selectedItemsTotal)}`
                : "Có thể nhập số tiền trực tiếp nếu hoàn phí vận chuyển hoặc hoàn thiện chí."
            }
          />
          {amountEdited && selectedItemsTotal > 0 && (
            <div>
              <Button
                variant="secondary"
                size="sm"
                disabled={loading}
                onClick={() => {
                  setAmountEdited(false);
                  setAmountText(
                    String(Math.min(selectedItemsTotal, maxRefundable))
                  );
                  setValidationError(null);
                }}
              >
                Dùng tổng theo dòng ({formatVnd(Math.min(selectedItemsTotal, maxRefundable))})
              </Button>
            </div>
          )}
        </div>

        <label className="flex min-h-11 cursor-pointer items-center gap-[var(--space-3)] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-[var(--space-3)] py-[var(--space-2)]">
          <input
            type="checkbox"
            checked={restock}
            disabled={loading || !hasSelectedItems}
            onChange={(e) => setRestock(e.target.checked)}
            className="h-5 w-5 shrink-0 accent-[var(--color-primary)]"
          />
          <div className="flex flex-col">
            <span className="font-medium text-[length:var(--font-base)] text-[var(--color-text)]">
              Hoàn kho cho các sản phẩm đã chọn
            </span>
            {!hasSelectedItems && (
              <span className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                Chọn ít nhất 1 sản phẩm ở trên để bật tùy chọn hoàn kho.
              </span>
            )}
          </div>
        </label>

        <Input
          label="Lý do hoàn tiền"
          placeholder="Ví dụ: Khách đổi ý, sản phẩm lỗi..."
          value={reason}
          disabled={loading}
          onChange={(e) => setReason(e.target.value)}
        />
      </form>
    </Modal>
  );
}
