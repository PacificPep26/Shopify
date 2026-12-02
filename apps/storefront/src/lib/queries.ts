import { useMutation, useQuery } from "@tanstack/react-query";
import {
  ApiError,
  createOrder,
  fetchCollections,
  fetchProducts,
  fetchStore,
  lookupOrder,
  validateDiscount,
  type CreateOrderPayload,
  type ValidateDiscountPayload,
} from "./api";
import type { OrderLookupPayload } from "../types";

const shouldRetry = (failureCount: number, error: unknown) => {
  if (error instanceof ApiError && error.status === 404) {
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
