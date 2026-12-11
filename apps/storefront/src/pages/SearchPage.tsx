import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Badge, Button, Card, EmptyState, Input } from "@shoptify/ui";
import { ProductCard } from "../components/ProductCard";
import { ErrorState, LoadingGrid } from "../components/StateViews";
import {
  flattenProductPages,
  useInfiniteProductsQuery,
} from "../lib/queries";
import { usePageSeo } from "../lib/seo";
import { useStore } from "./StoreLayout";

const STOREFRONT_PAGE_SIZE = 48;

export function SearchPage() {
  const store = useStore();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryParam = searchParams.get("q") ?? "";
  const [inputValue, setInputValue] = useState(queryParam);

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
  const hasMoreProducts = Boolean(productsQuery.hasNextPage);

  useEffect(() => {
    setInputValue(queryParam);
  }, [queryParam]);

  const trimmedQuery = queryParam.trim();
  const needle = trimmedQuery.toLowerCase();

  usePageSeo({
    title: trimmedQuery
      ? `Tìm kiếm: ${trimmedQuery} | ${store.name}`
      : `Tìm kiếm sản phẩm | ${store.name}`,
    description: `Tìm kiếm sản phẩm theo tên, mô tả hoặc thẻ tại ${store.name}.`,
    image: store.theme?.hero?.image,
  });

  const filteredProducts = useMemo(() => {
    if (!needle) return [];
    return products.filter((product) => {
      const inTitle = product.title.toLowerCase().includes(needle);
      const inDescription = (product.description ?? "")
        .toLowerCase()
        .includes(needle);
      const inTags = (product.tags ?? []).some((tag) =>
        tag.toLowerCase().includes(needle)
      );
      return inTitle || inDescription || inTags;
    });
  }, [products, needle]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const clean = inputValue.trim();
    if (clean) {
      setSearchParams({ q: clean });
    } else {
      setSearchParams({});
    }
  };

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
        <span className="text-[var(--color-text)]">Tìm kiếm</span>
      </nav>

      <header className="mb-[var(--space-6)] flex flex-col gap-[var(--space-4)]">
        <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
          <h1 className="font-semibold text-[length:var(--font-title)] text-[var(--color-text)] sm:text-[length:calc(var(--font-title)*1.3)]">
            {trimmedQuery
              ? `Kết quả tìm kiếm cho “${trimmedQuery}”`
              : "Tìm kiếm sản phẩm"}
          </h1>
          {needle && !productsQuery.isLoading && !productsQuery.isError && (
            <Badge tone="neutral">{filteredProducts.length} sản phẩm</Badge>
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          role="search"
          aria-label="Tìm kiếm sản phẩm"
          className="flex flex-col gap-[var(--space-2)] sm:max-w-lg sm:flex-row sm:items-stretch"
        >
          <div className="min-w-0 flex-1">
            <Input
              type="search"
              name="q"
              aria-label="Từ khóa tìm kiếm"
              placeholder="Nhập tên, mô tả hoặc thẻ sản phẩm..."
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
            />
          </div>
          <Button type="submit" className="shrink-0">
            Tìm kiếm
          </Button>
        </form>

        {needle && hasMoreProducts && !productsQuery.isLoading && !productsQuery.isError && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-[var(--space-2)] rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-warning)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-warning)_10%,var(--color-surface))] px-[var(--space-4)] py-[var(--space-2)] text-[length:var(--font-base)] text-[var(--color-text)]"
          >
            <span>
              Đang tìm trong <strong>{products.length}</strong> /{" "}
              <strong>{totalProducts}</strong> sản phẩm đã tải.
            </span>
            <Button
              variant="secondary"
              size="sm"
              loading={productsQuery.isFetchingNextPage}
              onClick={() => void productsQuery.fetchNextPage()}
            >
              Xem thêm
            </Button>
          </div>
        )}
      </header>

      {productsQuery.isLoading ? (
        <LoadingGrid count={4} />
      ) : productsQuery.isError ? (
        <ErrorState
          title="Không thể tải danh sách sản phẩm"
          onRetry={() => void productsQuery.refetch()}
        />
      ) : !needle ? (
        <Card>
          <EmptyState
            title="Bạn đang tìm sản phẩm gì?"
            body="Hãy nhập tên sản phẩm, mô tả hoặc từ khóa thẻ vào ô tìm kiếm phía trên."
            action={{
              label: "Xem tất cả sản phẩm",
              onClick: () => navigate(`/${store.slug}`),
            }}
          />
        </Card>
      ) : filteredProducts.length === 0 ? (
        <Card>
          <EmptyState
            title="Không tìm thấy sản phẩm nào"
            body={`Không có sản phẩm nào phù hợp với từ khóa “${trimmedQuery}”. Hãy thử từ khóa khác hoặc khám phá các bộ sưu tập của cửa hàng.`}
            secondaryAction={{
              label: "Xóa từ khóa",
              onClick: () => {
                setInputValue("");
                setSearchParams({});
              },
            }}
            action={{
              label: "Xem tất cả sản phẩm",
              onClick: () => navigate(`/${store.slug}`),
            }}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-2 gap-[var(--space-3)] sm:grid-cols-3 sm:gap-[var(--space-4)] lg:grid-cols-4 lg:gap-[var(--space-6)]">
          {filteredProducts.map((product) => (
            <ProductCard
              key={product._id}
              slug={store.slug}
              product={product}
            />
          ))}
        </div>
      )}
    </div>
  );
}
