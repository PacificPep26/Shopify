import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router";
import { Badge, Button, Card, EmptyState, Input, type BadgeTone } from "@shoptify/ui";
import { BankTransferCard } from "../components/BankTransferCard";
import { ApiError } from "../lib/api";
import { formatDateTime, formatVnd } from "../lib/format";
import { useOrderLookupMutation } from "../lib/queries";
import { usePageSeo } from "../lib/seo";
import type { OrderLookupResult } from "../types";
import { useStore } from "./StoreLayout";

interface FormErrors {
  number?: string;
  email?: string;
}

function getOrderStatusInfo(order: OrderLookupResult): {
  label: string;
  tone: BadgeTone;
} {
  if (order.cancelledAt || order.status === "cancelled") {
    return { label: "Đã hủy", tone: "danger" };
  }
  if (
    order.fulfillmentStatus === "fulfilled" ||
    order.status === "fulfilled"
  ) {
    return { label: "Đã giao", tone: "success" };
  }
  if (
    order.fulfillmentStatus === "partially_fulfilled" ||
    order.status === "partially_fulfilled"
  ) {
    return { label: "Đang giao", tone: "info" };
  }
  if (order.financialStatus === "paid") {
    return { label: "Đã thanh toán", tone: "success" };
  }
  return { label: "Chờ xử lý", tone: "warning" };
}

function getRefundLabel(financialStatus: string): string | null {
  if (financialStatus === "refunded") return "Đã hoàn tiền";
  if (financialStatus === "partially_refunded") return "Hoàn tiền một phần";
  return null;
}

function parseOrderNumber(raw: string): number | null {
  const cleaned = raw.trim().replace(/^#/, "");
  if (!/^\d+$/.test(cleaned)) return null;
  const num = Number(cleaned);
  return Number.isInteger(num) && num > 0 ? num : null;
}

function isSafeHttpUrl(url?: string): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function TrackOrderPage() {
  const store = useStore();
  const [searchParams] = useSearchParams();
  const initialNumber = searchParams.get("number") ?? "";
  const initialEmail = searchParams.get("email") ?? "";

  const [numberInput, setNumberInput] = useState(initialNumber);
  const [emailInput, setEmailInput] = useState(initialEmail);
  const [errors, setErrors] = useState<FormErrors>({});
  const [result, setResult] = useState<OrderLookupResult | null>(null);
  const autoLookedUpRef = useRef(false);

  const lookupMutation = useOrderLookupMutation(store.slug);

  usePageSeo({
    title: `Tra cứu đơn hàng | ${store.name}`,
    description: `Kiểm tra trạng thái và thông tin vận chuyển đơn hàng tại ${store.name}.`,
    image: store.theme?.hero?.image,
  });

  useEffect(() => {
    if (autoLookedUpRef.current) return;
    const parsedNum = parseOrderNumber(initialNumber);
    const cleanEmail = initialEmail.trim();
    if (parsedNum && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      autoLookedUpRef.current = true;
      lookupMutation.mutate(
        { number: parsedNum, email: cleanEmail },
        {
          onSuccess: (data) => setResult(data),
        }
      );
    }
  }, [initialNumber, initialEmail, lookupMutation]);

  const validate = (): {
    formErrors: FormErrors;
    parsedNumber?: number;
    cleanEmail?: string;
  } => {
    const formErrors: FormErrors = {};
    const parsedNumber = parseOrderNumber(numberInput);
    const cleanEmail = emailInput.trim();

    if (!numberInput.trim()) {
      formErrors.number = "Vui lòng nhập số đơn hàng.";
    } else if (!parsedNumber) {
      formErrors.number = "Số đơn hàng không hợp lệ (ví dụ: 1001).";
    }

    if (!cleanEmail) {
      formErrors.email = "Vui lòng nhập email đặt hàng.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      formErrors.email = "Email không hợp lệ.";
    }

    return {
      formErrors,
      parsedNumber: parsedNumber ?? undefined,
      cleanEmail,
    };
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const { formErrors, parsedNumber, cleanEmail } = validate();
    setErrors(formErrors);
    if (Object.keys(formErrors).length > 0 || !parsedNumber || !cleanEmail) {
      return;
    }

    lookupMutation.mutate(
      { number: parsedNumber, email: cleanEmail },
      {
        onSuccess: (data) => {
          setResult(data);
        },
        onError: () => {
          setResult(null);
        },
      }
    );
  };

  const isNotFound =
    lookupMutation.error instanceof ApiError &&
    lookupMutation.error.status === 404;

  const isStorePaused =
    lookupMutation.error instanceof ApiError &&
    lookupMutation.error.status === 402;

  const errorMessage = isNotFound
    ? "Không tìm thấy đơn hàng, kiểm tra lại số đơn và email"
    : isStorePaused
      ? "Cửa hàng tạm ngưng dịch vụ tra cứu trực tuyến. Vui lòng thử lại sau."
      : lookupMutation.error instanceof Error
        ? lookupMutation.error.message
        : "Không thể tra cứu đơn hàng. Vui lòng thử lại.";

  const statusInfo = result ? getOrderStatusInfo(result) : null;
  const refundLabel = result ? getRefundLabel(result.financialStatus) : null;
  const createdLabel = result ? formatDateTime(result.createdAt) : null;
  const isTaxIncluded = Boolean(
    result &&
      (result.taxesIncluded ??
        (result.taxTotal > 0 &&
          result.total ===
            result.subtotal - result.discountTotal + result.shippingTotal))
  );

  return (
    <div className="mx-auto w-full max-w-3xl px-[var(--space-4)] py-[var(--space-6)] sm:px-[var(--space-6)]">
      <nav
        aria-label="Đường dẫn trang"
        className="mb-[var(--space-4)] flex flex-wrap items-center gap-[var(--space-2)] text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]"
      >
        <Link
          to={`/${store.slug}`}
          className="hover:text-[var(--color-text)] hover:underline"
        >
          Trang chủ
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-[var(--color-text)]">Tra cứu đơn hàng</span>
      </nav>

      <header className="mb-[var(--space-6)]">
        <h1 className="font-semibold text-[length:var(--font-title)] text-[var(--color-text)] sm:text-[length:calc(var(--font-title)*1.3)]">
          Tra cứu đơn hàng
        </h1>
        <p className="mt-[var(--space-1)] text-[length:var(--font-base)] text-[var(--color-muted)]">
          Nhập số đơn hàng và email đã dùng khi đặt để kiểm tra trạng thái và vận đơn.
        </p>
      </header>

      <div className="flex flex-col gap-[var(--space-6)]">
        <Card title="Thông tin tra cứu">
          <form
            onSubmit={handleSubmit}
            noValidate
            className="flex flex-col gap-[var(--space-4)]"
          >
            <div className="grid grid-cols-1 gap-[var(--space-4)] sm:grid-cols-2">
              <Input
                label="Số đơn hàng"
                name="orderNumber"
                inputMode="numeric"
                placeholder="Ví dụ: 1001"
                value={numberInput}
                error={errors.number}
                onChange={(e) => {
                  setNumberInput(e.target.value);
                  if (errors.number) {
                    setErrors((prev) => ({ ...prev, number: undefined }));
                  }
                }}
                required
              />
              <Input
                label="Email đặt hàng"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="ban@domain.vn"
                value={emailInput}
                error={errors.email}
                onChange={(e) => {
                  setEmailInput(e.target.value);
                  if (errors.email) {
                    setErrors((prev) => ({ ...prev, email: undefined }));
                  }
                }}
                required
              />
            </div>

            {lookupMutation.isError && (
              <div
                role="alert"
                className="rounded-[var(--radius-sm)] border border-[var(--color-danger)] bg-[color-mix(in_srgb,var(--color-danger)_10%,var(--color-surface))] p-[var(--space-3)] text-[length:var(--font-base)] text-[var(--color-danger)]"
              >
                {errorMessage}
              </div>
            )}

            <div className="flex justify-end">
              <Button
                type="submit"
                loading={lookupMutation.isPending}
                className="w-full sm:w-auto"
              >
                Tra cứu đơn hàng
              </Button>
            </div>
          </form>
        </Card>

        {result && statusInfo && (
          <div className="flex flex-col gap-[var(--space-4)]">
            <Card>
              <div className="flex flex-col gap-[var(--space-4)]">
                <div className="flex flex-wrap items-start justify-between gap-[var(--space-3)] border-b border-[var(--color-border)] pb-[var(--space-3)]">
                  <div className="min-w-0">
                    <h2 className="font-semibold text-[length:var(--font-title)] text-[var(--color-text)]">
                      Đơn hàng #{result.number}
                    </h2>
                    {createdLabel && (
                      <p className="mt-[var(--space-1)] text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                        Ngày đặt: {createdLabel}
                      </p>
                    )}
                    {result.payment?.method && (
                      <p className="mt-[var(--space-1)] text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                        Thanh toán:{" "}
                        <span className="font-medium text-[var(--color-text)]">
                          {result.payment.method === "bank_transfer"
                            ? "Chuyển khoản ngân hàng"
                            : "Thanh toán khi nhận hàng"}
                        </span>
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-[var(--space-2)]">
                    <Badge tone={statusInfo.tone}>{statusInfo.label}</Badge>
                    {refundLabel && (
                      <Badge tone="neutral">{refundLabel}</Badge>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-[var(--space-2)]">
                  <h3 className="font-semibold text-[length:var(--font-base)] text-[var(--color-text)]">
                    Danh sách sản phẩm
                  </h3>
                  <div className="flex flex-col divide-y divide-[var(--color-border)] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)]">
                    {result.items.map((item, idx) => (
                      <div
                        key={`${item.title}-${item.variantTitle ?? "default"}-${idx}`}
                        className="flex items-start justify-between gap-[var(--space-3)] p-[var(--space-3)] text-[length:var(--font-base)]"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-[var(--color-text)] break-words">
                            {item.title}
                          </p>
                          <p className="mt-[var(--space-1)] text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                            {item.variantTitle ? `${item.variantTitle} · ` : ""}
                            Số lượng: {item.qty} × {formatVnd(item.price)}
                          </p>
                        </div>
                        <span className="shrink-0 font-semibold text-[var(--color-text)]">
                          {formatVnd(item.price * item.qty)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-[var(--space-2)] border-t border-[var(--color-border)] pt-[var(--space-3)] text-[length:var(--font-base)]">
                  <div className="flex items-center justify-between gap-[var(--space-2)]">
                    <span className="text-[var(--color-muted)]">Tạm tính</span>
                    <span className="shrink-0 font-medium text-[var(--color-text)]">
                      {formatVnd(result.subtotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-[var(--space-2)]">
                    <span className="text-[var(--color-muted)]">Giảm giá</span>
                    <span
                      className={
                        result.discountTotal > 0
                          ? "shrink-0 font-medium text-[var(--color-success)]"
                          : "shrink-0 font-medium text-[var(--color-muted)]"
                      }
                    >
                      {result.discountTotal > 0
                        ? `-${formatVnd(result.discountTotal)}`
                        : formatVnd(0)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-[var(--space-2)]">
                    <span className="text-[var(--color-muted)]">
                      Phí vận chuyển
                    </span>
                    <span
                      className={
                        result.shippingTotal === 0
                          ? "shrink-0 font-medium text-[var(--color-success)]"
                          : "shrink-0 font-medium text-[var(--color-text)]"
                      }
                    >
                      {result.shippingTotal === 0
                        ? "Miễn phí"
                        : formatVnd(result.shippingTotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-[var(--space-2)]">
                    <span className="text-[var(--color-muted)]">
                      {isTaxIncluded ? "Thuế (đã gồm)" : "Thuế"}
                    </span>
                    <span className="shrink-0 font-medium text-[var(--color-text)]">
                      {formatVnd(result.taxTotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-[var(--space-2)] border-t border-[var(--color-border)] pt-[var(--space-3)]">
                    <span className="font-semibold text-[var(--color-text)]">
                      Tổng cộng
                    </span>
                    <span className="shrink-0 font-semibold text-[length:var(--font-title)] text-[var(--color-text)]">
                      {formatVnd(result.total)}
                    </span>
                  </div>
                </div>

                {result.paymentInstructions &&
                  !result.cancelledAt &&
                  result.financialStatus === "pending" && (
                    <BankTransferCard
                      instructions={result.paymentInstructions}
                    />
                  )}
              </div>
            </Card>

            <Card title="Thông tin giao hàng & vận đơn">
              {result.shipments.length === 0 ? (
                <EmptyState
                  title="Chưa có kiện giao hàng"
                  body="Đơn hàng của bạn chưa được bàn giao cho đơn vị vận chuyển."
                />
              ) : (
                <div className="flex flex-col gap-[var(--space-3)]">
                  {result.shipments.map((shipment, idx) => {
                    const shippedAt = formatDateTime(shipment.at);
                    const hasSafeUrl = isSafeHttpUrl(shipment.trackingUrl);
                    return (
                      <div
                        key={`${shipment.trackingNumber ?? "shipment"}-${idx}`}
                        className="flex flex-col gap-[var(--space-2)] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] p-[var(--space-3)] sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 flex-1 space-y-[var(--space-1)]">
                          <div className="flex flex-wrap items-center gap-[var(--space-2)]">
                            <span className="font-semibold text-[length:var(--font-base)] text-[var(--color-text)]">
                              Kiện hàng #{idx + 1}
                            </span>
                            {shippedAt && (
                              <span className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                                {shippedAt}
                              </span>
                            )}
                          </div>
                          <p className="text-[length:var(--font-base)] text-[var(--color-text)] break-words">
                            <span className="text-[var(--color-muted)]">
                              Hãng vận chuyển:{" "}
                            </span>
                            <span className="font-medium">
                              {shipment.trackingCompany?.trim() ||
                                "Đang cập nhật"}
                            </span>
                          </p>
                          <p className="text-[length:var(--font-base)] text-[var(--color-text)] break-all">
                            <span className="text-[var(--color-muted)]">
                              Mã vận đơn:{" "}
                            </span>
                            <span className="font-medium">
                              {shipment.trackingNumber?.trim() ||
                                "Chưa có mã vận đơn"}
                            </span>
                          </p>
                        </div>
                        {hasSafeUrl && (
                          <a
                            href={shipment.trackingUrl!.trim()}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-[var(--space-4)] py-[var(--space-2)] font-medium text-[length:var(--font-base)] text-[var(--color-text)] shadow-[var(--shadow-card)] transition-colors motion-reduce:transition-none hover:bg-[var(--color-bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] md:min-h-0"
                          >
                            Theo dõi vận đơn ↗
                          </a>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
