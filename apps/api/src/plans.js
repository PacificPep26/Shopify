// Gói thuê bao. Giá là GIÁ TẠM, chủ sản phẩm quyết định trước khi bán thật; Stripe price id đặt qua biến môi trường.
export const PLANS = {
  free: { name: 'Miễn phí', priceMonthlyUsd: 0, limits: { stores: 3, staff: 5, products: 5000 }, transactionFeePct: 0 }, // dùng khi chưa bật thu phí
  trial: { name: 'Dùng thử', priceMonthlyUsd: 0, limits: { stores: 1, staff: 2, products: 50 }, transactionFeePct: 0, trialDays: 14 },
  basic: { name: 'Cơ bản', priceMonthlyUsd: 19, limits: { stores: 1, staff: 2, products: 1000 }, transactionFeePct: 0.02, stripePriceEnv: 'STRIPE_PRICE_BASIC' },
  pro: { name: 'Chuyên nghiệp', priceMonthlyUsd: 79, limits: { stores: 5, staff: 15, products: 50000 }, transactionFeePct: 0.01, stripePriceEnv: 'STRIPE_PRICE_PRO' },
  business: { name: 'Doanh nghiệp', priceMonthlyUsd: 299, limits: { stores: 50, staff: 100, products: 1e6 }, transactionFeePct: 0.005, stripePriceEnv: 'STRIPE_PRICE_BUSINESS' },
};
export const STAFF_PERMISSIONS = ['products', 'orders', 'customers', 'discounts', 'theme', 'settings'];
// Thư mục API -> quyền cần có. Không có trong bảng = chỉ owner/admin.
export const ROUTE_PERMISSION = { products: 'products', collections: 'products', uploads: 'products', orders: 'orders', 'draft-orders': 'orders', 'abandoned-checkouts': 'orders', customers: 'customers', pages: 'theme', menus: 'theme', 'store-password': 'settings', analytics: 'orders', discounts: 'discounts', theme: 'theme', settings: 'settings' };

// Tạm thời miễn phí: chỉ thu phí/khóa khi BILLING_ENABLED=1.
export const billingEnabled = () => process.env.BILLING_ENABLED === '1';
export const isActive = (sub, now = new Date()) => !billingEnabled() || !!sub && (sub.status === 'active' || (sub.status === 'trialing' && sub.trialEndsAt > now));

// Mật khẩu phải là chuỗi 8-200 ký tự (giới hạn trên chặn băm quá dài; không nhận object/mảng từ JSON).
export const okPassword = (p) => typeof p === 'string' && p.length >= 8 && p.length <= 200;
