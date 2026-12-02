import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Button, Input, Modal } from "@shoptify/ui";
import type { CreateFulfillmentPayload, Order } from "../../types";

export interface FulfillOrderModalProps {
  open: boolean;
  order: Order;
  loading: boolean;
  error: string | null;
  onReloadOrder?: () => void;
  onClose: () => void;
  onSubmit: (payload: CreateFulfillmentPayload) => void;
}

export function getRemainingFulfillQty(
  item: Order["items"][number]
): number {
  return Math.max(
    0,
    (item.qty || 0) - (item.fulfilledQty ?? 0) - (item.refundedQty ?? 0)
  );
}

export function FulfillOrderModal({
  open,
  order,
  loading,
  error,
  onReloadOrder,
  onClose,
  onSubmit,
}: FulfillOrderModalProps) {
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [trackingNumber, setTrackingNumber] = useState("");
  const [trackingCompany, setTrackingCompany] = useState("");
  const [trackingUrl, setTrackingUrl] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);

  const fulfillableItems = useMemo(
    () =>
      (order.items ?? []).filter(
        (it) => Boolean(it._id) && getRemainingFulfillQty(it) > 0
      ),
    [order.items]
  );

  useEffect(() => {
    if (!open) return;
    const initial: Record<string, number> = {};
    for (const it of order.items ?? []) {
      if (it._id) {
        const left = getRemainingFulfillQty(it);
        if (left > 0) initial[it._id] = left;
      }
    }
    setQuantities(initial);
    setTrackingNumber("");
    setTrackingCompany("");
    setTrackingUrl("");
    setValidationError(null);
    // Only reset form when modal opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const setItemQty = (itemId: string, max: number, next: number) => {
    const clamped = Number.isFinite(next)
      ? Math.max(0, Math.min(max, Math.floor(next)))
      : 0;
    setQuantities((prev) => ({ ...prev, [itemId]: clamped }));
    setValidationError(null);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const items = fulfillableItems
      .map((it) => ({
        itemId: it._id!,
        qty: quantities[it._id!] ?? 0,
      }))
      .filter((x) => x.qty > 0);

    if (items.length === 0) {
      setValidationError("Vui lòng chọn ít nhất 1 sản phẩm để giao.");
      return;
    }

    onSubmit({
      items,
      trackingNumber: trackingNumber.trim() || undefined,
      trackingCompany: trackingCompany.trim() || undefined,
      trackingUrl: trackingUrl.trim() || undefined,
    });
  };

  const displayError = validationError || error;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Giao hàng"
      closeLabel="Đóng"
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Đóng
          </Button>
          <Button
            type="submit"
            form="fulfill-order-form"
            variant="primary"
            loading={loading}
            disabled={fulfillableItems.length === 0}
          >
            Xác nhận giao hàng
          </Button>
        </>
      }
    >
      <form
        id="fulfill-order-form"
        onSubmit={handleSubmit}
        className="flex flex-col gap-[var(--space-4)]"
      >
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

        <div className="flex flex-col gap-[var(--space-2)]">
          <p className="font-medium text-[length:var(--font-base)] text-[var(--color-text)]">
            Chọn số lượng giao cho từng dòng
          </p>

          {fulfillableItems.length === 0 ? (
            <p className="text-[length:var(--font-base)] text-[var(--color-muted)]">
              Không còn sản phẩm nào cần giao.
            </p>
          ) : (
            <div className="flex flex-col gap-[var(--space-2)]">
              {fulfillableItems.map((it) => {
                const itemId = it._id!;
                const max = getRemainingFulfillQty(it);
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
                        Còn lại: {max} / {it.qty}
                        {(it.fulfilledQty ?? 0) > 0 &&
                          ` (đã giao ${it.fulfilledQty})`}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-[var(--space-2)]">
                      <Button
                        variant="secondary"
                        size="sm"
                        aria-label={`Giảm số lượng ${it.title}`}
                        disabled={loading || qty <= 0}
                        onClick={() => setItemQty(itemId, max, qty - 1)}
                      >
                        -
                      </Button>
                      <div className="w-20">
                        <Input
                          type="number"
                          min={0}
                          max={max}
                          aria-label={`Số lượng giao ${it.title}`}
                          value={String(qty)}
                          disabled={loading}
                          onChange={(e) =>
                            setItemQty(itemId, max, Number(e.target.value))
                          }
                        />
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        aria-label={`Tăng số lượng ${it.title}`}
                        disabled={loading || qty >= max}
                        onClick={() => setItemQty(itemId, max, qty + 1)}
                      >
                        +
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-[var(--space-3)] sm:grid-cols-2">
          <Input
            label="Mã vận đơn"
            placeholder="Ví dụ: GHN123456"
            value={trackingNumber}
            disabled={loading}
            onChange={(e) => setTrackingNumber(e.target.value)}
          />
          <Input
            label="Đơn vị vận chuyển"
            placeholder="Ví dụ: GHN, GHTK, ViettelPost"
            value={trackingCompany}
            disabled={loading}
            onChange={(e) => setTrackingCompany(e.target.value)}
          />
        </div>

        <Input
          label="Liên kết theo dõi vận đơn"
          type="url"
          placeholder="https://..."
          value={trackingUrl}
          disabled={loading}
          onChange={(e) => setTrackingUrl(e.target.value)}
        />
      </form>
    </Modal>
  );
}
