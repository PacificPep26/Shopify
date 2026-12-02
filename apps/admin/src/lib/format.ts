import type { BadgeTone } from "@shoptify/ui";
import type { Order, Product } from "../types";

const vndFormatter = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

const dateTimeFormatter = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short",
  timeStyle: "short",
});

export function formatVnd(amount: number | null | undefined): string {
  const safe = typeof amount === "number" && Number.isFinite(amount) ? amount : 0;
  return vndFormatter.format(safe);
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return dateTimeFormatter.format(date);
}

export function formatOrderCode(
  orderOrId: string | Pick<Order, "_id" | "number">
): string {
  if (typeof orderOrId === "string") {
    if (!orderOrId) return "#—";
    return `#${orderOrId.slice(-6).toUpperCase()}`;
  }
  if (typeof orderOrId.number === "number" && Number.isFinite(orderOrId.number)) {
    return `#${orderOrId.number}`;
  }
  if (!orderOrId._id) return "#—";
  return `#${orderOrId._id.slice(-6).toUpperCase()}`;
}

export function isOrderCancelled(
  order: Pick<Order, "cancelledAt" | "status">
): boolean {
  return Boolean(order.cancelledAt) || order.status === "cancelled";
}

export function isOrderClosed(order: Pick<Order, "closedAt">): boolean {
  return Boolean(order.closedAt);
}

export function getStatusLabel(status: string): {
  label: string;
  tone: BadgeTone;
} {
  switch (status) {
    case "active":
      return { label: "Đang bán", tone: "success" };
    case "draft":
      return { label: "Bản nháp", tone: "neutral" };
    case "pending":
      return { label: "Chờ xử lý", tone: "warning" };
    case "paid":
      return { label: "Đã thanh toán", tone: "success" };
    case "fulfilled":
    case "completed":
      return { label: "Đã giao", tone: "success" };
    case "open":
      return { label: "Đang mở", tone: "info" };
    case "completing":
      return { label: "Đang xử lý", tone: "warning" };
    case "cancelled":
      return { label: "Đã hủy", tone: "danger" };
    default:
      return { label: status || "Không rõ", tone: "neutral" };
  }
}

export function getDraftOrderStatusLabel(status?: string): {
  label: string;
  tone: BadgeTone;
} {
  switch (status ?? "open") {
    case "completed":
      return { label: "Đã tạo đơn", tone: "success" };
    case "completing":
      return { label: "Đang xử lý", tone: "warning" };
    case "open":
    default:
      return { label: "Đang mở", tone: "info" };
  }
}

export function getFinancialStatusLabel(status?: string): {
  label: string;
  tone: BadgeTone;
} {
  switch (status ?? "pending") {
    case "paid":
      return { label: "Đã thanh toán", tone: "success" };
    case "partially_refunded":
      return { label: "Hoàn một phần", tone: "warning" };
    case "refunded":
      return { label: "Đã hoàn tiền", tone: "neutral" };
    case "pending":
    default:
      return { label: "Chờ thanh toán", tone: "warning" };
  }
}

export function getFulfillmentStatusLabel(status?: string): {
  label: string;
  tone: BadgeTone;
} {
  switch (status ?? "unfulfilled") {
    case "fulfilled":
      return { label: "Đã giao", tone: "success" };
    case "partially_fulfilled":
      return { label: "Giao một phần", tone: "info" };
    case "unfulfilled":
    default:
      return { label: "Chưa giao", tone: "neutral" };
  }
}

export function getOrderEventMeta(type?: string): {
  label: string;
  tone: BadgeTone;
} {
  switch (type) {
    case "created":
      return { label: "Đặt hàng", tone: "info" };
    case "paid":
      return { label: "Thanh toán", tone: "success" };
    case "fulfilled":
      return { label: "Giao hàng", tone: "success" };
    case "refunded":
      return { label: "Hoàn tiền", tone: "warning" };
    case "cancelled":
      return { label: "Hủy đơn", tone: "danger" };
    case "closed":
      return { label: "Lưu trữ", tone: "neutral" };
    case "opened":
      return { label: "Mở lại", tone: "info" };
    case "comment":
      return { label: "Nội bộ", tone: "info" };
    default:
      return { label: type || "Sự kiện", tone: "neutral" };
  }
}

export interface ProductInventorySummary {
  variantCount: number;
  trackedCount: number;
  totalQty: number;
  outOfStockVariantCount: number;
  hasTracked: boolean;
  isAllOutOfStock: boolean;
  hasAnyOutOfStock: boolean;
}

export function getProductInventorySummary(
  product: Pick<Product, "variants">
): ProductInventorySummary {
  const variants = product.variants ?? [];
  const tracked = variants.filter(
    (v) => typeof v.inventoryQty === "number" && Number.isFinite(v.inventoryQty)
  );
  const totalQty = tracked.reduce((sum, v) => sum + (v.inventoryQty ?? 0), 0);
  const outOfStockVariantCount = tracked.filter(
    (v) => (v.inventoryQty ?? 0) <= 0
  ).length;
  const hasTracked = tracked.length > 0;

  return {
    variantCount: variants.length,
    trackedCount: tracked.length,
    totalQty,
    outOfStockVariantCount,
    hasTracked,
    isAllOutOfStock: hasTracked && totalQty <= 0,
    hasAnyOutOfStock: hasTracked && outOfStockVariantCount > 0,
  };
}

export function getErrorMessage(err: unknown): string {
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return "Đã xảy ra lỗi không mong muốn. Vui lòng thử lại.";
}
