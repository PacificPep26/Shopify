import type { ThemeTokensInput } from "@shoptify/ui";

export interface StoreThemeHero {
  title?: string;
  subtitle?: string;
  image?: string;
}

export interface StoreTheme {
  tokens?: ThemeTokensInput;
  hero?: StoreThemeHero;
}

export interface StoreInfo {
  name: string;
  slug: string;
  theme?: StoreTheme;
}

export interface Collection {
  _id: string;
  storeId: string;
  title: string;
  imageUrl?: string;
}

export interface ProductVariant {
  _id: string;
  title: string;
  sku?: string;
  price: number;
  inventoryQty: number | null;
}

export interface ProductSeo {
  title?: string;
  description?: string;
}

export interface Product {
  _id: string;
  storeId: string;
  title: string;
  description?: string;
  price: number;
  images: string[];
  variants?: ProductVariant[];
  handle?: string;
  vendor?: string;
  productType?: string;
  tags?: string[];
  seo?: ProductSeo;
  status: string;
  collectionIds: string[];
  createdAt?: string;
}

export interface CartItem {
  productId: string;
  variantId?: string;
  variantTitle?: string;
  title: string;
  price: number;
  image?: string;
  qty: number;
}

export interface AppliedDiscount {
  code: string;
  amount: number;
}

export interface DiscountValidationResult {
  amount: number;
}

export interface OrderCustomer {
  name: string;
  email: string;
  address?: string;
}

export interface OrderLine {
  productId: string;
  variantId?: string;
  variantTitle?: string;
  title: string;
  price: number;
  qty: number;
}

export interface Order {
  _id: string;
  storeId: string;
  number?: number;
  items: OrderLine[];
  subtotal?: number;
  discountCode?: string;
  discountTotal?: number;
  shippingTotal?: number;
  taxTotal?: number;
  taxesIncluded?: boolean;
  total: number;
  status: string;
  financialStatus?: string;
  fulfillmentStatus?: string;
  cancelledAt?: string | null;
  customer: OrderCustomer;
}

export interface OrderLookupPayload {
  number: number;
  email: string;
}

export interface OrderLookupItem {
  title: string;
  variantTitle?: string;
  qty: number;
  price: number;
}

export interface OrderShipment {
  at?: string;
  trackingNumber?: string;
  trackingCompany?: string;
  trackingUrl?: string;
}

export interface OrderLookupResult {
  number: number;
  createdAt?: string;
  status: string;
  financialStatus: string;
  fulfillmentStatus: string;
  cancelledAt?: string | null;
  items: OrderLookupItem[];
  subtotal: number;
  discountTotal: number;
  shippingTotal: number;
  taxTotal: number;
  taxesIncluded?: boolean;
  total: number;
  shipments: OrderShipment[];
}
