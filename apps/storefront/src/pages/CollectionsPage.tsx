import { useMemo } from "react";
import { Link, useNavigate } from "react-router";
import { Card, EmptyState } from "@shoptify/ui";
import { CollectionCard } from "../components/CollectionCard";
import { ErrorState, LoadingGrid } from "../components/StateViews";
import { useCollectionsQuery, useProductsQuery } from "../lib/queries";
import { usePageSeo } from "../lib/seo";
import { useStore } from "./StoreLayout";

export function CollectionsPage() {
  const store = useStore();
  const navigate = useNavigate();
  const collectionsQuery = useCollectionsQuery(store.slug);
  const productsQuery = useProductsQuery(store.slug);

  usePageSeo({
    title: `Bộ sưu tập | ${store.name}`,
    description: `Khám phá các bộ sưu tập sản phẩm tại ${store.name}.`,
    image: store.theme?.hero?.image,
  });

  const productCountByCollection = useMemo(() => {
    const counts = new Map<string, number>();
    for (const product of productsQuery.data ?? []) {
      for (const collectionId of product.collectionIds ?? []) {
        counts.set(collectionId, (counts.get(collectionId) ?? 0) + 1);
      }
    }
    return counts;
  }, [productsQuery.data]);

  const collections = collectionsQuery.data ?? [];

  return (
    <div className="mx-auto w-full max-w-6xl px-[var(--space-4)] py-[var(--space-6)] sm:px-[var(--space-6)]">
      <nav aria-label="Đường dẫn trang" className="mb-[var(--space-4)] flex items-center gap-[var(--space-2)] text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
        <Link to={`/${store.slug}`} className="hover:text-[var(--color-text)] hover:underline">
          Trang chủ
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-[var(--color-text)]">Bộ sưu tập</span>
      </nav>

      <header className="mb-[var(--space-6)]">
        <h1 className="font-semibold text-[length:var(--font-title)] text-[var(--color-text)] sm:text-[length:calc(var(--font-title)*1.3)]">
          Bộ sưu tập
        </h1>
        <p className="mt-[var(--space-1)] text-[length:var(--font-base)] text-[var(--color-muted)]">
          Khám phá các bộ sưu tập được tuyển chọn tại {store.name}.
        </p>
      </header>

      {collectionsQuery.isLoading ? (
        <LoadingGrid count={4} />
      ) : collectionsQuery.isError ? (
        <ErrorState
          title="Không thể tải bộ sưu tập"
          onRetry={() => void collectionsQuery.refetch()}
        />
      ) : collections.length === 0 ? (
        <Card>
          <EmptyState
            title="Chưa có bộ sưu tập nào"
            body="Quay lại trang chủ để xem toàn bộ sản phẩm của cửa hàng."
            action={{
              label: "Về trang chủ",
              onClick: () => navigate(`/${store.slug}`),
            }}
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
    </div>
  );
}
