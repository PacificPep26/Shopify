import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Badge, Button, cn } from "@shoptify/ui";
import { SafeImage } from "../components/SafeImage";
import { ErrorState, LoadingPage, NotFoundState } from "../components/StateViews";
import { useCart } from "../lib/cart";
import { formatVnd } from "../lib/format";
import { useCollectionsQuery, useProductsQuery } from "../lib/queries";
import { usePageSeo } from "../lib/seo";
import type { ProductVariant } from "../types";
import { useStore } from "./StoreLayout";

function isVariantOutOfStock(variant?: ProductVariant | null): boolean {
  return (
    variant != null &&
    variant.inventoryQty !== null &&
    variant.inventoryQty !== undefined &&
    variant.inventoryQty <= 0
  );
}

export function ProductDetailPage() {
  const store = useStore();
  const navigate = useNavigate();
  const { id = "" } = useParams<{ id: string }>();
  const { addItem } = useCart();

  const productsQuery = useProductsQuery(store.slug);
  const collectionsQuery = useCollectionsQuery(store.slug);

  const product = useMemo(
    () => (productsQuery.data ?? []).find((p) => p._id === id),
    [productsQuery.data, id]
  );

  const productCollections = useMemo(() => {
    if (!product) return [];
    const colIds = new Set(product.collectionIds ?? []);
    return (collectionsQuery.data ?? []).filter((c) => colIds.has(c._id));
  }, [collectionsQuery.data, product]);

  const variants = product?.variants ?? [];
  const hasVariants = variants.length > 0;

  const [selectedImage, setSelectedImage] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<string>("");
  const [qty, setQty] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  useEffect(() => {
    setSelectedImage(0);
    setSelectedVariantId("");
    setQty(1);
    setAddedFeedback(false);
  }, [id]);

  // Select the first available variant (or the first variant if all are out of stock).
  useEffect(() => {
    if (!hasVariants) {
      setSelectedVariantId("");
      return;
    }
    const stillValid = variants.some((v) => v._id === selectedVariantId);
    if (stillValid) return;

    const firstInStock = variants.find((v) => !isVariantOutOfStock(v));
    setSelectedVariantId((firstInStock ?? variants[0])._id);
  }, [hasVariants, variants, selectedVariantId]);

  const images = product?.images?.length ? product.images : [];
  const activeImage = images[selectedImage] ?? images[0];

  usePageSeo({
    title: product
      ? `${product.title} | ${store.name}`
      : productsQuery.isLoading
        ? `Đang tải sản phẩm | ${store.name}`
        : `Không tìm thấy sản phẩm | ${store.name}`,
    description:
      product?.seo?.description?.trim() ||
      product?.description?.trim() ||
      (product ? `${product.title} tại ${store.name}` : store.theme?.hero?.subtitle),
    image: activeImage ?? store.theme?.hero?.image,
  });

  if (productsQuery.isLoading) {
    return <LoadingPage label="Đang tải sản phẩm..." />;
  }

  if (productsQuery.isError) {
    return (
      <div className="mx-auto w-full max-w-6xl px-[var(--space-4)] py-[var(--space-8)] sm:px-[var(--space-6)]">
        <ErrorState
          title="Không thể tải thông tin sản phẩm"
          onRetry={() => void productsQuery.refetch()}
        />
      </div>
    );
  }

  if (!product) {
    return (
      <NotFoundState
        title="404 — Không tìm thấy sản phẩm"
        body="Sản phẩm này không tồn tại hoặc đã ngừng kinh doanh."
        actionLabel="Quay lại cửa hàng"
        actionTo={`/${store.slug}`}
      />
    );
  }

  const selectedVariant = hasVariants
    ? variants.find((v) => v._id === selectedVariantId) ?? variants[0]
    : undefined;

  const unitPrice = selectedVariant ? selectedVariant.price : product.price;
  const inventoryQty = selectedVariant?.inventoryQty ?? null;
  const outOfStock = isVariantOutOfStock(selectedVariant);
  const maxQty =
    inventoryQty !== null && inventoryQty !== undefined && inventoryQty > 0
      ? inventoryQty
      : 99;

  const handleSelectVariant = (variant: ProductVariant) => {
    setSelectedVariantId(variant._id);
    setAddedFeedback(false);
    if (
      variant.inventoryQty !== null &&
      variant.inventoryQty !== undefined &&
      variant.inventoryQty > 0
    ) {
      setQty((prev) => Math.min(prev, variant.inventoryQty as number));
    }
  };

  const handleAddToCart = () => {
    if (outOfStock) return;
    addItem(product, qty, selectedVariant);
    setAddedFeedback(true);
  };

  const handleBuyNow = () => {
    if (outOfStock) return;
    addItem(product, qty, selectedVariant);
    navigate(`/${store.slug}/cart`);
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-[var(--space-4)] py-[var(--space-6)] pb-28 sm:px-[var(--space-6)] md:pb-[var(--space-8)]">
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
        {productCollections[0] && (
          <>
            <span aria-hidden="true">/</span>
            <Link
              to={`/${store.slug}/collections/${productCollections[0]._id}`}
              className="hover:text-[var(--color-text)] hover:underline"
            >
              {productCollections[0].title}
            </Link>
          </>
        )}
        <span aria-hidden="true">/</span>
        <span className="truncate text-[var(--color-text)]">{product.title}</span>
      </nav>

      <div className="grid grid-cols-1 gap-[var(--space-6)] md:grid-cols-2 lg:gap-[var(--space-8)]">
        <div className="flex flex-col gap-[var(--space-3)]">
          <div className="aspect-square w-full overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg)]">
            <SafeImage src={activeImage} alt={product.title} loading="eager" />
          </div>

          {images.length > 1 && (
            <div className="flex gap-[var(--space-2)] overflow-x-auto pb-[var(--space-1)]">
              {images.map((src, index) => (
                <button
                  key={`${src}-${index}`}
                  type="button"
                  onClick={() => setSelectedImage(index)}
                  aria-label={`Xem ảnh ${index + 1}`}
                  className={cn(
                    "h-16 w-16 shrink-0 overflow-hidden rounded-[var(--radius-sm)] border bg-[var(--color-bg)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]",
                    index === selectedImage
                      ? "border-[var(--color-primary)] ring-1 ring-[var(--color-primary)]"
                      : "border-[var(--color-border)] opacity-75 hover:opacity-100"
                  )}
                >
                  <SafeImage src={src} alt={`${product.title} ${index + 1}`} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-[var(--space-4)]">
          {productCollections.length > 0 && (
            <div className="flex flex-wrap gap-[var(--space-2)]">
              {productCollections.map((col) => (
                <Link key={col._id} to={`/${store.slug}/collections/${col._id}`}>
                  <Badge tone="neutral">{col.title}</Badge>
                </Link>
              ))}
            </div>
          )}

          <div>
            <h1 className="font-semibold leading-tight text-[length:var(--font-title)] text-[var(--color-text)] sm:text-[length:calc(var(--font-title)*1.4)]">
              {product.title}
            </h1>
            <div className="mt-[var(--space-2)] flex flex-wrap items-center gap-[var(--space-3)]">
              <p className="font-semibold text-[length:calc(var(--font-title)*1.1)] text-[var(--color-text)]">
                {formatVnd(unitPrice)}
              </p>
              {outOfStock ? (
                <Badge tone="danger">Hết hàng</Badge>
              ) : inventoryQty !== null ? (
                <Badge tone="success">Còn {inventoryQty} sản phẩm</Badge>
              ) : (
                <Badge tone="success">Còn hàng</Badge>
              )}
            </div>
            {selectedVariant?.sku && (
              <p className="mt-[var(--space-1)] text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                Mã SKU: {selectedVariant.sku}
              </p>
            )}
          </div>

          {hasVariants && (
            <div className="flex flex-col gap-[var(--space-2)] border-t border-[var(--color-border)] pt-[var(--space-4)]">
              <div className="flex items-center justify-between gap-[var(--space-2)]">
                <span className="font-medium text-[length:var(--font-base)] text-[var(--color-text)]">
                  Biến thể:{" "}
                  <span className="font-semibold">
                    {selectedVariant?.title}
                  </span>
                </span>
              </div>
              <div
                role="radiogroup"
                aria-label="Chọn biến thể"
                className="flex flex-wrap gap-[var(--space-2)]"
              >
                {variants.map((variant) => {
                  const isSelected = selectedVariant?._id === variant._id;
                  const variantEmpty = isVariantOutOfStock(variant);
                  return (
                    <button
                      key={variant._id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => handleSelectVariant(variant)}
                      className={cn(
                        "inline-flex min-h-11 min-w-11 items-center justify-center gap-[var(--space-1)] rounded-[var(--radius-sm)] border px-[var(--space-3)] py-[var(--space-2)] text-[length:var(--font-base)] font-medium transition-colors motion-reduce:transition-none cursor-pointer",
                        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]",
                        isSelected
                          ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-primary-text)]"
                          : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] hover:border-[var(--color-primary)]",
                        variantEmpty && !isSelected && "opacity-70"
                      )}
                    >
                      <span className={variantEmpty ? "line-through" : undefined}>
                        {variant.title}
                      </span>
                      {variantEmpty && (
                        <span className="text-[length:calc(var(--font-base)*0.857)] opacity-85">
                          (Hết)
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="border-t border-[var(--color-border)] pt-[var(--space-4)]">
            <h2 className="mb-[var(--space-2)] font-medium text-[length:var(--font-base)] text-[var(--color-text)]">
              Mô tả sản phẩm
            </h2>
            <p className="whitespace-pre-line leading-relaxed text-[length:var(--font-base)] text-[var(--color-muted)]">
              {product.description?.trim() ||
                "Thiết kế gọng kính tối giản, nhẹ và thoải mái khi đeo cả ngày."}
            </p>
          </div>

          <div className="flex flex-col gap-[var(--space-2)] pt-[var(--space-2)]">
            <span className="font-medium text-[length:var(--font-base)] text-[var(--color-text)]">
              Số lượng
            </span>
            <div className="inline-flex w-fit items-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)]">
              <button
                type="button"
                aria-label="Giảm số lượng"
                disabled={outOfStock || qty <= 1}
                onClick={() => setQty((prev) => Math.max(1, prev - 1))}
                className="inline-flex min-h-11 min-w-11 items-center justify-center text-[var(--color-text)] hover:bg-[var(--color-bg)] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] cursor-pointer"
              >
                −
              </button>
              <span
                aria-live="polite"
                className="min-w-[var(--space-8)] px-[var(--space-3)] text-center font-medium text-[length:var(--font-base)]"
              >
                {qty}
              </span>
              <button
                type="button"
                aria-label="Tăng số lượng"
                disabled={outOfStock || qty >= maxQty}
                onClick={() => setQty((prev) => Math.min(maxQty, prev + 1))}
                className="inline-flex min-h-11 min-w-11 items-center justify-center text-[var(--color-text)] hover:bg-[var(--color-bg)] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] cursor-pointer"
              >
                +
              </button>
            </div>
          </div>

          <div className="hidden md:flex md:flex-wrap md:gap-[var(--space-3)] md:pt-[var(--space-2)]">
            <Button
              onClick={handleAddToCart}
              disabled={outOfStock}
              className="flex-1"
            >
              {outOfStock ? "Hết hàng" : "Thêm vào giỏ"}
            </Button>
            <Button
              variant="secondary"
              disabled={outOfStock}
              onClick={handleBuyNow}
            >
              Mua ngay
            </Button>
          </div>

          {addedFeedback && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-[var(--space-2)] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] p-[var(--space-3)]"
            >
              <span className="font-medium text-[length:var(--font-base)] text-[var(--color-success)]">
                Đã thêm {qty} sản phẩm
                {selectedVariant ? ` (${selectedVariant.title})` : ""} vào giỏ
                hàng.
              </span>
              <Link
                to={`/${store.slug}/cart`}
                className="font-semibold text-[length:var(--font-base)] text-[var(--color-text)] underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
              >
                Xem giỏ hàng →
              </Link>
            </div>
          )}
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--color-border)] bg-[var(--color-surface)] px-[var(--space-4)] py-[var(--space-3)] shadow-[var(--shadow-card)] md:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-[var(--space-3)]">
          <div className="min-w-0">
            <p className="truncate text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
              {product.title}
              {selectedVariant ? ` · ${selectedVariant.title}` : ""}
            </p>
            <p className="font-semibold text-[length:var(--font-base)] text-[var(--color-text)]">
              {formatVnd(unitPrice * qty)}
            </p>
          </div>
          <Button
            onClick={handleAddToCart}
            disabled={outOfStock}
            className="shrink-0"
          >
            {outOfStock ? "Hết hàng" : "Thêm vào giỏ"}
          </Button>
        </div>
      </div>
    </div>
  );
}
