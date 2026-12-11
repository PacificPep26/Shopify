export interface StoreTheme {
  tokens?: Record<string, unknown>;
  hero?: {
    title?: string;
    subtitle?: string;
    image?: string;
  };
}

export interface Store {
  _id: string;
  name: string;
  slug: string;
  theme?: StoreTheme;
}

export type ProductStatus = "active" | "draft";

export interface ProductSeo {
  title?: string;
  description?: string;
}

export interface ProductVariant {
  _id?: string;
  title: string;
  sku?: string;
  barcode?: string;
  weight?: number | null;
  allowOversell?: boolean;
  price: number;
  inventoryQty: number | null;
}

export interface Product {
  _id: string;
  storeId?: string;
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
  status: ProductStatus | string;
  collectionIds: string[];
}

export interface ProductPayload {
  title: string;
  description: string;
  price: number;
  images: string[];
  variants: ProductVariant[];
  handle?: string;
  vendor?: string;
  productType?: string;
  tags?: string[];
  seo?: ProductSeo;
  status: ProductStatus;
  collectionIds: string[];
}

export interface Collection {
  _id: string;
  storeId?: string;
  title: string;
  imageUrl?: string;
}

export interface CollectionPayload {
  title: string;
  imageUrl: string;
}

export type DiscountType = "percentage" | "fixed";

export interface Discount {
  _id: string;
  storeId?: string;
  code: string;
  type: DiscountType;
  value: number;
  minSubtotal?: number;
  usageLimit?: number | null;
  usedCount?: number;
  active?: boolean;
}

export interface DiscountPayload {
  code: string;
  type: DiscountType;
  value: number;
  minSubtotal: number;
  usageLimit: number | null;
  active: boolean;
}

export interface OrderItem {
  _id?: string;
  productId?: string;
  variantId?: string;
  variantTitle?: string;
  title: string;
  price: number;
  qty: number;
  fulfilledQty?: number;
  refundedQty?: number;
  restockedQty?: number;
}

export interface OrderCustomer {
  name?: string;
  email?: string;
  phone?: string;
  address?: string;
  province?: string;
}

export interface OrderPayment {
  method?: "cod" | "bank_transfer" | string;
  reference?: string;
}

export type FinancialStatus =
  | "pending"
  | "paid"
  | "partially_refunded"
  | "refunded";
export type FulfillmentStatus =
  | "unfulfilled"
  | "partially_fulfilled"
  | "fulfilled";

export interface OrderFulfillmentItem {
  _id?: string;
  itemId: string;
  qty: number;
}

export interface OrderFulfillment {
  _id?: string;
  items: OrderFulfillmentItem[];
  trackingNumber?: string;
  trackingCompany?: string;
  trackingUrl?: string;
  at: string;
}

export interface OrderRefundItem {
  _id?: string;
  itemId: string;
  qty: number;
}

export interface OrderRefund {
  _id?: string;
  amount: number;
  reason?: string;
  restock: boolean;
  items: OrderRefundItem[];
  at: string;
}

export type OrderEventType =
  | "created"
  | "paid"
  | "fulfilled"
  | "refunded"
  | "cancelled"
  | "closed"
  | "opened"
  | "comment";

export interface OrderEvent {
  _id?: string;
  type: OrderEventType | string;
  message: string;
  at: string;
}

export interface Order {
  _id: string;
  storeId?: string;
  number?: number;
  items: OrderItem[];
  subtotal?: number;
  discountCode?: string;
  discountTotal?: number;
  shippingTotal?: number;
  taxTotal?: number;
  total: number;
  totalPaid?: number;
  totalRefunded?: number;
  status: string;
  financialStatus?: FinancialStatus | string;
  fulfillmentStatus?: FulfillmentStatus | string;
  cancelledAt?: string | null;
  cancelReason?: string | null;
  closedAt?: string | null;
  note?: string;
  tags?: string[];
  customer?: OrderCustomer;
  payment?: OrderPayment;
  fulfillments?: OrderFulfillment[];
  refunds?: OrderRefund[];
  events?: OrderEvent[];
}

export interface CreateFulfillmentPayload {
  items: Array<{ itemId: string; qty: number }>;
  trackingNumber?: string;
  trackingCompany?: string;
  trackingUrl?: string;
}

export interface CreateRefundPayload {
  items?: Array<{ itemId: string; qty: number }>;
  amount?: number;
  restock: boolean;
  reason?: string;
}

export interface CancelOrderPayload {
  restock?: boolean;
  reason?: string;
}

export interface OrderPatchPayload {
  note?: string;
  tags?: string[];
  customer?: Partial<OrderCustomer>;
}

export interface ShippingZone {
  name: string;
  provinces: string[];
  flatRate: number;
  perKg: number;
  includedKg: number;
  freeOver: number | null;
}

export interface StorePaymentsSettings {
  cod: {
    enabled: boolean;
  };
  bankTransfer: {
    enabled: boolean;
    bankCode: string;
    accountNumber: string;
    accountName: string;
    note: string;
  };
}

export interface StoreSettings {
  taxRate: number;
  taxesIncluded: boolean;
  shipping: {
    flatRate: number;
    perKg?: number;
    includedKg?: number;
    freeOver: number | null;
    zones?: ShippingZone[];
  };
  payments?: StorePaymentsSettings;
}

export interface StorePasswordStatus {
  enabled: boolean;
}

export interface UpdateStorePasswordPayload {
  enabled: boolean;
  password?: string;
}

export interface ContentPage {
  _id: string;
  storeId?: string;
  title: string;
  handle: string;
  body: string;
  published: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ContentPagePayload {
  title: string;
  handle: string;
  body: string;
  published: boolean;
}

export interface MenuItem {
  label: string;
  url: string;
}

export interface StoreMenus {
  header: MenuItem[];
  footer: MenuItem[];
}

export interface AnalyticsDayPoint {
  date: string;
  orders: number;
  revenue: number;
}

export interface AnalyticsTopProduct {
  productId: string;
  title: string;
  qty: number;
  revenue: number;
}

export interface AnalyticsResponse {
  days: number;
  totals: {
    orders: number;
    cancelled: number;
    revenue: number;
    collected: number;
    refunded: number;
    averageOrder: number;
  };
  byDay: AnalyticsDayPoint[];
  topProducts: AnalyticsTopProduct[];
  abandonedCheckouts: {
    total: number;
    recovered: number;
    open: number;
    recoveryRate: number;
  };
}

export interface Customer {
  _id: string;
  storeId?: string;
  name?: string;
  email: string;
}

export interface AuthLoginSuccessResponse {
  token: string;
  stores?: StoreSummary[];
  twoFactorRequired?: false;
}

export interface AuthLoginTwoFactorResponse {
  twoFactorRequired: true;
  challenge: string;
}

export type AuthLoginResponse =
  | AuthLoginSuccessResponse
  | AuthLoginTwoFactorResponse;

export interface TwoFactorVerifyPayload {
  challenge: string;
  code?: string;
  recoveryCode?: string;
}

export interface TwoFactorSetupResponse {
  secret: string;
  otpauthUrl: string;
}

export interface TwoFactorEnableResponse {
  enabled: boolean;
  recoveryCodes: string[];
}

export interface TwoFactorReauthPayload {
  password: string;
  code?: string;
  recoveryCode?: string;
}

export interface PageResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface AuthRegisterResponse {
  token: string;
  store: Store;
}

export interface StoredUserInfo {
  email?: string;
  name?: string;
  storeName?: string;
}

export type UserRole = "owner" | "admin" | "staff";

export type StaffPermission =
  | "products"
  | "orders"
  | "customers"
  | "discounts"
  | "theme"
  | "settings";

export interface StoreSummary {
  _id: string;
  name: string;
  slug: string;
}

export interface PlanLimits {
  stores: number;
  staff: number;
  products: number;
}

export type PlanKey = "trial" | "basic" | "pro" | "business";

export interface PlanInfo {
  name: string;
  priceMonthlyUsd: number;
  limits: PlanLimits;
  transactionFeePct: number;
  trialDays?: number;
}

export interface SubscriptionInfo {
  _id?: string;
  orgId?: string;
  planKey: PlanKey | string;
  status: "trialing" | "active" | "past_due" | "canceled" | string;
  trialEndsAt?: string;
  currentPeriodEnd?: string;
}

export type PlatformPlanKey = "free" | "trial" | "basic" | "pro" | "business";
export type PlatformSubscriptionStatus =
  | "active"
  | "trialing"
  | "past_due"
  | "canceled";

export interface MeResponse {
  user: {
    _id?: string;
    email: string;
    name?: string;
  } | null;
  org: {
    _id: string;
    name: string;
    ownerId?: string;
  } | null;
  role: UserRole;
  permissions: StaffPermission[];
  storeId: string;
  stores: StoreSummary[];
  subscription: SubscriptionInfo | null;
  plan: PlanInfo;
  active: boolean;
  /** false = nền tảng đang miễn phí, ẩn mọi thứ liên quan thanh toán */
  billingEnabled?: boolean;
  /** true = quản trị nền tảng (chủ Shoptify) */
  platformAdmin?: boolean;
  /** true = tài khoản đã bật xác thực 2 lớp */
  twoFactorEnabled?: boolean;
  /** true = tổ chức bắt buộc mọi thành viên bật 2FA */
  require2fa?: boolean;
}

export interface SwitchStoreResponse {
  token: string;
}

export interface CreateStoreResponse {
  store: Store;
  token: string;
}

export interface BillingResponse {
  subscription: SubscriptionInfo | null;
  plan: PlanInfo;
  plans: Record<PlanKey, PlanInfo>;
  active: boolean;
  usage: {
    stores: number;
    staff: number;
    products: number;
  };
}

export interface BillingSubscribeResponse {
  url?: string;
  activated?: boolean;
}

export interface StaffMember {
  _id: string;
  role: UserRole;
  storeIds: string[];
  permissions: StaffPermission[];
  email?: string;
  name?: string;
}

export interface StaffInvite {
  _id: string;
  email: string;
  role: "admin" | "staff" | string;
  storeIds: string[];
  permissions: StaffPermission[];
  expiresAt: string;
}

export interface StaffListResponse {
  members: StaffMember[];
  invites: StaffInvite[];
}

export interface InviteStaffPayload {
  email: string;
  role: "admin" | "staff";
  storeIds: string[];
  permissions: StaffPermission[];
}

export interface InviteStaffResponse {
  inviteToken: string;
  expiresInDays: number;
}

export interface UpdateStaffPayload {
  role: "admin" | "staff";
  storeIds: string[];
  permissions: StaffPermission[];
}

export interface AcceptInvitePayload {
  token: string;
  password?: string;
  name?: string;
}

export interface AcceptInviteResponse {
  token: string;
  stores: StoreSummary[];
}

export interface ForgotPasswordPayload {
  email: string;
}

export interface ResetPasswordPayload {
  token: string;
  password: string;
}

export interface ChangePasswordPayload {
  oldPassword: string;
  newPassword: string;
}

export interface ChangePasswordResponse {
  token: string;
}

export interface AiColorPalette {
  primary?: string;
  accent?: string;
  bg?: string;
  surface?: string;
  text?: string;
}

export interface AiSpec {
  theme: {
    colors: AiColorPalette;
    hero: {
      title: string;
      subtitle?: string;
    };
  };
  collections: Array<{ title: string }>;
  products: Array<{
    title: string;
    description?: string;
    collection: string;
    tags?: string[];
    variants: Array<{
      title: string;
      sku?: string;
      price: number;
      inventoryQty: number | null;
    }>;
  }>;
}

export interface AiDraft {
  _id: string;
  storeId?: string;
  brief: string;
  spec: AiSpec;
  status: "preview" | "applied" | string;
  createdAt?: string;
}

export interface AiApplyResponse {
  applied: boolean;
  collections: number;
  products: number;
  published: boolean;
}

export interface UploadResponse {
  id: string;
  url: string;
  contentType: string;
  size: number;
}

export interface LineItemDraft {
  _id?: string;
  productId: string;
  variantId?: string;
  qty: number;
  price?: number | null;
}

export type DraftOrderStatus = "open" | "completing" | "completed";

export interface DraftOrder {
  _id: string;
  storeId?: string;
  items: LineItemDraft[];
  customer?: OrderCustomer;
  note?: string;
  discountCode?: string;
  status: DraftOrderStatus | string;
  orderId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface DraftOrderPayload {
  items: Array<{
    productId: string;
    variantId?: string;
    qty: number;
    price?: number;
  }>;
  customer?: OrderCustomer;
  note?: string;
  discountCode?: string;
}

export interface AbandonedCheckout {
  _id: string;
  storeId?: string;
  token?: string;
  email: string;
  items: LineItemDraft[];
  customer?: OrderCustomer;
  recoveredOrderId?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface PlatformSubscriptionCount {
  plan: string;
  status: string;
  count: number;
}

export interface PlatformSignupPoint {
  date: string;
  organizations: number;
}

export interface PlatformTopStore {
  storeId: string;
  name?: string;
  slug?: string;
  revenue: number;
  orders: number;
}

export interface PlatformStatsResponse {
  totals: {
    organizations: number;
    stores: number;
    users: number;
    orders: number;
    gmv: number;
  };
  last30d: {
    orders: number;
    gmv: number;
  };
  subscriptions: PlatformSubscriptionCount[];
  signupsByDay: PlatformSignupPoint[];
  topStores: PlatformTopStore[];
}

export interface PlatformOrgSummary {
  _id: string;
  name: string;
  createdAt: string;
  suspendedAt: string | null;
  suspendReason: string | null;
  owner: {
    email?: string;
    name?: string;
  } | null;
  memberCount: number;
  stores: StoreSummary[];
  subscription: SubscriptionInfo | null;
}

export interface PlatformOrgsResponse {
  items: PlatformOrgSummary[];
  total: number;
  page: number;
  limit: number;
}

export interface PlatformOrgMember {
  role: UserRole | string;
  email?: string;
}

export interface PlatformOrgDetail extends PlatformOrgSummary {
  members: PlatformOrgMember[];
  last30d: {
    revenue: number;
    orders: number;
  };
}

export interface PlatformSetSubscriptionPayload {
  planKey: PlatformPlanKey;
  status: PlatformSubscriptionStatus;
  trialEndsAt?: string;
  currentPeriodEnd?: string;
}

export type PlatformAuditAction = "suspend" | "unsuspend" | "set-subscription";

export interface PlatformAuditItem {
  _id: string;
  adminId?: string;
  adminEmail: string;
  action: PlatformAuditAction | string;
  orgId: string;
  detail?: Record<string, unknown>;
  at: string;
}
