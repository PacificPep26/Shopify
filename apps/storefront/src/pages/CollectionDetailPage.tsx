import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Badge, Card, EmptyState, Select } from "@shoptify/ui";
import { ProductCard } from "../components/ProductCard";
import { SafeImage } from "../components/SafeImage";
import { ErrorState, LoadingGrid, NotFoundState } from "../components/StateViews";
import { useCollectionsQuery, useProductsQuery } from "../lib/queries";
import { usePageSeo } from "../lib/seo";
import type { Product } from "../types";
import { useStore } from "./StoreLayout";

type SortOption = "newest" | "price-asc" | "price-desc" | "title-asc";

const SORT_OPTIONS: { label: string; value: SortOption }[] = [
  { label: "Mới nhất", value: "newest" },
  { label: "Giá thấp đến cao", value: "price-asc" },
  { label: "Giá cao đến thấp", value: "price-desc" },
  { label: "Tên A-Z", value: "title-asc" },
];

function getProductTimestamp(product: Product): number {
  if (product.createdAt) {
    const parsed = Date.parse(product.createdAt);
    if (!Number.isNaN(parsed)) return parsed;
  }
  if (/^[0-9a-f]{24}$/i.test(product._id)) {
    return parseInt(product._id.slice(0, 8), 16) * 1000;
  }
  return 0;
}

export function CollectionDetailPage() {
  const store = useStore();
  const navigate = useNavigate();
  const { id = "" } = useParams<{ id: string }>();
  const [sortBy, setSortBy] = useState<SortOption>("newest");

  const collectionsQuery = useCollectionsQuery(store.slug);
  const productsQuery = useProductsQuery(store.slug);

  const collection = useMemo(
    () => (collectionsQuery.data ?? []).find((c) => c._id === id),
    [collectionsQuery.data, id]
  );

  const collectionProducts = useMemo(
    () =>
      (productsQuery.data ?? []).filter((p) =>
        (p.collectionIds ?? []).includes(id)
      ),
    [productsQuery.data, id]
  );

  const sortedProducts = useMemo(() => {
    const items = [...collectionProducts];
    switch (sortBy) {
      case "price-asc":
        items.sort((a, b) => a.price - b.price);
        break;
      case "price-desc":
        items.sort((a, b) => b.price - a.price);
        break;
      case "title-asc":
        items.sort((a, b) => a.title.localeCompare(b.title, "vi"));
        break;
      case "newest":
      default:
        items.sort((a, b) => {
          const diff = getProductTimestamp(b) - getProductTimestamp(a);
          if (diff !== 0) return diff;
          return b._id.localeCompare(a._id);
        });
        break;
    }
    return items;
  }, [collectionProducts, sortBy]);

  usePageSeo({
    title: collection
      ? `${collection.title} | ${store.name}`
      : collectionsQuery.isLoading
        ? `Đang tải bộ sưu tập | ${store.name}`
        : `Không tìm thấy bộ sưu tập | ${store.name}`,
    description: collection
      ? `Khám phá ${collectionProducts.length} sản phẩm trong bộ sưu tập ${collection.title} tại ${store.name}.`
      : `Bộ sưu tập tại ${store.name}.`,
    image: collection?.imageUrl ?? store.theme?.hero?.image,
  });

  if (collectionsQuery.isLoading || productsQuery.isLoading) {
    return (
      <div className="mx-auto w-full max-w-6xl px-[var(--space-4)] py-[var(--space-6)] sm:px-[var(--space-6)]">
        <LoadingGrid count={4} />
      </div>
    );
  }

  if (collectionsQuery.isError || productsQuery.isError) {
    return (
      <div className="mx-auto w-full max-w-6xl px-[var(--space-4)] py-[var(--space-8)] sm:px-[var(--space-6)]">
        <ErrorState
          title="Không thể tải bộ sưu tập"
          onRetry={() => {
            void collectionsQuery.refetch();
            void productsQuery.refetch();
          }}
        />
      </div>
    );
  }

  if (!collection) {
    return (
      <NotFoundState
        title="404 — Không tìm thấy bộ sưu tập"
        body="Bộ sưu tập này không tồn tại hoặc đã bị xóa."
        actionLabel="Xem tất cả bộ sưu tập"
        actionTo={`/${store.slug}/collections`}
      />
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-[var(--space-4)] py-[var(--space-6)] sm:px-[var(--space-6)]">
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
        <Link
          to={`/${store.slug}/collections`}
          className="hover:text-[var(--color-text)] hover:underline"
        >
          Bộ sưu tập
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-[var(--color-text)]">{collection.title}</span>
      </nav>

      <header className="mb-[var(--space-6)] flex flex-col gap-[var(--space-4)] overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg)] sm:flex-row sm:items-center">
        {collection.imageUrl && (
          <div className="aspect-[16/9] w-full shrink-0 overflow-hidden bg-[var(--color-surface)] sm:aspect-square sm:w-44">
            <SafeImage src={collection.imageUrl} alt={collection.title} />
          </div>
        )}
        <div className="flex flex-col gap-[var(--space-2)] p-[var(--space-4)] sm:p-[var(--space-6)]">
          <div className="flex flex-wrap items-center gap-[var(--space-2)]">
            <h1 className="font-semibold text-[length:var(--font-title)] text-[var(--color-text)] sm:text-[length:calc(var(--font-title)*1.3)]">
              {collection.title}
            </h1>
            <Badge tone="neutral">{sortedProducts.length} sản phẩm</Badge>
          </div>
          <p className="text-[length:var(--font-base)] text-[var(--color-muted)]">
            Tất cả sản phẩm thuộc bộ sưu tập {collection.title}.
          </p>
        </div>
      </header>

      {sortedProducts.length === 0 ? (
        <Card>
          <EmptyState
            title="Chưa có sản phẩm trong bộ sưu tập này"
            body="Hãy khám phá thêm các sản phẩm khác tại trang chủ."
            action={{
              label: "Xem tất cả sản phẩm",
              onClick: () => navigate(`/${store.slug}`),
            }}
          />
        </Card>
      ) : (
        <div className="flex flex-col gap-[var(--space-4)]">
          <div className="flex flex-col gap-[var(--space-3)] sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[length:var(--font-base)] text-[var(--color-muted)]">
              Hiển thị{" "}
              <strong className="font-semibold text-[var(--color-text)]">
                {sortedProducts.length}
              </strong>{" "}
              sản phẩm
            </p>
            <div className="w-full sm:w-56">
              <Select
                aria-label="Sắp xếp sản phẩm"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                options={SORT_OPTIONS}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-[var(--space-3)] sm:grid-cols-3 sm:gap-[var(--space-4)] lg:grid-cols-4 lg:gap-[var(--space-6)]">
            {sortedProducts.map((product) => (
              <ProductCard
                key={product._id}
                slug={store.slug}
                product={product}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
