import { VN_PROVINCES } from "@shoptify/ui";

const VALID_PROVINCES = new Set<string>(VN_PROVINCES);

function storeTokenKey(slug: string): string {
  return `shoptify_store_token_${slug}`;
}

function checkoutTokenKey(slug: string): string {
  return `shoptify_checkout_token_${slug}`;
}

function provinceKey(slug: string): string {
  return `shoptify_province_${slug}`;
}

function customerDraftKey(slug: string): string {
  return `shoptify_customer_draft_${slug}`;
}

export function getStoreToken(slug: string): string | null {
  if (!slug || typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(storeTokenKey(slug));
  } catch {
    return null;
  }
}

export function setStoreToken(slug: string, token: string): void {
  if (!slug || !token || typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(storeTokenKey(slug), token);
  } catch {
    // ignore storage errors
  }
}

export function clearStoreToken(slug: string): void {
  if (!slug || typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(storeTokenKey(slug));
  } catch {
    // ignore storage errors
  }
}

export function getCheckoutToken(slug: string): string | null {
  if (!slug || typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(checkoutTokenKey(slug));
  } catch {
    return null;
  }
}

export function setCheckoutToken(slug: string, token: string): void {
  if (!slug || !token || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(checkoutTokenKey(slug), token);
  } catch {
    // ignore storage errors
  }
}

export function clearCheckoutToken(slug: string): void {
  if (!slug || typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(checkoutTokenKey(slug));
  } catch {
    // ignore storage errors
  }
}

export function getStoredProvince(slug: string): string {
  if (!slug || typeof window === "undefined") return "";
  try {
    const value = window.localStorage.getItem(provinceKey(slug)) || "";
    return VALID_PROVINCES.has(value) ? value : "";
  } catch {
    return "";
  }
}

export function setStoredProvince(slug: string, province: string): void {
  if (!slug || typeof window === "undefined") return;
  try {
    if (province && VALID_PROVINCES.has(province)) {
      window.localStorage.setItem(provinceKey(slug), province);
    } else if (!province) {
      window.localStorage.removeItem(provinceKey(slug));
    }
  } catch {
    // ignore storage errors
  }
}

export interface StoredCustomerDraft {
  name?: string;
  email?: string;
  phone?: string;
  province?: string;
  address?: string;
}

export function getStoredCustomerDraft(slug: string): StoredCustomerDraft | null {
  if (!slug || typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(customerDraftKey(slug));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredCustomerDraft;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

export function setStoredCustomerDraft(
  slug: string,
  draft: StoredCustomerDraft
): void {
  if (!slug || typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(customerDraftKey(slug), JSON.stringify(draft));
  } catch {
    // ignore storage errors
  }
}

export function clearStoredCustomerDraft(slug: string): void {
  if (!slug || typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(customerDraftKey(slug));
  } catch {
    // ignore storage errors
  }
}
