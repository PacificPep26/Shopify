import type {
  AbandonedCheckout,
  AcceptInvitePayload,
  AcceptInviteResponse,
  AiApplyResponse,
  AiDraft,
  AnalyticsResponse,
  AuthLoginResponse,
  AuthRegisterResponse,
  BillingResponse,
  BillingSubscribeResponse,
  CancelOrderPayload,
  ChangePasswordPayload,
  ChangePasswordResponse,
  Collection,
  CollectionPayload,
  ContentPage,
  ContentPagePayload,
  CreateFulfillmentPayload,
  CreateRefundPayload,
  CreateStoreResponse,
  Customer,
  Discount,
  DiscountPayload,
  DraftOrder,
  DraftOrderPayload,
  ForgotPasswordPayload,
  InviteStaffPayload,
  InviteStaffResponse,
  MeResponse,
  Order,
  OrderPatchPayload,
  PageResult,
  PlatformAuditItem,
  PlatformOrgDetail,
  PlatformOrgsResponse,
  PlatformSetSubscriptionPayload,
  PlatformStatsResponse,
  Product,
  ProductPayload,
  ResetPasswordPayload,
  StaffListResponse,
  StaffMember,
  StoreMenus,
  StorePasswordStatus,
  StoreSettings,
  StoreTheme,
  SubscriptionInfo,
  SwitchStoreResponse,
  TwoFactorEnableResponse,
  TwoFactorReauthPayload,
  TwoFactorSetupResponse,
  TwoFactorVerifyPayload,
  UpdateStaffPayload,
  UpdateStorePasswordPayload,
  UploadResponse,
} from "../types";
import { clearAuth, getToken } from "./auth";

export class ApiError extends Error {
  status: number;
  suspended?: boolean;
  twoFactorSetupRequired?: boolean;

  constructor(
    status: number,
    message: string,
    options?: { suspended?: boolean; twoFactorSetupRequired?: boolean }
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.suspended = options?.suspended;
    this.twoFactorSetupRequired = options?.twoFactorSetupRequired;
  }
}

let onUnauthorizedHandler: (() => void) | null = null;
let onPaymentRequiredHandler: ((message: string) => void) | null = null;
let onSuspendedHandler: ((message: string) => void) | null = null;
let onTwoFactorRequiredHandler: ((message: string) => void) | null = null;

export function registerUnauthorizedHandler(handler: () => void): () => void {
  onUnauthorizedHandler = handler;
  return () => {
    if (onUnauthorizedHandler === handler) {
      onUnauthorizedHandler = null;
    }
  };
}

export function registerPaymentRequiredHandler(
  handler: (message: string) => void
): () => void {
  onPaymentRequiredHandler = handler;
  return () => {
    if (onPaymentRequiredHandler === handler) {
      onPaymentRequiredHandler = null;
    }
  };
}

export function registerSuspendedHandler(
  handler: (message: string) => void
): () => void {
  onSuspendedHandler = handler;
  return () => {
    if (onSuspendedHandler === handler) {
      onSuspendedHandler = null;
    }
  };
}

export function registerTwoFactorRequiredHandler(
  handler: (message: string) => void
): () => void {
  onTwoFactorRequiredHandler = handler;
  return () => {
    if (onTwoFactorRequiredHandler === handler) {
      onTwoFactorRequiredHandler = null;
    }
  };
}

function translateApiError(rawError: string | undefined, status: number): string {
  switch (rawError) {
    case "missing fields":
      return "Vui lòng điền đầy đủ thông tin bắt buộc.";
    case "email exists":
      return "Email này đã được sử dụng.";
    case "bad credentials":
      return "Email hoặc mật khẩu không chính xác.";
    case "unauthorized":
      return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
    case "server error":
      return "Lỗi máy chủ. Vui lòng thử lại sau.";
    default:
      if (rawError) return rawError;
      if (status === 404) return "Không tìm thấy dữ liệu yêu cầu.";
      if (status === 401) return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
      if (status === 402)
        return "Gói dịch vụ đã hết hạn hoặc vượt giới hạn, vui lòng nâng cấp.";
      if (status === 403) return "Bạn không có quyền thực hiện thao tác này.";
      if (status === 409) return "Dữ liệu vừa thay đổi, vui lòng tải lại.";
      if (status === 413) return "Tệp tải lên vượt quá dung lượng cho phép (tối đa 2MB).";
      if (status === 415) return "Định dạng ảnh không được hỗ trợ (chỉ nhận PNG, JPEG, WEBP).";
      if (status === 400) return "Dữ liệu gửi lên không hợp lệ.";
      if (status >= 500) return "Máy chủ đang gặp sự cố. Vui lòng thử lại sau.";
      return "Không thể kết nối đến máy chủ.";
  }
}

function isPublicAuthPath(path: string): boolean {
  return (
    path.startsWith("/auth/login") ||
    path.startsWith("/auth/2fa/verify") ||
    path.startsWith("/auth/register") ||
    path.startsWith("/auth/accept-invite") ||
    path.startsWith("/auth/forgot") ||
    path.startsWith("/auth/reset")
  );
}

function isTwoFactorReauthPath(path: string): boolean {
  return (
    path.startsWith("/auth/2fa/disable") ||
    path.startsWith("/auth/2fa/recovery-codes")
  );
}

function triggerUnauthorized(): never {
  clearAuth();
  if (onUnauthorizedHandler) {
    onUnauthorizedHandler();
  } else if (typeof window !== "undefined") {
    window.location.replace("/login");
  }
  throw new ApiError(401, translateApiError("unauthorized", 401));
}

async function handleApiResponse<T>(
  response: Response,
  path: string
): Promise<T> {
  if (response.status === 401 && !isPublicAuthPath(path) && !isTwoFactorReauthPath(path)) {
    triggerUnauthorized();
  }

  if (!response.ok) {
    let rawError: string | undefined;
    let suspended = false;
    let twoFactorSetupRequired = false;
    try {
      const payload = (await response.json()) as {
        error?: string;
        suspended?: boolean;
        twoFactorSetupRequired?: boolean;
      };
      rawError = payload?.error;
      suspended = payload?.suspended === true;
      twoFactorSetupRequired = payload?.twoFactorSetupRequired === true;
    } catch {
      rawError = undefined;
    }

    if (response.status === 401 && isTwoFactorReauthPath(path) && (!rawError || rawError === "unauthorized")) {
      triggerUnauthorized();
    }

    const message = translateApiError(rawError, response.status);
    if (response.status === 402) {
      onPaymentRequiredHandler?.(message);
    }
    if (response.status === 403 && suspended) {
      onSuspendedHandler?.(message);
    }
    if (response.status === 403 && twoFactorSetupRequired) {
      onTwoFactorRequiredHandler?.(message);
    }
    throw new ApiError(response.status, message, {
      suspended,
      twoFactorSetupRequired,
    });
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

async function performApiFetch(
  path: string,
  init: RequestInit = {}
): Promise<Response> {
  const token = getToken();
  const headers = new Headers(init.headers);

  if (init.body != null && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  return fetch(`/api${path}`, {
    ...init,
    headers,
  });
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const response = await performApiFetch(path, init);
  return handleApiResponse<T>(response, path);
}

export async function apiFetchPage<T>(
  path: string,
  params: { page?: number; limit?: number } = {}
): Promise<PageResult<T>> {
  const query = new URLSearchParams();
  if (params.page) query.set("page", String(params.page));
  if (params.limit) query.set("limit", String(params.limit));
  const qs = query.toString();
  const fullPath = `${path}${qs ? `?${qs}` : ""}`;
  const response = await performApiFetch(fullPath);
  const items = await handleApiResponse<T[]>(response, fullPath);
  const rawTotal = response.headers.get("X-Total-Count");
  const parsedTotal = rawTotal != null ? Number(rawTotal) : NaN;
  const total = Number.isFinite(parsedTotal) ? parsedTotal : items.length;
  const parsedPage = Number(response.headers.get("X-Page"));
  const parsedLimit = Number(response.headers.get("X-Limit"));
  return {
    items,
    total,
    page: Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : params.page ?? 1,
    limit: Number.isFinite(parsedLimit) && parsedLimit > 0 ? parsedLimit : params.limit ?? items.length,
  };
}

export async function apiUploadImage(file: File): Promise<UploadResponse> {
  const token = getToken();
  const headers = new Headers();
  headers.set("Content-Type", file.type || "application/octet-stream");
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch("/api/uploads", {
    method: "POST",
    headers,
    body: file,
  });

  return handleApiResponse<UploadResponse>(response, "/uploads");
}

export const api = {
  login: (body: { email: string; password: string }) =>
    apiFetch<AuthLoginResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  register: (body: {
    email: string;
    password: string;
    storeName: string;
    name?: string;
  }) =>
    apiFetch<AuthRegisterResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  acceptInvite: (body: AcceptInvitePayload) =>
    apiFetch<AcceptInviteResponse>("/auth/accept-invite", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  forgotPassword: (body: ForgotPasswordPayload) =>
    apiFetch<{ ok: boolean }>("/auth/forgot", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  resetPassword: (body: ResetPasswordPayload) =>
    apiFetch<{ ok: boolean }>("/auth/reset", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  changePassword: (body: ChangePasswordPayload) =>
    apiFetch<ChangePasswordResponse>("/auth/change-password", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  verifyTwoFactor: (body: TwoFactorVerifyPayload) =>
    apiFetch<AuthLoginResponse>("/auth/2fa/verify", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  setupTwoFactor: () =>
    apiFetch<TwoFactorSetupResponse>("/auth/2fa/setup", {
      method: "POST",
    }),

  enableTwoFactor: (code: string) =>
    apiFetch<TwoFactorEnableResponse>("/auth/2fa/enable", {
      method: "POST",
      body: JSON.stringify({ code }),
    }),

  disableTwoFactor: (body: TwoFactorReauthPayload) =>
    apiFetch<{ enabled: boolean }>("/auth/2fa/disable", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  regenerateRecoveryCodes: (body: TwoFactorReauthPayload) =>
    apiFetch<{ recoveryCodes: string[] }>("/auth/2fa/recovery-codes", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  logoutAll: () =>
    apiFetch<void>("/auth/logout-all", {
      method: "POST",
    }),

  updateOrgTwoFactorPolicy: (required: boolean) =>
    apiFetch<{ require2fa: boolean }>("/org/2fa-policy", {
      method: "PUT",
      body: JSON.stringify({ required }),
    }),

  getMe: () => apiFetch<MeResponse>("/me"),

  switchStore: (storeId: string) =>
    apiFetch<SwitchStoreResponse>("/auth/switch-store", {
      method: "POST",
      body: JSON.stringify({ storeId }),
    }),

  createStore: (name: string) =>
    apiFetch<CreateStoreResponse>("/stores", {
      method: "POST",
      body: JSON.stringify({ name }),
    }),

  getBilling: () => apiFetch<BillingResponse>("/billing"),

  subscribeBilling: (planKey: "basic" | "pro" | "business") =>
    apiFetch<BillingSubscribeResponse>("/billing/subscribe", {
      method: "POST",
      body: JSON.stringify({ planKey }),
    }),

  getStaff: () => apiFetch<StaffListResponse>("/staff"),

  inviteStaff: (body: InviteStaffPayload) =>
    apiFetch<InviteStaffResponse>("/staff/invite", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  updateStaff: (id: string, body: UpdateStaffPayload) =>
    apiFetch<StaffMember>(`/staff/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),

  deleteStaff: (id: string) =>
    apiFetch<void>(`/staff/${id}`, {
      method: "DELETE",
    }),

  generateAiStore: (brief: string) =>
    apiFetch<AiDraft>("/ai/generate-store", {
      method: "POST",
      body: JSON.stringify({ brief }),
    }),

  getAiDraft: (id: string) => apiFetch<AiDraft>(`/ai/drafts/${id}`),

  applyAiDraft: (id: string, body?: { publish?: boolean }) =>
    apiFetch<AiApplyResponse>(`/ai/drafts/${id}/apply`, {
      method: "POST",
      body: JSON.stringify(body ?? {}),
    }),

  uploadImage: apiUploadImage,

  getProducts: () => apiFetch<Product[]>("/products"),
  getProductsPage: (params?: { page?: number; limit?: number }) =>
    apiFetchPage<Product>("/products", params),
  getProduct: (id: string) => apiFetch<Product>(`/products/${id}`),
  createProduct: (body: ProductPayload) =>
    apiFetch<Product>("/products", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateProduct: (id: string, body: Partial<ProductPayload>) =>
    apiFetch<Product>(`/products/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  deleteProduct: (id: string) =>
    apiFetch<void>(`/products/${id}`, {
      method: "DELETE",
    }),

  getCollections: () => apiFetch<Collection[]>("/collections"),
  getCollectionsPage: (params?: { page?: number; limit?: number }) =>
    apiFetchPage<Collection>("/collections", params),
  getCollection: (id: string) => apiFetch<Collection>(`/collections/${id}`),
  createCollection: (body: CollectionPayload) =>
    apiFetch<Collection>("/collections", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateCollection: (id: string, body: CollectionPayload) =>
    apiFetch<Collection>(`/collections/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  deleteCollection: (id: string) =>
    apiFetch<void>(`/collections/${id}`, {
      method: "DELETE",
    }),

  getDiscounts: () => apiFetch<Discount[]>("/discounts"),
  getDiscountsPage: (params?: { page?: number; limit?: number }) =>
    apiFetchPage<Discount>("/discounts", params),
  getDiscount: (id: string) => apiFetch<Discount>(`/discounts/${id}`),
  createDiscount: (body: DiscountPayload) =>
    apiFetch<Discount>("/discounts", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateDiscount: (id: string, body: Partial<DiscountPayload>) =>
    apiFetch<Discount>(`/discounts/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  deleteDiscount: (id: string) =>
    apiFetch<void>(`/discounts/${id}`, {
      method: "DELETE",
    }),

  getOrders: () => apiFetch<Order[]>("/orders"),
  getOrdersPage: (params?: { page?: number; limit?: number }) =>
    apiFetchPage<Order>("/orders", params),
  getOrder: (id: string) => apiFetch<Order>(`/orders/${id}`),
  markOrderPaid: (id: string) =>
    apiFetch<Order>(`/orders/${id}/mark-paid`, {
      method: "POST",
    }),
  createFulfillment: (id: string, body: CreateFulfillmentPayload) =>
    apiFetch<Order>(`/orders/${id}/fulfillments`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  createRefund: (id: string, body: CreateRefundPayload) =>
    apiFetch<Order>(`/orders/${id}/refunds`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  cancelOrder: (id: string, body?: CancelOrderPayload) =>
    apiFetch<Order>(`/orders/${id}/cancel`, {
      method: "POST",
      body: body ? JSON.stringify(body) : undefined,
    }),
  closeOrder: (id: string) =>
    apiFetch<Order>(`/orders/${id}/close`, {
      method: "POST",
    }),
  openOrder: (id: string) =>
    apiFetch<Order>(`/orders/${id}/open`, {
      method: "POST",
    }),
  addOrderComment: (id: string, message: string) =>
    apiFetch<Order>(`/orders/${id}/comments`, {
      method: "POST",
      body: JSON.stringify({ message }),
    }),
  patchOrder: (id: string, body: OrderPatchPayload) =>
    apiFetch<Order>(`/orders/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  getCustomers: () => apiFetch<Customer[]>("/customers"),
  getCustomersPage: (params?: { page?: number; limit?: number }) =>
    apiFetchPage<Customer>("/customers", params),

  getDraftOrders: () => apiFetch<DraftOrder[]>("/draft-orders"),
  getDraftOrdersPage: (params?: { page?: number; limit?: number }) =>
    apiFetchPage<DraftOrder>("/draft-orders", params),
  getDraftOrder: (id: string) => apiFetch<DraftOrder>(`/draft-orders/${id}`),
  createDraftOrder: (body: DraftOrderPayload) =>
    apiFetch<DraftOrder>("/draft-orders", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateDraftOrder: (id: string, body: DraftOrderPayload) =>
    apiFetch<DraftOrder>(`/draft-orders/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  deleteDraftOrder: (id: string) =>
    apiFetch<void>(`/draft-orders/${id}`, {
      method: "DELETE",
    }),
  completeDraftOrder: (id: string, body?: { paid?: boolean }) =>
    apiFetch<Order>(`/draft-orders/${id}/complete`, {
      method: "POST",
      body: JSON.stringify(body ?? {}),
    }),

  getAbandonedCheckouts: () =>
    apiFetch<AbandonedCheckout[]>("/abandoned-checkouts"),
  getAbandonedCheckoutsPage: (params?: { page?: number; limit?: number }) =>
    apiFetchPage<AbandonedCheckout>("/abandoned-checkouts", params),

  getSettings: () => apiFetch<StoreSettings>("/settings"),
  updateSettings: (body: StoreSettings) =>
    apiFetch<StoreSettings>("/settings", {
      method: "PUT",
      body: JSON.stringify(body),
    }),

  getStorePassword: () => apiFetch<StorePasswordStatus>("/store-password"),
  updateStorePassword: (body: UpdateStorePasswordPayload) =>
    apiFetch<StorePasswordStatus>("/store-password", {
      method: "PUT",
      body: JSON.stringify(body),
    }),

  getPages: () => apiFetch<ContentPage[]>("/pages"),
  getPagesPage: (params?: { page?: number; limit?: number }) =>
    apiFetchPage<ContentPage>("/pages", params),
  getPage: (id: string) => apiFetch<ContentPage>(`/pages/${id}`),
  createPage: (body: ContentPagePayload) =>
    apiFetch<ContentPage>("/pages", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updatePage: (id: string, body: ContentPagePayload) =>
    apiFetch<ContentPage>(`/pages/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  deletePage: (id: string) =>
    apiFetch<void>(`/pages/${id}`, {
      method: "DELETE",
    }),

  getMenus: () => apiFetch<StoreMenus>("/menus"),
  updateMenus: (body: StoreMenus) =>
    apiFetch<StoreMenus>("/menus", {
      method: "PUT",
      body: JSON.stringify(body),
    }),

  getAnalytics: (days = 30) =>
    apiFetch<AnalyticsResponse>(`/analytics?days=${days}`),

  getTheme: () => apiFetch<StoreTheme>("/theme"),
  updateTheme: (body: StoreTheme) =>
    apiFetch<StoreTheme>("/theme", {
      method: "PUT",
      body: JSON.stringify(body),
    }),

  getPlatformStats: () => apiFetch<PlatformStatsResponse>("/platform/stats"),

  getPlatformOrgs: (params?: {
    q?: string;
    page?: number;
    limit?: number;
    suspended?: boolean;
  }) => {
    const query = new URLSearchParams();
    if (params?.q?.trim()) query.set("q", params.q.trim());
    if (params?.page) query.set("page", String(params.page));
    if (params?.limit) query.set("limit", String(params.limit));
    if (params?.suspended) query.set("suspended", "1");
    const qs = query.toString();
    return apiFetch<PlatformOrgsResponse>(
      `/platform/orgs${qs ? `?${qs}` : ""}`
    );
  },

  getPlatformOrg: (id: string) =>
    apiFetch<PlatformOrgDetail>(`/platform/orgs/${id}`),

  suspendPlatformOrg: (id: string, reason: string) =>
    apiFetch<{ suspendedAt: string }>(`/platform/orgs/${id}/suspend`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),

  unsuspendPlatformOrg: (id: string) =>
    apiFetch<{ suspendedAt: null }>(`/platform/orgs/${id}/unsuspend`, {
      method: "POST",
    }),

  setPlatformOrgSubscription: (
    id: string,
    body: PlatformSetSubscriptionPayload
  ) =>
    apiFetch<SubscriptionInfo>(`/platform/orgs/${id}/subscription`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),

  getPlatformAudit: (params?: { orgId?: string; limit?: number }) => {
    const query = new URLSearchParams();
    if (params?.orgId?.trim()) query.set("orgId", params.orgId.trim());
    if (params?.limit) query.set("limit", String(params.limit));
    const qs = query.toString();
    return apiFetch<PlatformAuditItem[]>(
      `/platform/audit${qs ? `?${qs}` : ""}`
    );
  },
};
