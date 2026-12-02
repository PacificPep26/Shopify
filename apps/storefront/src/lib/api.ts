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

async function requestShopJson<T>(
  slug: string,
  path: string,
  init?: RequestInit
): Promise<T> {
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

  return (await response.json()) as T;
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

export function fetchProducts(slug: string): Promise<Product[]> {
  return requestShopJson<Product[]>(slug, "/products");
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

export function createOrder(
  slug: string,
  payload: CreateOrderPayload
): Promise<Order> {
  return requestShopJson<Order>(slug, "/orders", {
    method: "POST",
    body: JSON.stringify(payload),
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
