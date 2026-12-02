import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { validateDiscount } from "./api";
import type { AppliedDiscount, CartItem, Product, ProductVariant } from "../types";

export function getCartLineKey(productId: string, variantId?: string): string {
  return variantId ? `${productId}::${variantId}` : productId;
}

function isSameLine(
  item: CartItem,
  productId: string,
  variantId?: string
): boolean {
  return (
    item.productId === productId &&
    (item.variantId ?? undefined) === (variantId ?? undefined)
  );
}

interface CartContextValue {
  items: CartItem[];
  totalCount: number;
  subtotal: number;
  discount: AppliedDiscount | null;
  discountTotal: number;
  total: number;
  discountSyncError: string | null;
  applyDiscount: (discount: AppliedDiscount) => void;
  clearDiscount: () => void;
  addItem: (product: Product, qty?: number, variant?: ProductVariant) => void;
  updateQty: (productId: string, qty: number, variantId?: string) => void;
  removeItem: (productId: string, variantId?: string) => void;
  replaceItems: (items: CartItem[]) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

function getStorageKey(slug: string): string {
  return `shoptify_cart_${slug}`;
}

function getDiscountStorageKey(slug: string): string {
  return `shoptify_discount_${slug}`;
}

function readStoredCart(slug: string): CartItem[] {
  if (!slug || typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(getStorageKey(slug));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CartItem =>
        Boolean(item) &&
        typeof item.productId === "string" &&
        (item.variantId === undefined || typeof item.variantId === "string") &&
        (item.variantTitle === undefined ||
          typeof item.variantTitle === "string") &&
        typeof item.title === "string" &&
        typeof item.price === "number" &&
        typeof item.qty === "number" &&
        item.qty > 0
    );
  } catch {
    return [];
  }
}

function writeStoredCart(slug: string, items: CartItem[]): void {
  if (!slug || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(getStorageKey(slug), JSON.stringify(items));
  } catch {
    // ignore storage quota / private mode errors
  }
}

function readStoredDiscount(slug: string): AppliedDiscount | null {
  if (!slug || typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(getDiscountStorageKey(slug));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.code === "string" &&
      typeof parsed.amount === "number" &&
      parsed.amount >= 0
    ) {
      return { code: parsed.code, amount: parsed.amount };
    }
    return null;
  } catch {
    return null;
  }
}

function writeStoredDiscount(
  slug: string,
  discount: AppliedDiscount | null
): void {
  if (!slug || typeof window === "undefined") return;
  try {
    const key = getDiscountStorageKey(slug);
    if (discount) {
      window.sessionStorage.setItem(key, JSON.stringify(discount));
    } else {
      window.sessionStorage.removeItem(key);
    }
  } catch {
    // ignore storage errors
  }
}

export function CartProvider({
  slug,
  children,
}: {
  slug: string;
  children: ReactNode;
}) {
  const [items, setItems] = useState<CartItem[]>(() => readStoredCart(slug));
  const [discount, setDiscountState] = useState<AppliedDiscount | null>(() =>
    readStoredDiscount(slug)
  );
  const [discountSyncError, setDiscountSyncError] = useState<string | null>(
    null
  );
  const validatedSubtotalRef = useRef<number | null>(null);

  useEffect(() => {
    setItems(readStoredCart(slug));
    setDiscountState(readStoredDiscount(slug));
    setDiscountSyncError(null);
    validatedSubtotalRef.current = null;
  }, [slug]);

  useEffect(() => {
    writeStoredCart(slug, items);
  }, [slug, items]);

  useEffect(() => {
    writeStoredDiscount(slug, discount);
  }, [slug, discount]);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === getStorageKey(slug)) {
        setItems(readStoredCart(slug));
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [slug]);

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.price * item.qty, 0),
    [items]
  );

  // Re-validate active discount whenever subtotal changes (e.g. cart qty updated).
  useEffect(() => {
    if (!discount) {
      validatedSubtotalRef.current = null;
      return;
    }
    if (subtotal <= 0) {
      setDiscountState(null);
      setDiscountSyncError(null);
      validatedSubtotalRef.current = null;
      return;
    }
    if (validatedSubtotalRef.current === subtotal) {
      return;
    }

    let cancelled = false;
    validateDiscount(slug, { code: discount.code, subtotal })
      .then((res) => {
        if (cancelled) return;
        validatedSubtotalRef.current = subtotal;
        setDiscountSyncError(null);
        setDiscountState((prev) =>
          prev && prev.code === discount.code
            ? { code: prev.code, amount: res.amount }
            : prev
        );
      })
      .catch((err) => {
        if (cancelled) return;
        validatedSubtotalRef.current = null;
        setDiscountState(null);
        setDiscountSyncError(
          err instanceof Error ? err.message : "Mã giảm giá không còn hợp lệ"
        );
      });

    return () => {
      cancelled = true;
    };
  }, [slug, subtotal, discount]);

  const applyDiscount = useCallback(
    (next: AppliedDiscount) => {
      validatedSubtotalRef.current = subtotal;
      setDiscountSyncError(null);
      setDiscountState({
        code: next.code.trim().toUpperCase(),
        amount: Math.max(0, next.amount),
      });
    },
    [subtotal]
  );

  const clearDiscount = useCallback(() => {
    validatedSubtotalRef.current = null;
    setDiscountSyncError(null);
    setDiscountState(null);
  }, []);

  const addItem = useCallback(
    (product: Product, qty = 1, variant?: ProductVariant) => {
      const safeQty = Math.max(1, Math.floor(qty) || 1);
      const variantId = variant?._id;
      const variantTitle = variant?.title;
      const unitPrice = variant ? variant.price : product.price;

      setItems((prev) => {
        const existing = prev.find((item) =>
          isSameLine(item, product._id, variantId)
        );
        if (existing) {
          return prev.map((item) =>
            isSameLine(item, product._id, variantId)
              ? {
                  ...item,
                  price: unitPrice,
                  variantTitle,
                  qty: item.qty + safeQty,
                }
              : item
          );
        }
        return [
          ...prev,
          {
            productId: product._id,
            variantId,
            variantTitle,
            title: product.title,
            price: unitPrice,
            image: product.images?.[0],
            qty: safeQty,
          },
        ];
      });
    },
    []
  );

  const updateQty = useCallback(
    (productId: string, qty: number, variantId?: string) => {
      if (qty <= 0) {
        setItems((prev) =>
          prev.filter((item) => !isSameLine(item, productId, variantId))
        );
        return;
      }
      const safeQty = Math.max(1, Math.floor(qty) || 1);
      setItems((prev) =>
        prev.map((item) =>
          isSameLine(item, productId, variantId)
            ? { ...item, qty: safeQty }
            : item
        )
      );
    },
    []
  );

  const removeItem = useCallback((productId: string, variantId?: string) => {
    setItems((prev) =>
      prev.filter((item) => !isSameLine(item, productId, variantId))
    );
  }, []);

  const replaceItems = useCallback((nextItems: CartItem[]) => {
    setItems(nextItems.filter((item) => item.qty > 0));
  }, []);

  const clearCart = useCallback(() => {
    validatedSubtotalRef.current = null;
    setDiscountSyncError(null);
    setDiscountState(null);
    setItems([]);
  }, []);

  const value = useMemo<CartContextValue>(() => {
    const totalCount = items.reduce((sum, item) => sum + item.qty, 0);
    const discountTotal = discount
      ? Math.min(Math.max(0, discount.amount), subtotal)
      : 0;
    const total = Math.max(0, subtotal - discountTotal);
    return {
      items,
      totalCount,
      subtotal,
      discount,
      discountTotal,
      total,
      discountSyncError,
      applyDiscount,
      clearDiscount,
      addItem,
      updateQty,
      removeItem,
      replaceItems,
      clearCart,
    };
  }, [
    items,
    subtotal,
    discount,
    discountSyncError,
    applyDiscount,
    clearDiscount,
    addItem,
    updateQty,
    removeItem,
    replaceItems,
    clearCart,
  ]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used inside CartProvider");
  }
  return ctx;
}
