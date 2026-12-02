import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ApiError,
  createOrder,
  fetchCollections,
  fetchPage,
  fetchProducts,
  fetchQuote,
  fetchStore,
  lookupOrder,
  unlockStore,
  validateDiscount,
  type CreateOrderPayload,
  type ValidateDiscountPayload,
} from "./api";
import { setStoreToken } from "./storage";
import type { OrderLookupPayload, QuotePayload } from "../types";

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
    mutationFn: (payload: CreateOrderPayload) => createOrder(slug, payload),
  });
}

export function useOrderLookupMutation(slug: string) {
  return useMutation({
    mutationFn: (payload: OrderLookupPayload) => lookupOrder(slug, payload),
  });
}
