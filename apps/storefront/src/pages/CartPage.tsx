import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Badge, Button, Card, EmptyState } from "@shoptify/ui";
import { OrderSummaryTotals } from "../components/OrderSummaryTotals";
import { SafeImage } from "../components/SafeImage";
import { fetchAbandonedCheckout } from "../lib/api";
import { getCartLineKey, useCart } from "../lib/cart";
import { formatVnd } from "../lib/format";
import { useProductsQuery, useQuoteQuery } from "../lib/queries";
import { usePageSeo } from "../lib/seo";
import {
  getStoredProvince,
  setCheckoutToken,
  setStoredCustomerDraft,
  setStoredProvince,
} from "../lib/storage";
import type { CartItem, CheckoutRestoreResult } from "../types";
import { useStore } from "./StoreLayout";

export function CartPage() {
  const store = useStore();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const checkoutParam = searchParams.get("checkout")?.trim() || "";

  const { items, totalCount, discount, updateQty, removeItem, replaceItems } =
    useCart();

  const [storedProvince, setStoredProvinceState] = useState(() =>
    getStoredProvince(store.slug)
  );
  const [restoredData, setRestoredData] =
    useState<CheckoutRestoreResult | null>(null);
  const [restoringCheckout, setRestoringCheckout] = useState(
    Boolean(checkoutParam)
  );
  const appliedTokenRef = useRef<string | null>(null);

  const productsQuery = useProductsQuery(store.slug, Boolean(checkoutParam));

  useEffect(() => {
    setStoredProvinceState(getStoredProvince(store.slug));
  }, [store.slug]);

  useEffect(() => {
    if (!checkoutParam) {
      setRestoringCheckout(false);
      return;
    }
    let cancelled = false;
    setRestoringCheckout(true);

    fetchAbandonedCheckout(store.slug, checkoutParam)
      .then((data) => {
        if (cancelled) return;
        setCheckoutToken(store.slug, checkoutParam);
        if (data.customer) {
          setStoredCustomerDraft(store.slug, data.customer);
          if (data.customer.province) {
            setStoredProvince(store.slug, data.customer.province);
            setStoredProvinceState(getStoredProvince(store.slug));
          }
        }
        setRestoredData(data);
      })
      .catch(() => {
        // Ignore 404 or invalid checkout tokens per spec
        if (!cancelled) {
          setRestoringCheckout(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [store.slug, checkoutParam]);

  useEffect(() => {
    if (!checkoutParam || !restoredData) return;
    if (appliedTokenRef.current === checkoutParam) return;
    if (productsQuery.isLoading) return;

    appliedTokenRef.current = checkoutParam;
    const products = productsQuery.data ?? [];
    if (products.length > 0 && restoredData.items.length > 0) {
      const rebuilt: CartItem[] = [];
      for (const line of restoredData.items) {
        const product = products.find((p) => p._id === line.productId);
        if (!product) continue;
        const variant = line.variantId
          ? product.variants?.find((v) => v._id === line.variantId)
          : undefined;
        if (product.variants && product.variants.length > 0 && !variant) {
          continue;
        }
        rebuilt.push({
          productId: product._id,
          variantId: variant?._id,
          variantTitle: variant?.title,
          title: product.title,
          price: variant ? variant.price : product.price,
          image: product.images?.[0],
          qty: line.qty,
        });
      }
      if (rebuilt.length > 0) {
        replaceItems(rebuilt);
      }
    }
    setRestoringCheckout(false);
  }, [
    checkoutParam,
    restoredData,
    productsQuery.data,
    productsQuery.isLoading,
    replaceItems,
  ]);

  const quoteItems = useMemo(
    () =>
      items.map((item) => ({
        productId: item.productId,
        ...(item.variantId ? { variantId: item.variantId } : {}),
        qty: item.qty,
      })),
    [items]
  );

  const quoteQuery = useQuoteQuery(
    store.slug,
    {
      items: quoteItems,
      province: storedProvince,
      ...(discount?.code ? { discountCode: discount.code } : {}),
    },
    Boolean(storedProvince) && items.length > 0
  );

  usePageSeo({
    title: `Giỏ hàng | ${store.name}`,
    description: `Xem giỏ hàng của bạn tại ${store.name}.`,
    image: store.theme?.hero?.image,
  });

  const quoteErrorMessage =
    storedProvince && quoteQuery.isError && quoteQuery.error instanceof Error
      ? quoteQuery.error.message
      : null;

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

      {restoringCheckout && items.length === 0 ? (
        <Card>
          <p
            role="status"
            className="py-[var(--space-6)] text-center text-[length:var(--font-base)] text-[var(--color-muted)]"
          >
            Đang khôi phục giỏ hàng của bạn...
          </p>
        </Card>
      ) : items.length === 0 ? (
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

                <OrderSummaryTotals
                  slug={store.slug}
                  quote={storedProvince ? (quoteQuery.data ?? null) : null}
                  quoteLoading={Boolean(storedProvince) && quoteQuery.isFetching}
                  quoteError={quoteErrorMessage}
                  shippingLabel={
                    storedProvince
                      ? `Phí vận chuyển (ước tính · ${storedProvince})`
                      : "Phí vận chuyển"
                  }
                  shippingPlaceholder={
                    storedProvince
                      ? undefined
                      : "Phí vận chuyển tính ở bước thanh toán"
                  }
                  taxesIncluded={store.settings?.taxesIncluded}
                  showTaxRow={Boolean(storedProvince && quoteQuery.data)}
                />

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
