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

export interface MenuItem {
  label: string;
  url: string;
}

export interface StoreMenus {
  header?: MenuItem[];
  footer?: MenuItem[];
}

export interface PublicShippingZone {
  name: string;
  provinces: string[];
  freeOver: number | null;
}

export interface PublicStoreSettings {
  taxRate: number;
  taxesIncluded: boolean;
  payments: {
    cod: boolean;
    bankTransfer: boolean;
  };
  shipping: {
    freeOver: number | null;
    zones: PublicShippingZone[];
  };
}

export interface StoreInfo {
  name: string;
  slug: string;
  theme?: StoreTheme;
  passwordProtected?: boolean;
  menus?: StoreMenus;
  settings?: PublicStoreSettings;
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
  weight?: number;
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

export type PaymentMethod = "cod" | "bank_transfer";

export interface OrderPayment {
  method: PaymentMethod;
  reference?: string;
}

export interface PaymentInstructions {
  method: "bank_transfer";
  bankCode: string;
  accountNumber: string;
  accountName: string;
  amount: number;
  reference: string;
  note?: string;
  qrUrl: string;
}

export interface OrderCustomer {
  name: string;
  email: string;
  phone?: string;
  province?: string;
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
  payment?: OrderPayment;
  paymentInstructions?: PaymentInstructions;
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
  payment?: OrderPayment;
  paymentInstructions?: PaymentInstructions;
  shipments: OrderShipment[];
}

export interface QuoteItemInput {
  productId: string;
  variantId?: string;
  qty: number;
}

export interface QuotePayload {
  items: QuoteItemInput[];
  province: string;
  discountCode?: string;
}

export interface QuoteResult {
  subtotal: number;
  discountTotal: number;
  shippingTotal: number;
  taxTotal: number;
  total: number;
  zone?: string | null;
}

export interface CheckoutSavePayload {
  token?: string;
  email: string;
  items: QuoteItemInput[];
  customer: {
    name?: string;
    email: string;
    phone?: string;
    province?: string;
    address?: string;
  };
}

export interface CheckoutSaveResult {
  token: string;
}

export interface CheckoutRestoreResult {
  items: QuoteItemInput[];
  customer?: {
    name?: string;
    email?: string;
    phone?: string;
    province?: string;
    address?: string;
  };
}

export interface ContentPageData {
  title: string;
  handle: string;
  body: string;
  updatedAt?: string;
}

export interface UnlockResult {
  token: string | null;
  passwordProtected?: boolean;
}
