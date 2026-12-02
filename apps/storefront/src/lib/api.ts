import type {
  Collection,
  DiscountValidationResult,
  Order,
  OrderCustomer,
  OrderLookupPayload,
  OrderLookupResult,
  Product,
  StoreInfo,
} from "../types";

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
    ...init,
  });

  if (!response.ok) {
    let message = `Lỗi máy chủ (${response.status})`;
    try {
      const data = (await response.json()) as { error?: string };
      if (data?.error) {
        message = data.error;
      }
    } catch {
      // ignore non-JSON error body
    }
    throw new ApiError(response.status, message);
  }

  return (await response.json()) as T;
}

export function fetchStore(slug: string): Promise<StoreInfo> {
  return requestJson<StoreInfo>(`/api/shop/${encodeURIComponent(slug)}`);
}

export function fetchProducts(slug: string): Promise<Product[]> {
  return requestJson<Product[]>(`/api/shop/${encodeURIComponent(slug)}/products`);
}

export function fetchCollections(slug: string): Promise<Collection[]> {
  return requestJson<Collection[]>(
    `/api/shop/${encodeURIComponent(slug)}/collections`
  );
}

export interface ValidateDiscountPayload {
  code: string;
  subtotal: number;
}

export function validateDiscount(
  slug: string,
  payload: ValidateDiscountPayload
): Promise<DiscountValidationResult> {
  return requestJson<DiscountValidationResult>(
    `/api/shop/${encodeURIComponent(slug)}/discounts/validate`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export interface CreateOrderPayload {
  items: { productId: string; variantId?: string; qty: number }[];
  customer: OrderCustomer;
  discountCode?: string;
}

export function createOrder(
  slug: string,
  payload: CreateOrderPayload
): Promise<Order> {
  return requestJson<Order>(`/api/shop/${encodeURIComponent(slug)}/orders`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function lookupOrder(
  slug: string,
  payload: OrderLookupPayload
): Promise<OrderLookupResult> {
  return requestJson<OrderLookupResult>(
    `/api/shop/${encodeURIComponent(slug)}/order-lookup`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}
