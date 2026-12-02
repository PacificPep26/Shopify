import { Link, useNavigate } from "react-router";
import { Badge, Button, Card, EmptyState } from "@shoptify/ui";
import { OrderSummaryTotals } from "../components/OrderSummaryTotals";
import { SafeImage } from "../components/SafeImage";
import { getCartLineKey, useCart } from "../lib/cart";
import { formatVnd } from "../lib/format";
import { usePageSeo } from "../lib/seo";
import { useStore } from "./StoreLayout";

export function CartPage() {
  const store = useStore();
  const navigate = useNavigate();
  const { items, totalCount, updateQty, removeItem } = useCart();

  usePageSeo({
    title: `Giỏ hàng | ${store.name}`,
    description: `Xem giỏ hàng của bạn tại ${store.name}.`,
    image: store.theme?.hero?.image,
  });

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
        <span className="text-[var(--color-text)]">Giỏ hàng</span>
      </nav>

      <h1 className="mb-[var(--space-6)] font-semibold text-[length:var(--font-title)] text-[var(--color-text)] sm:text-[length:calc(var(--font-title)*1.3)]">
        Giỏ hàng ({totalCount})
      </h1>

      {items.length === 0 ? (
        <Card>
          <EmptyState
            title="Giỏ hàng đang trống"
            body="Hãy chọn mẫu kính phù hợp với phong cách của bạn."
            action={{
              label: "Tiếp tục mua sắm",
              onClick: () => navigate(`/${store.slug}`),
            }}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-[var(--space-6)] lg:grid-cols-[1fr_380px]">
          <div className="flex flex-col gap-[var(--space-3)]">
            {items.map((item) => {
              const lineKey = getCartLineKey(item.productId, item.variantId);
              const itemLabel = item.variantTitle
                ? `${item.title} (${item.variantTitle})`
                : item.title;

              return (
                <Card key={lineKey} padding="sm">
                  <div className="flex gap-[var(--space-3)] sm:gap-[var(--space-4)]">
                    <Link
                      to={`/${store.slug}/products/${item.productId}`}
                      className="h-24 w-24 shrink-0 overflow-hidden rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)]"
                    >
                      <SafeImage src={item.image} alt={itemLabel} />
                    </Link>

                    <div className="flex min-w-0 flex-1 flex-col justify-between gap-[var(--space-2)]">
                      <div className="flex items-start justify-between gap-[var(--space-2)]">
                        <div className="min-w-0">
                          <Link
                            to={`/${store.slug}/products/${item.productId}`}
                            className="line-clamp-2 font-medium text-[length:var(--font-base)] text-[var(--color-text)] hover:underline"
                          >
                            {item.title}
                          </Link>
                          {item.variantTitle && (
                            <div className="mt-[var(--space-1)]">
                              <Badge tone="neutral">{item.variantTitle}</Badge>
                            </div>
                          )}
                          <p className="mt-[var(--space-1)] text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                            Đơn giá: {formatVnd(item.price)}
                          </p>
                        </div>
                        <p className="shrink-0 font-semibold text-[length:var(--font-base)] text-[var(--color-text)]">
                          {formatVnd(item.price * item.qty)}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
                        <div className="inline-flex items-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)]">
                          <button
                            type="button"
                            aria-label={`Giảm số lượng ${itemLabel}`}
                            onClick={() =>
                              updateQty(
                                item.productId,
                                item.qty - 1,
                                item.variantId
                              )
                            }
                            className="inline-flex min-h-11 min-w-11 items-center justify-center text-[var(--color-text)] hover:bg-[var(--color-bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] cursor-pointer md:min-h-9 md:min-w-9"
                          >
                            −
                          </button>
                          <span className="min-w-[var(--space-6)] px-[var(--space-2)] text-center font-medium text-[length:var(--font-base)]">
                            {item.qty}
                          </span>
                          <button
                            type="button"
                            aria-label={`Tăng số lượng ${itemLabel}`}
                            onClick={() =>
                              updateQty(
                                item.productId,
                                item.qty + 1,
                                item.variantId
                              )
                            }
                            className="inline-flex min-h-11 min-w-11 items-center justify-center text-[var(--color-text)] hover:bg-[var(--color-bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] cursor-pointer md:min-h-9 md:min-w-9"
                          >
                            +
                          </button>
                        </div>

                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            removeItem(item.productId, item.variantId)
                          }
                        >
                          Xóa
                        </Button>
                      </div>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          <div className="lg:sticky lg:top-24 lg:self-start">
            <Card title="Tóm tắt đơn hàng">
              <div className="flex flex-col gap-[var(--space-4)]">
                <div className="flex items-center justify-between text-[length:var(--font-base)]">
                  <span className="text-[var(--color-muted)]">
                    Số lượng sản phẩm
                  </span>
                  <span className="font-medium text-[var(--color-text)]">
                    {totalCount}
                  </span>
                </div>

                <OrderSummaryTotals slug={store.slug} />

                <Button
                  fullWidth
                  onClick={() => navigate(`/${store.slug}/checkout`)}
                >
                  Thanh toán
                </Button>
                <Link
                  to={`/${store.slug}`}
                  className="inline-flex min-h-11 items-center justify-center text-[length:var(--font-base)] text-[var(--color-muted)] hover:text-[var(--color-text)] hover:underline md:min-h-0"
                >
                  Tiếp tục mua sắm
                </Link>
              </div>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
