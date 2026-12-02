import { useEffect } from "react";
import { Outlet, useOutletContext, useParams } from "react-router";
import { ApiError } from "../lib/api";
import { CartProvider } from "../lib/cart";
import { useStoreQuery } from "../lib/queries";
import { useStoreThemeTokens } from "../lib/theme";
import type { StoreInfo } from "../types";
import { StorefrontShell } from "../components/StorefrontShell";
import { ErrorState, LoadingPage, NotFoundState } from "../components/StateViews";

interface StoreContextValue {
  store: StoreInfo;
}

export function useStore(): StoreInfo {
  return useOutletContext<StoreContextValue>().store;
}

export function StoreLayout() {
  const { slug = "" } = useParams<{ slug: string }>();
  const storeQuery = useStoreQuery(slug);
  const store = storeQuery.data;

  useStoreThemeTokens(store?.theme?.tokens);

  useEffect(() => {
    if (store?.name) {
      document.title = store.name;
    } else {
      document.title = "Cửa hàng trực tuyến";
    }
  }, [store?.name]);

  if (storeQuery.isLoading) {
    return <LoadingPage />;
  }

  if (storeQuery.isError) {
    if (storeQuery.error instanceof ApiError && storeQuery.error.status === 404) {
      return (
        <NotFoundState
          title="404 — Không tìm thấy cửa hàng"
          body={`Không có cửa hàng nào ứng với đường dẫn "/${slug}".`}
          actionLabel="Về cửa hàng mẫu"
          actionTo="/kinh-demo"
        />
      );
    }

    return (
      <div className="mx-auto max-w-6xl px-[var(--space-4)] py-[var(--space-8)]">
        <ErrorState
          title="Không thể tải thông tin cửa hàng"
          body={storeQuery.error instanceof Error ? storeQuery.error.message : undefined}
          onRetry={() => void storeQuery.refetch()}
        />
      </div>
    );
  }

  if (!store) {
    return <NotFoundState />;
  }

  return (
    <CartProvider slug={store.slug}>
      <StorefrontShell store={store}>
        <Outlet context={{ store } satisfies StoreContextValue} />
      </StorefrontShell>
    </CartProvider>
  );
}
