import { useMemo } from "react";
import { Link, useNavigate } from "react-router";
import { Badge, Button, Card, EmptyState } from "@shoptify/ui";
import { CollectionCard } from "../components/CollectionCard";
import { ProductCard } from "../components/ProductCard";
import { SafeImage } from "../components/SafeImage";
import { ErrorState, LoadingGrid } from "../components/StateViews";
import {
  flattenProductPages,
  useCollectionsQuery,
  useInfiniteProductsQuery,
} from "../lib/queries";
import { usePageSeo } from "../lib/seo";
import { useStore } from "./StoreLayout";

const STOREFRONT_PAGE_SIZE = 48;

export function HomePage() {
  const store = useStore();
  const navigate = useNavigate();
  const collectionsQuery = useCollectionsQuery(store.slug);
  const productsQuery = useInfiniteProductsQuery(
    store.slug,
    STOREFRONT_PAGE_SIZE
  );

  const products = useMemo(
    () => flattenProductPages(productsQuery.data?.pages),
    [productsQuery.data?.pages]
  );
  const lastPage =
    productsQuery.data?.pages[productsQuery.data.pages.length - 1];
  const totalProducts = lastPage?.total ?? products.length;

  const hero = store.theme?.hero;
  const heroTitle = hero?.title?.trim() || store.name;
  const heroSubtitle =
    hero?.subtitle?.trim() || "Bộ sưu tập tinh tế, thiết kế tối giản cho mọi ngày.";
  const heroImage = hero?.image?.trim();

  usePageSeo({
    title: store.name,
    description: heroSubtitle,
    image: heroImage || products[0]?.images?.[0],
  });

  const productCountByCollection = useMemo(() => {
    const counts = new Map<string, number>();
    for (const product of products) {
      for (const collectionId of product.collectionIds ?? []) {
        counts.set(collectionId, (counts.get(collectionId) ?? 0) + 1);
      }
    }
    return counts;
  }, [products]);

  const collections = collectionsQuery.data ?? [];

  return (
    <div className="flex flex-col gap-[var(--space-8)]">
      <section aria-label="Giới thiệu cửa hàng" className="border-b border-[var(--color-border)] bg-[var(--color-bg)]">
        {heroImage ? (
          <div className="relative mx-auto max-w-6xl overflow-hidden sm:px-[var(--space-6)] sm:py-[var(--space-6)]">
            <div className="relative min-h-[340px] w-full overflow-hidden bg-[var(--color-sidebar)] sm:min-h-[420px] sm:rounded-[var(--radius-lg)] lg:min-h-[480px]">
              <SafeImage
                src={heroImage}
                alt={heroTitle}
                loading="eager"
                className="absolute inset-0 h-full w-full object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0"
                style={{
                  background:
                    "linear-gradient(to top, color-mix(in srgb, var(--color-sidebar) 82%, transparent), color-mix(in srgb, var(--color-sidebar) 24%, transparent))",
                }}
              />
              <div className="relative z-10 flex min-h-[340px] flex-col justify-end p-[var(--space-4)] sm:min-h-[420px] sm:p-[var(--space-8)] lg:min-h-[480px]">
                <div className="max-w-xl">
                  <h1 className="font-semibold leading-tight tracking-tight text-[length:calc(var(--font-hero)*0.75)] text-[var(--color-primary-text)] sm:text-[length:var(--font-hero)]">
                    {heroTitle}
                  </h1>
                  {heroSubtitle && (
                    <p className="mt-[var(--space-2)] text-[length:var(--font-base)] text-[color-mix(in_srgb,var(--color-primary-text)_88%,transparent)] sm:text-[length:calc(var(--font-base)*1.143)]">
                      {heroSubtitle}
                    </p>
                  )}
                  <div className="mt-[var(--space-4)] flex flex-wrap gap-[var(--space-3)]">
                    <Button
                      variant="secondary"
                      onClick={() => navigate(`/${store.slug}/collections`)}
                    >
                      Khám phá bộ sưu tập
                    </Button>
                    <a
                      href="#featured-products"
                      className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-sm)] border border-[color-mix(in_srgb,var(--color-primary-text)_45%,transparent)] px-[var(--space-4)] py-[var(--space-2)] font-medium text-[length:var(--font-base)] text-[var(--color-primary-text)] transition-colors motion-reduce:transition-none hover:bg-[color-mix(in_srgb,var(--color-primary-text)_14%,transparent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] md:min-h-0"
                    >
                      Xem sản phẩm
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-6xl px-[var(--space-4)] py-[var(--space-8)] sm:px-[var(--space-6)]">
            <div className="max-w-2xl">
              <h1 className="font-semibold leading-tight tracking-tight text-[length:calc(var(--font-hero)*0.75)] text-[var(--color-text)] sm:text-[length:var(--font-hero)]">
                {heroTitle}
              </h1>
              {heroSubtitle && (
                <p className="mt-[var(--space-3)] text-[length:var(--font-base)] text-[var(--color-muted)] sm:text-[length:calc(var(--font-base)*1.143)]">
                  {heroSubtitle}
                </p>
              )}
              <div className="mt-[var(--space-4)] flex flex-wrap gap-[var(--space-3)]">
                <Button onClick={() => navigate(`/${store.slug}/collections`)}>
                  Khám phá bộ sưu tập
                </Button>
              </div>
            </div>
          </div>
        )}
      </section>

      <section
        aria-labelledby="home-collections-heading"
        className="mx-auto w-full max-w-6xl px-[var(--space-4)] sm:px-[var(--space-6)]"
      >
        <div className="mb-[var(--space-4)] flex items-center justify-between gap-[var(--space-3)]">
          <h2
            id="home-collections-heading"
            className="font-semibold text-[length:var(--font-title)] text-[var(--color-text)]"
          >
            Bộ sưu tập
          </h2>
          <Link
            to={`/${store.slug}/collections`}
            className="inline-flex min-h-11 items-center text-[length:var(--font-base)] font-medium text-[var(--color-text)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] md:min-h-0"
          >
            Xem tất cả →
          </Link>
        </div>

        {collectionsQuery.isLoading ? (
          <LoadingGrid count={2} />
        ) : collectionsQuery.isError ? (
          <ErrorState
            title="Không thể tải bộ sưu tập"
            onRetry={() => void collectionsQuery.refetch()}
          />
        ) : collections.length === 0 ? (
          <Card>
            <EmptyState
              title="Chưa có bộ sưu tập nào"
              body="Cửa hàng đang cập nhật các bộ sưu tập mới."
            />
          </Card>
        ) : (
          <div className="grid grid-cols-2 gap-[var(--space-3)] sm:gap-[var(--space-4)] md:grid-cols-3 lg:grid-cols-4 lg:gap-[var(--space-6)]">
            {collections.map((collection) => (
              <CollectionCard
                key={collection._id}
                slug={store.slug}
                collection={collection}
                productCount={productCountByCollection.get(collection._id) ?? 0}
              />
            ))}
          </div>
        )}
      </section>

      <section
        id="featured-products"
        aria-labelledby="home-products-heading"
        className="mx-auto w-full max-w-6xl px-[var(--space-4)] sm:px-[var(--space-6)]"
      >
        <div className="mb-[var(--space-4)] flex items-center justify-between gap-[var(--space-3)]">
          <h2
            id="home-products-heading"
            className="font-semibold text-[length:var(--font-title)] text-[var(--color-text)]"
          >
            Sản phẩm nổi bật
          </h2>
          {totalProducts > 0 && (
            <Badge tone="neutral">{totalProducts} sản phẩm</Badge>
          )}
        </div>

        {productsQuery.isLoading ? (
          <LoadingGrid count={4} />
        ) : productsQuery.isError ? (
          <ErrorState
            title="Không thể tải sản phẩm"
            onRetry={() => void productsQuery.refetch()}
          />
        ) : products.length === 0 ? (
          <Card>
            <EmptyState
              title="Chưa có sản phẩm nào"
              body="Hiện chưa có sản phẩm nào được mở bán."
            />
          </Card>
        ) : (
          <div className="flex flex-col gap-[var(--space-6)]">
            <div className="grid grid-cols-2 gap-[var(--space-3)] sm:grid-cols-3 sm:gap-[var(--space-4)] lg:grid-cols-4 lg:gap-[var(--space-6)]">
              {products.map((product) => (
                <ProductCard key={product._id} slug={store.slug} product={product} />
              ))}
            </div>

            {productsQuery.hasNextPage && (
              <div className="flex flex-col items-center gap-[var(--space-2)]">
                <p className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                  Đang hiển thị {products.length} / {totalProducts} sản phẩm
                </p>
                {productsQuery.isFetchNextPageError && (
                  <p
                    role="alert"
                    className="text-[length:var(--font-base)] text-[var(--color-danger)]"
                  >
                    Không thể tải thêm sản phẩm. Vui lòng thử lại.
                  </p>
                )}
                <Button
                  variant="secondary"
                  loading={productsQuery.isFetchingNextPage}
                  onClick={() => void productsQuery.fetchNextPage()}
                >
                  Xem thêm
                </Button>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
