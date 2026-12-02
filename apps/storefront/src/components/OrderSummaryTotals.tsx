import { useEffect, useState, type KeyboardEvent } from "react";
import { Badge, Button, Input } from "@shoptify/ui";
import { useCart } from "../lib/cart";
import { formatVnd } from "../lib/format";
import { useValidateDiscountMutation } from "../lib/queries";

interface OrderSummaryTotalsProps {
  slug: string;
}

/**
 * Shared discount code box and Tạm tính / Giảm giá / Tổng cộng summary rows
 * used on both CartPage and CheckoutPage.
 */
export function OrderSummaryTotals({ slug }: OrderSummaryTotalsProps) {
  const {
    subtotal,
    discount,
    discountTotal,
    total,
    discountSyncError,
    applyDiscount,
    clearDiscount,
  } = useCart();

  const [codeInput, setCodeInput] = useState(discount?.code ?? "");
  const [localError, setLocalError] = useState<string | null>(null);
  const validateMutation = useValidateDiscountMutation(slug);

  useEffect(() => {
    if (discount?.code) {
      setCodeInput(discount.code);
      setLocalError(null);
    }
  }, [discount?.code]);

  const errorMessage = localError ?? discountSyncError ?? undefined;

  const handleApply = () => {
    const normalized = codeInput.trim().toUpperCase();
    if (!normalized) {
      setLocalError("Vui lòng nhập mã giảm giá.");
      return;
    }

    setLocalError(null);
    validateMutation.mutate(
      { code: normalized, subtotal },
      {
        onSuccess: (data) => {
          applyDiscount({ code: normalized, amount: data.amount });
        },
        onError: (err) => {
          setLocalError(
            err instanceof Error ? err.message : "Mã không hợp lệ"
          );
        },
      }
    );
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      handleApply();
    }
  };

  const handleClear = () => {
    clearDiscount();
    setCodeInput("");
    setLocalError(null);
  };

  return (
    <div className="flex flex-col gap-[var(--space-3)]">
      <div className="flex flex-col gap-[var(--space-2)]">
        <div className="flex items-start gap-[var(--space-2)]">
          <div className="min-w-0 flex-1">
            <Input
              label="Mã giảm giá"
              name="discountCode"
              placeholder="Nhập mã giảm giá"
              value={codeInput}
              error={errorMessage}
              onChange={(e) => {
                setCodeInput(e.target.value.toUpperCase());
                if (localError) setLocalError(null);
              }}
              onKeyDown={handleKeyDown}
            />
          </div>
          <div className="pt-[calc(var(--font-base)*1.5+var(--space-1))]">
            <Button
              type="button"
              variant="secondary"
              loading={validateMutation.isPending}
              onClick={handleApply}
              className="shrink-0"
            >
              Áp dụng
            </Button>
          </div>
        </div>

        {discount && (
          <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] px-[var(--space-3)] py-[var(--space-2)]">
            <Badge tone="success">Đã áp dụng: {discount.code}</Badge>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleClear}
            >
              Xóa mã
            </Button>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-[var(--space-2)] border-t border-[var(--color-border)] pt-[var(--space-3)] text-[length:var(--font-base)]">
        <div className="flex items-center justify-between gap-[var(--space-2)]">
          <span className="text-[var(--color-muted)]">Tạm tính</span>
          <span className="font-medium text-[var(--color-text)]">
            {formatVnd(subtotal)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-[var(--space-2)]">
          <span className="text-[var(--color-muted)]">Giảm giá</span>
          <span
            className={
              discountTotal > 0
                ? "font-medium text-[var(--color-success)]"
                : "font-medium text-[var(--color-muted)]"
            }
          >
            {discountTotal > 0 ? `-${formatVnd(discountTotal)}` : formatVnd(0)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-[var(--space-2)] border-t border-[var(--color-border)] pt-[var(--space-3)]">
          <span className="font-semibold text-[var(--color-text)]">
            Tổng cộng
          </span>
          <span className="font-semibold text-[length:var(--font-title)] text-[var(--color-text)]">
            {formatVnd(total)}
          </span>
        </div>
      </div>
    </div>
  );
}
