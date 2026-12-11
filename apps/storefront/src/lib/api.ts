import type {
  CheckoutRestoreResult,
  CheckoutSavePayload,
  CheckoutSaveResult,
  Collection,
  ContentPageData,
  DiscountValidationResult,
  Order,
  OrderCustomer,
  OrderLookupPayload,
  OrderLookupResult,
  PaymentMethod,
  Product,
  QuoteItemInput,
  QuotePayload,
  QuoteResult,
  StoreInfo,
  UnlockResult,
} from "../types";
import { clearStoreToken, getStoreToken } from "./storage";

export class ApiError extends Error {
  status: number;
  passwordProtected?: boolean;

  constructor(
    status: number,
    message: string,
    options?: { passwordProtected?: boolean }
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.passwordProtected = options?.passwordProtected;
  }
}

type StoreLockedListener = (slug: string) => void;
const storeLockedListeners = new Set<StoreLockedListener>();

export function subscribeStoreLocked(listener: StoreLockedListener): () => void {
  storeLockedListeners.add(listener);
  return () => {
    storeLockedListeners.delete(listener);
  };
}

function notifyStoreLocked(slug: string): void {
  for (const listener of storeLockedListeners) {
    listener(slug);
  }
}

async function requestShopResponse<T>(
  slug: string,
  path: string,
  init?: RequestInit
): Promise<{ data: T; headers: Headers }> {
  const token = getStoreToken(slug);
  const url = `/api/shop/${encodeURIComponent(slug)}${path}`;
  const response = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { "x-store-token": token } : {}),
      ...init?.headers,
    },
  });

  if (!response.ok) {
    let message = `Lỗi máy chủ (${response.status})`;
    let passwordProtected = false;
    try {
      const data = (await response.json()) as {
        error?: string;
        passwordProtected?: boolean;
      };
      if (data?.error) {
        message = data.error;
      }
      if (data?.passwordProtected) {
        passwordProtected = true;
      }
    } catch {
      // ignore non-JSON error body
    }

    if (response.status === 401 && passwordProtected) {
      clearStoreToken(slug);
      notifyStoreLocked(slug);
    }

    throw new ApiError(response.status, message, { passwordProtected });
  }

  return {
    data: (await response.json()) as T,
    headers: response.headers,
  };
}

async function requestShopJson<T>(
  slug: string,
  path: string,
  init?: RequestInit
): Promise<T> {
  const { data } = await requestShopResponse<T>(slug, path, init);
  return data;
}

export function fetchStore(slug: string): Promise<StoreInfo> {
  return requestShopJson<StoreInfo>(slug, "");
}

export function unlockStore(
  slug: string,
  password: string
): Promise<UnlockResult> {
  return requestShopJson<UnlockResult>(slug, "/unlock", {
    method: "POST",
    body: JSON.stringify({ password }),
  });
}

export interface StorefrontProductsPage {
  items: Product[];
  total: number;
  page: number;
  limit: number;
}

export function fetchProducts(slug: string): Promise<Product[]> {
  return requestShopJson<Product[]>(slug, "/products");
}

export async function fetchProductsPage(
  slug: string,
  params: { page?: number; limit?: number } = {}
): Promise<StorefrontProductsPage> {
  const qs = new URLSearchParams();
  if (params.page) qs.set("page", String(params.page));
  if (params.limit) qs.set("limit", String(params.limit));
  const query = qs.toString();
  const { data, headers } = await requestShopResponse<Product[]>(
    slug,
    `/products${query ? `?${query}` : ""}`
  );
  const rawTotal = headers.get("X-Total-Count");
  const parsedTotal = rawTotal != null ? Number(rawTotal) : NaN;
  const total = Number.isFinite(parsedTotal) ? parsedTotal : data.length;
  const parsedPage = Number(headers.get("X-Page"));
  const parsedLimit = Number(headers.get("X-Limit"));
  return {
    items: data,
    total,
    page:
      Number.isFinite(parsedPage) && parsedPage > 0
        ? parsedPage
        : params.page ?? 1,
    limit:
      Number.isFinite(parsedLimit) && parsedLimit > 0
        ? parsedLimit
        : params.limit ?? data.length,
  };
}

export function fetchCollections(slug: string): Promise<Collection[]> {
  return requestShopJson<Collection[]>(slug, "/collections");
}

export function fetchPage(
  slug: string,
  handle: string
): Promise<ContentPageData> {
  return requestShopJson<ContentPageData>(
    slug,
    `/pages/${encodeURIComponent(handle)}`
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
  return requestShopJson<DiscountValidationResult>(
    slug,
    "/discounts/validate",
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export function fetchQuote(
  slug: string,
  payload: QuotePayload
): Promise<QuoteResult> {
  return requestShopJson<QuoteResult>(slug, "/quote", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export interface CreateOrderPayload {
  items: QuoteItemInput[];
  customer: OrderCustomer;
  discountCode?: string;
  paymentMethod: PaymentMethod;
  checkoutToken?: string;
}

export interface CreateOrderVars extends CreateOrderPayload {
  /** Khóa chống đặt trùng: cùng khóa thì máy chủ chỉ tạo một đơn (bấm đúp, gửi lại khi mạng chập chờn). */
  idempotencyKey?: string;
}

export function createOrder(
  slug: string,
  { idempotencyKey, ...payload }: CreateOrderVars
): Promise<Order> {
  return requestShopJson<Order>(slug, "/orders", {
    method: "POST",
    body: JSON.stringify(payload),
    ...(idempotencyKey ? { headers: { "Idempotency-Key": idempotencyKey } } : {}),
  });
}

export function saveAbandonedCheckout(
  slug: string,
  payload: CheckoutSavePayload
): Promise<CheckoutSaveResult> {
  return requestShopJson<CheckoutSaveResult>(slug, "/checkouts", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function fetchAbandonedCheckout(
  slug: string,
  token: string
): Promise<CheckoutRestoreResult> {
  return requestShopJson<CheckoutRestoreResult>(
    slug,
    `/checkouts/${encodeURIComponent(token)}`
  );
}

export function lookupOrder(
  slug: string,
  payload: OrderLookupPayload
): Promise<OrderLookupResult> {
  return requestShopJson<OrderLookupResult>(slug, "/order-lookup", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
