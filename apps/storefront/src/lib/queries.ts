import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  ApiError,
  createOrder,
  fetchCollections,
  fetchPage,
  fetchProducts,
  fetchProductsPage,
  fetchQuote,
  fetchStore,
  lookupOrder,
  unlockStore,
  validateDiscount,
  type CreateOrderVars,
  type StorefrontProductsPage,
  type ValidateDiscountPayload,
} from "./api";
import { setStoreToken } from "./storage";
import type { OrderLookupPayload, Product, QuotePayload } from "../types";

const shouldRetry = (failureCount: number, error: unknown) => {
  if (
    error instanceof ApiError &&
    (error.status === 404 || error.status === 401 || error.status === 400)
  ) {
    return false;
  }
  return failureCount < 1;
};

export function useStoreQuery(slug: string) {
  return useQuery({
    queryKey: ["shop", slug],
    queryFn: () => fetchStore(slug),
    enabled: Boolean(slug),
    retry: shouldRetry,
  });
}

export function useUnlockStoreMutation(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (password: string) => unlockStore(slug, password),
    onSuccess: async (data) => {
      if (data.token) {
        setStoreToken(slug, data.token);
      }
      await queryClient.invalidateQueries({ queryKey: ["shop", slug] });
    },
  });
}

export function useProductsQuery(slug: string, enabled = true) {
  return useQuery({
    queryKey: ["shop", slug, "products"],
    queryFn: () => fetchProducts(slug),
    enabled: Boolean(slug) && enabled,
    retry: shouldRetry,
  });
}

export function useInfiniteProductsQuery(
  slug: string,
  limit = 48,
  enabled = true
) {
  return useInfiniteQuery({
    queryKey: ["shop", slug, "products", "paged", limit],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      fetchProductsPage(slug, { page: pageParam, limit }),
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((sum, p) => sum + p.items.length, 0);
      if (loaded < lastPage.total && lastPage.items.length > 0) {
        return lastPage.page + 1;
      }
      return undefined;
    },
    enabled: Boolean(slug) && enabled,
    retry: shouldRetry,
  });
}

export function flattenProductPages(
  pages: StorefrontProductsPage[] | undefined
): Product[] {
  if (!pages?.length) return [];
  const seen = new Set<string>();
  const out: Product[] = [];
  for (const page of pages) {
    for (const product of page.items) {
      if (!seen.has(product._id)) {
        seen.add(product._id);
        out.push(product);
      }
    }
  }
  return out;
}

export function useCollectionsQuery(slug: string, enabled = true) {
  return useQuery({
    queryKey: ["shop", slug, "collections"],
    queryFn: () => fetchCollections(slug),
    enabled: Boolean(slug) && enabled,
    retry: shouldRetry,
  });
}

export function usePageQuery(slug: string, handle: string) {
  return useQuery({
    queryKey: ["shop", slug, "pages", handle],
    queryFn: () => fetchPage(slug, handle),
    enabled: Boolean(slug) && Boolean(handle),
    retry: shouldRetry,
  });
}

export function useQuoteQuery(
  slug: string,
  payload: QuotePayload,
  enabled: boolean
) {
  return useQuery({
    queryKey: [
      "shop",
      slug,
      "quote",
      payload.province,
      payload.discountCode ?? "",
      payload.items,
    ],
    queryFn: () => fetchQuote(slug, payload),
    enabled: Boolean(slug) && enabled && payload.items.length > 0,
    retry: false,
  });
}

export function useValidateDiscountMutation(slug: string) {
  return useMutation({
    mutationFn: (payload: ValidateDiscountPayload) =>
      validateDiscount(slug, payload),
  });
}

export function useCreateOrderMutation(slug: string) {
  return useMutation({
    mutationFn: (payload: CreateOrderVars) => createOrder(slug, payload),
  });
}

export function useOrderLookupMutation(slug: string) {
  return useMutation({
    mutationFn: (payload: OrderLookupPayload) => lookupOrder(slug, payload),
  });
}
