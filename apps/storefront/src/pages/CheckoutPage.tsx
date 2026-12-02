import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { Badge, Button, Card, EmptyState, Input } from "@shoptify/ui";
import { OrderSummaryTotals } from "../components/OrderSummaryTotals";
import { ApiError } from "../lib/api";
import { getCartLineKey, useCart } from "../lib/cart";
import { formatVnd } from "../lib/format";
import { useCreateOrderMutation } from "../lib/queries";
import { usePageSeo } from "../lib/seo";
import type { Order } from "../types";
import { useStore } from "./StoreLayout";

interface FormErrors {
  name?: string;
  email?: string;
  address?: string;
}

export function CheckoutPage() {
  const store = useStore();
  const navigate = useNavigate();
  const { items, discount, total, clearCart } = useCart();
  const orderMutation = useCreateOrderMutation(store.slug);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);
  const [submittedAddress, setSubmittedAddress] = useState("");

  usePageSeo({
    title: completedOrder
      ? `Đặt hàng thành công | ${store.name}`
      : `Thanh toán | ${store.name}`,
    description: completedOrder
      ? `Cảm ơn bạn đã đặt hàng tại ${store.name}.`
      : `Hoàn tất thông tin giao hàng tại ${store.name}.`,
    image: store.theme?.hero?.image,
  });

  if (completedOrder) {
    const orderNumberLabel =
      completedOrder.number != null
        ? `#${completedOrder.number}`
        : `#${completedOrder._id}`;
    const orderSubtotal =
      completedOrder.subtotal ??
      completedOrder.items.reduce(
        (sum, line) => sum + line.price * line.qty,
        0
      );
    const orderDiscountTotal = completedOrder.discountTotal ?? 0;
    const orderShippingTotal = completedOrder.shippingTotal ?? 0;
    const orderTaxTotal = completedOrder.taxTotal ?? 0;
    const isTaxIncluded =
      completedOrder.taxesIncluded ??
      (orderTaxTotal > 0 &&
        completedOrder.total ===
          orderSubtotal - orderDiscountTotal + orderShippingTotal);
    const orderAddress = completedOrder.customer?.address || submittedAddress;

    return (
      <div className="mx-auto w-full max-w-2xl px-[var(--space-4)] py-[var(--space-8)] sm:px-[var(--space-6)]">
        <Card>
          <div className="flex flex-col gap-[var(--space-4)]">
            <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
              <Badge tone="success">Đặt hàng thành công</Badge>
              <span className="font-medium text-[length:var(--font-base)] text-[var(--color-text)]">
                Số đơn: {orderNumberLabel}
              </span>
            </div>

            <div>
              <h1 className="font-semibold text-[length:var(--font-title)] text-[var(--color-text)] sm:text-[length:calc(var(--font-title)*1.3)]">
                Cảm ơn bạn đã đặt hàng!
              </h1>
              <p className="mt-[var(--space-2)] text-[length:var(--font-base)] text-[var(--color-muted)]">
                Đơn hàng của bạn tại{" "}
                <strong className="text-[var(--color-text)]">
                  {store.name}
                </strong>{" "}
                đã được ghi nhận.
              </p>
            </div>

            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] p-[var(--space-4)]">
              <p className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                Số đơn hàng
              </p>
              <p className="mt-[var(--space-1)] break-all font-semibold text-[length:var(--font-title)] text-[var(--color-text)]">
                {orderNumberLabel}
              </p>
              <div className="mt-[var(--space-3)] grid grid-cols-1 gap-[var(--space-2)] border-t border-[var(--color-border)] pt-[var(--space-3)] text-[length:var(--font-base)] sm:grid-cols-2">
                <div className="min-w-0 break-words">
                  <span className="text-[var(--color-muted)]">Khách hàng: </span>
                  <span className="font-medium text-[var(--color-text)]">
                    {completedOrder.customer?.name || name}
                  </span>
                </div>
                <div className="min-w-0 break-words">
                  <span className="text-[var(--color-muted)]">Email: </span>
                  <span className="font-medium text-[var(--color-text)]">
                    {completedOrder.customer?.email || email}
                  </span>
                </div>
                {orderAddress && (
                  <div className="min-w-0 break-words sm:col-span-2">
                    <span className="text-[var(--color-muted)]">Địa chỉ: </span>
                    <span className="font-medium text-[var(--color-text)]">
                      {orderAddress}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-[var(--space-2)] border-t border-[var(--color-border)] pt-[var(--space-4)]">
              <h2 className="font-semibold text-[length:var(--font-base)] text-[var(--color-text)]">
                Chi tiết sản phẩm
              </h2>
              {completedOrder.items.map((line, index) => (
                <div
                  key={`${line.productId}-${line.variantId ?? "default"}-${index}`}
                  className="flex items-center justify-between gap-[var(--space-2)] text-[length:var(--font-base)]"
                >
                  <span className="min-w-0 truncate text-[var(--color-text)]">
                    {line.title}
                    {line.variantTitle ? ` (${line.variantTitle})` : ""} ×{" "}
                    {line.qty}
                  </span>
                  <span className="shrink-0 font-medium text-[var(--color-text)]">
                    {formatVnd(line.price * line.qty)}
                  </span>
                </div>
              ))}

              <div className="mt-[var(--space-2)] flex flex-col gap-[var(--space-2)] border-t border-[var(--color-border)] pt-[var(--space-3)] text-[length:var(--font-base)]">
                <div className="flex items-center justify-between gap-[var(--space-2)]">
                  <span className="text-[var(--color-muted)]">Tạm tính</span>
                  <span className="shrink-0 font-medium text-[var(--color-text)]">
                    {formatVnd(orderSubtotal)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-[var(--space-2)]">
                  <span className="flex min-w-0 flex-wrap items-center gap-[var(--space-2)] text-[var(--color-muted)]">
                    <span>Giảm giá</span>
                    {completedOrder.discountCode && (
                      <Badge tone="success">
                        {completedOrder.discountCode}
                      </Badge>
                    )}
                  </span>
                  <span
                    className={
                      orderDiscountTotal > 0
                        ? "shrink-0 font-medium text-[var(--color-success)]"
                        : "shrink-0 font-medium text-[var(--color-muted)]"
                    }
                  >
                    {orderDiscountTotal > 0
                      ? `-${formatVnd(orderDiscountTotal)}`
                      : formatVnd(0)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-[var(--space-2)]">
                  <span className="text-[var(--color-muted)]">
                    Phí vận chuyển
                  </span>
                  <span
                    className={
                      orderShippingTotal === 0
                        ? "shrink-0 font-medium text-[var(--color-success)]"
                        : "shrink-0 font-medium text-[var(--color-text)]"
                    }
                  >
                    {orderShippingTotal === 0
                      ? "Miễn phí"
                      : formatVnd(orderShippingTotal)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-[var(--space-2)]">
                  <span className="text-[var(--color-muted)]">
                    {isTaxIncluded ? "Thuế (đã gồm)" : "Thuế"}
                  </span>
                  <span className="shrink-0 font-medium text-[var(--color-text)]">
                    {formatVnd(orderTaxTotal)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-[var(--space-2)] border-t border-[var(--color-border)] pt-[var(--space-3)]">
                  <span className="font-semibold text-[var(--color-text)]">
                    Tổng cộng
                  </span>
                  <span className="shrink-0 font-semibold text-[length:var(--font-title)] text-[var(--color-text)]">
                    {formatVnd(completedOrder.total)}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-[var(--space-2)] pt-[var(--space-2)] sm:flex-row">
              <Button
                variant="secondary"
                fullWidth
                onClick={() =>
                  navigate(
                    `/${store.slug}/track?number=${encodeURIComponent(
                      String(completedOrder.number ?? "")
                    )}&email=${encodeURIComponent(
                      completedOrder.customer?.email || email.trim()
                    )}`
                  )
                }
              >
                Tra cứu đơn hàng
              </Button>
              <Button fullWidth onClick={() => navigate(`/${store.slug}`)}>
                Tiếp tục mua sắm
              </Button>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto w-full max-w-2xl px-[var(--space-4)] py-[var(--space-8)] sm:px-[var(--space-6)]">
        <Card>
          <EmptyState
            title="Chưa có sản phẩm để thanh toán"
            body="Giỏ hàng của bạn đang trống. Hãy chọn sản phẩm trước khi thanh toán."
            action={{
              label: "Quay lại cửa hàng",
              onClick: () => navigate(`/${store.slug}`),
            }}
          />
        </Card>
      </div>
    );
  }

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    if (!name.trim()) {
      next.name = "Vui lòng nhập họ và tên.";
    }
    if (!email.trim()) {
      next.email = "Vui lòng nhập email.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = "Email không hợp lệ.";
    }
    if (!address.trim()) {
      next.address = "Vui lòng nhập địa chỉ giao hàng.";
    }
    return next;
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationErrors = validate();
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    const cleanAddress = address.trim();
    orderMutation.mutate(
      {
        items: items.map((item) => ({
          productId: item.productId,
          ...(item.variantId ? { variantId: item.variantId } : {}),
          qty: item.qty,
        })),
        customer: {
          name: name.trim(),
          email: email.trim(),
          address: cleanAddress,
        },
        ...(discount?.code ? { discountCode: discount.code } : {}),
      },
      {
        onSuccess: (order) => {
          setSubmittedAddress(cleanAddress);
          setCompletedOrder(order);
          clearCart();
        },
      }
    );
  };

  const isOutOfStockConflict =
    orderMutation.error instanceof ApiError &&
    orderMutation.error.status === 409;

  const isStorePaused =
    orderMutation.error instanceof ApiError &&
    orderMutation.error.status === 402;

  return (
    <div className="mx-auto w-full max-w-6xl px-[var(--space-4)] py-[var(--space-6)] sm:px-[var(--space-6)]">
      <nav
        aria-label="Đường dẫn trang"
        className="mb-[var(--space-4)] flex items-center gap-[var(--space-2)] text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]"
      >
        <Link
          to={`/${store.slug}`}
          className="hover:text-[var(--color-text)] hover:underline"
        >
          Trang chủ
        </Link>
        <span aria-hidden="true">/</span>
        <Link
          to={`/${store.slug}/cart`}
          className="hover:text-[var(--color-text)] hover:underline"
        >
          Giỏ hàng
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-[var(--color-text)]">Thanh toán</span>
      </nav>

      <h1 className="mb-[var(--space-6)] font-semibold text-[length:var(--font-title)] text-[var(--color-text)] sm:text-[length:calc(var(--font-title)*1.3)]">
        Thanh toán
      </h1>

      <div className="grid grid-cols-1 gap-[var(--space-6)] lg:grid-cols-[1fr_380px]">
        <Card title="Thông tin giao hàng">
          <form
            onSubmit={handleSubmit}
            noValidate
            className="flex flex-col gap-[var(--space-4)]"
          >
            <Input
              label="Họ và tên"
              name="name"
              autoComplete="name"
              placeholder="Nguyễn Văn A"
              value={name}
              error={errors.name}
              onChange={(e) => {
                setName(e.target.value);
                if (errors.name)
                  setErrors((prev) => ({ ...prev, name: undefined }));
              }}
              required
            />

            <Input
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="ban@domain.vn"
              value={email}
              error={errors.email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (errors.email)
                  setErrors((prev) => ({ ...prev, email: undefined }));
              }}
              required
            />

            <Input
              label="Địa chỉ nhận hàng"
              name="address"
              autoComplete="street-address"
              placeholder="Số nhà, tên đường, quận/huyện, tỉnh/thành phố"
              value={address}
              error={errors.address}
              onChange={(e) => {
                setAddress(e.target.value);
                if (errors.address)
                  setErrors((prev) => ({ ...prev, address: undefined }));
              }}
              required
            />

            {orderMutation.isError && (
              <div
                role="alert"
                className="rounded-[var(--radius-sm)] border border-[var(--color-danger)] bg-[color-mix(in_srgb,var(--color-danger)_10%,var(--color-surface))] p-[var(--space-3)] text-[length:var(--font-base)] text-[var(--color-danger)]"
              >
                {isStorePaused ? (
                  <>
                    <p className="font-semibold">Cửa hàng tạm ngưng nhận đơn</p>
                    <p className="mt-[var(--space-1)] text-[length:calc(var(--font-base)*0.857)]">
                      Hiện tại cửa hàng đang tạm ngưng tiếp nhận đơn hàng mới. Giỏ hàng của bạn vẫn được giữ nguyên để bạn thử lại sau.
                    </p>
                  </>
                ) : isOutOfStockConflict ? (
                  <>
                    <p className="font-semibold">Sản phẩm đã hết hàng</p>
                    {orderMutation.error instanceof Error &&
                      orderMutation.error.message !==
                        "Sản phẩm đã hết hàng" && (
                        <p className="mt-[var(--space-1)] text-[length:calc(var(--font-base)*0.857)]">
                          {orderMutation.error.message}
                        </p>
                      )}
                  </>
                ) : orderMutation.error instanceof Error ? (
                  orderMutation.error.message
                ) : (
                  "Không thể tạo đơn hàng. Vui lòng thử lại."
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-[var(--space-3)] pt-[var(--space-2)]">
              <Link
                to={`/${store.slug}/cart`}
                className="inline-flex min-h-11 items-center text-[length:var(--font-base)] text-[var(--color-muted)] hover:text-[var(--color-text)] hover:underline md:min-h-0"
              >
                ← Quay lại giỏ hàng
              </Link>
              <Button
                type="submit"
                loading={orderMutation.isPending}
                className="w-full sm:w-auto"
              >
                Đặt hàng ({formatVnd(total)})
              </Button>
            </div>
          </form>
        </Card>

        <div className="lg:sticky lg:top-24 lg:self-start">
          <Card title="Đơn hàng của bạn">
            <div className="flex flex-col gap-[var(--space-3)]">
              {items.map((item) => (
                <div
                  key={getCartLineKey(item.productId, item.variantId)}
                  className="flex items-start justify-between gap-[var(--space-2)] text-[length:var(--font-base)]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[var(--color-text)]">
                      {item.title} × {item.qty}
                    </p>
                    {item.variantTitle && (
                      <p className="truncate text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                        {item.variantTitle}
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 font-medium text-[var(--color-text)]">
                    {formatVnd(item.price * item.qty)}
                  </span>
                </div>
              ))}

              <OrderSummaryTotals slug={store.slug} />
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
