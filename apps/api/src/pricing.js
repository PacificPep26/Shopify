// Tính phí vận chuyển và thuế ở server. Một nguồn duy nhất cho đặt hàng, báo giá và đơn nháp.
export const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();

// Chọn khu vực theo tỉnh/thành (không phân biệt hoa thường, dấu). Khu vực không khai báo tỉnh = mặc định (mọi nơi còn lại).
// Có khai báo khu vực mà không khớp và không có khu vực mặc định => không giao tới nơi đó.
export function shippingFor(shipping = {}, { base, weightKg = 0, province }) {
  const zones = shipping.zones || [];
  let rule = shipping, zoneName = null;
  if (zones.length) {
    const p = fold(province);
    const zone = (p && zones.find((z) => (z.provinces || []).some((x) => fold(x) === p))) || zones.find((z) => !(z.provinces || []).length);
    if (!zone) return { error: province ? `Chưa hỗ trợ giao hàng tới ${province}` : 'Hãy chọn tỉnh/thành để tính phí giao hàng' };
    rule = zone; zoneName = zone.name;
  }
  if (rule.freeOver != null && base >= rule.freeOver) return { amount: 0, zone: zoneName };
  const extraKg = Math.max(0, Math.ceil(weightKg - (rule.includedKg || 0)));
  return { amount: (rule.flatRate || 0) + (rule.perKg || 0) * extraKg, zone: zoneName };
}

// settings: Store.settings. Trả { shippingTotal, taxTotal, total, zone } hoặc { error }.
export function computeTotals(settings = {}, { subtotal, discountTotal = 0, weightKg = 0, province }) {
  const { taxRate = 0, taxesIncluded = false, shipping = {} } = settings;
  const base = subtotal - discountTotal;
  const ship = shippingFor(shipping, { base, weightKg, province });
  if (ship.error) return { error: ship.error };
  const taxTotal = Math.round(taxesIncluded ? base - base / (1 + taxRate) : base * taxRate); // giá đã gồm thuế thì chỉ tách ra, không cộng thêm
  return { shippingTotal: ship.amount, taxTotal, total: base + ship.amount + (taxesIncluded ? 0 : taxTotal), zone: ship.zone };
}

// Thông tin thanh toán chuyển khoản kèm mã VietQR (ảnh do dịch vụ img.vietqr.io tạo từ các tham số công khai, không gửi dữ liệu khách).
export function paymentInstructions(settings = {}, order) {
  if (order.payment?.method !== 'bank_transfer') return undefined;
  const b = settings.payments?.bankTransfer || {};
  const ref = order.payment.reference;
  return { method: 'bank_transfer', bankCode: b.bankCode, accountNumber: b.accountNumber, accountName: b.accountName, amount: order.total, reference: ref, note: b.note || '',
    qrUrl: `https://img.vietqr.io/image/${b.bankCode}-${b.accountNumber}-compact2.png?amount=${order.total}&addInfo=${encodeURIComponent(ref)}&accountName=${encodeURIComponent(b.accountName || '')}` };
}

// Kiểm và chuẩn hóa cài đặt cửa hàng. Trả { settings } hoặc { error }.
const num = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1e10;
export function validateSettings(body, current = {}) {
  const { taxRate, taxesIncluded, shipping = {} } = body;
  if (!(taxRate >= 0 && taxRate <= 1)) return { error: 'thuế suất phải từ 0 đến 1' };
  const rule = (r, label) => {
    if (!num(r.flatRate ?? 0) || !num(r.perKg ?? 0) || !num(r.includedKg ?? 0) || (r.freeOver != null && !num(r.freeOver))) return `phí vận chuyển ${label} không hợp lệ`;
  };
  let e = rule(shipping, 'mặc định'); if (e) return { error: e };
  const zones = [];
  if (shipping.zones != null) {
    if (!Array.isArray(shipping.zones) || shipping.zones.length > 20) return { error: 'tối đa 20 khu vực giao hàng' };
    for (const z of shipping.zones) {
      const name = String(z?.name || '').trim().slice(0, 60);
      if (!name) return { error: 'khu vực giao hàng cần có tên' };
      if (!Array.isArray(z.provinces ?? []) || (z.provinces || []).length > 63) return { error: `tỉnh/thành của "${name}" không hợp lệ` };
      e = rule(z, `"${name}"`); if (e) return { error: e };
      zones.push({ name, provinces: (z.provinces || []).map((p) => String(p).trim().slice(0, 40)).filter(Boolean), flatRate: z.flatRate ?? 0, perKg: z.perKg ?? 0, includedKg: z.includedKg ?? 0, freeOver: z.freeOver ?? null });
    }
  }
  const pay = body.payments ?? current.payments ?? { cod: { enabled: true }, bankTransfer: { enabled: false } };
  const cod = { enabled: pay.cod?.enabled !== false };
  const bt = pay.bankTransfer || {};
  const bankTransfer = { enabled: !!bt.enabled, bankCode: String(bt.bankCode || '').trim(), accountNumber: String(bt.accountNumber || '').trim(), accountName: String(bt.accountName || '').trim().slice(0, 60), note: String(bt.note || '').slice(0, 200) };
  if (bankTransfer.enabled && (!/^[A-Za-z0-9]{2,12}$/.test(bankTransfer.bankCode) || !/^\d{6,20}$/.test(bankTransfer.accountNumber) || !bankTransfer.accountName)) return { error: 'chuyển khoản cần mã ngân hàng, số tài khoản (6-20 số) và tên chủ tài khoản' };
  if (!cod.enabled && !bankTransfer.enabled) return { error: 'cần bật ít nhất một phương thức thanh toán' };
  return { settings: { taxRate, taxesIncluded: !!taxesIncluded, shipping: { flatRate: shipping.flatRate ?? 0, perKg: shipping.perKg ?? 0, includedKg: shipping.includedKg ?? 0, freeOver: shipping.freeOver ?? null, zones }, payments: { cod, bankTransfer } } };
}

// Phần cài đặt công khai cho storefront: không lộ số tài khoản trước khi khách đặt hàng.
export const publicSettings = (s = {}) => ({
  taxRate: s.taxRate ?? 0, taxesIncluded: !!s.taxesIncluded,
  payments: { cod: s.payments?.cod?.enabled !== false, bankTransfer: !!s.payments?.bankTransfer?.enabled },
  shipping: { freeOver: s.shipping?.freeOver ?? null, zones: (s.shipping?.zones || []).map((z) => ({ name: z.name, provinces: z.provinces, freeOver: z.freeOver ?? null })) },
});
