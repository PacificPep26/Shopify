import { Store, Product, Customer, Order, Discount, Subscription } from './models.js';
import { PLANS } from './plans.js';
import { notify } from './mail.js';
import { computeTotals, paymentInstructions } from './pricing.js';

// Tính giảm giá trên tạm tính (trước thuế). Trả {amount} hoặc {error}.
export function applyDiscount(d, subtotal) {
  if (!d || !d.active) return { error: 'Mã không hợp lệ' };
  if (d.usageLimit != null && d.usedCount >= d.usageLimit) return { error: 'Mã đã hết lượt dùng' };
  if (subtotal < d.minSubtotal) return { error: `Đơn tối thiểu ${d.minSubtotal}` };
  const raw = d.type === 'percentage' ? Math.round((subtotal * d.value) / 100) : d.value;
  return { amount: Math.min(raw, subtotal) };
}

// Tạo đơn thật từ giỏ: giá và kho lấy từ DB, trừ kho nguyên tử, áp mã, tính ship/thuế. Trả {status, body}.
// lineOverrides (chỉ dùng cho đơn nháp của chủ shop): { [index]: price } cho phép đặt giá riêng.
export async function placeOrder(store, { items = [], customer = {}, discountCode, source = 'storefront', checkoutToken, priceOverrides = {}, paymentMethod }) {
  if (!items.length || items.length > 50) return { status: 400, body: { error: 'giỏ hàng không hợp lệ' } };
  if (customer.email && !/^\S+@\S+\.\S+$/.test(customer.email)) return { status: 400, body: { error: 'email không hợp lệ' } };
  if (customer.phone && !/^[0-9+\s().-]{8,20}$/.test(customer.phone)) return { status: 400, body: { error: 'số điện thoại không hợp lệ' } };
  const enabled = [store.settings?.payments?.cod?.enabled !== false && 'cod', store.settings?.payments?.bankTransfer?.enabled && 'bank_transfer'].filter(Boolean);
  const method = paymentMethod || (source === 'draft' ? 'cod' : enabled[0] || 'cod');
  if (source !== 'draft' && !enabled.includes(method)) return { status: 400, body: { error: 'phương thức thanh toán không được hỗ trợ' } };
  const taken = []; // dòng đã trừ kho, để hoàn lại nếu bước sau thất bại
  const rollback = () => Promise.all(taken.map((t) => Product.updateOne({ _id: t.productId, 'variants._id': t.variantId }, { $inc: { 'variants.$.inventoryQty': t.qty } })));
  const fail = async (status, error) => { await rollback(); return { status, body: { error } }; };
  const lines = [];
  let weightKg = 0;
  for (const [idx, it] of items.entries()) {
    const qty = Math.max(1, Math.min(99, Math.floor(Number(it.qty)) || 1));
    const p = await Product.findOne({ _id: it.productId, storeId: store._id, status: 'active' });
    if (!p) return fail(400, 'sản phẩm không tồn tại');
    const v = p.variants.length ? p.variants.id(it.variantId) : null;
    if (p.variants.length && !v) return fail(400, 'cần chọn biến thể');
    if (v && v.inventoryQty != null) {
      // Cho bán vượt kho thì trừ không điều kiện; không thì chỉ trừ khi còn đủ.
      const cond = v.allowOversell ? { _id: v._id } : { _id: v._id, inventoryQty: { $gte: qty } };
      const r = await Product.updateOne({ _id: p._id, storeId: store._id, variants: { $elemMatch: cond } }, { $inc: { 'variants.$.inventoryQty': -qty } });
      if (!r.modifiedCount) return fail(409, `${p.title} đã hết hàng`);
      taken.push({ productId: p._id, variantId: v._id, qty });
    }
    const price = priceOverrides[idx] != null && priceOverrides[idx] >= 0 ? Number(priceOverrides[idx]) : v ? v.price : p.price;
    weightKg += (v?.weight || 0) * qty;
    lines.push({ productId: p._id, variantId: v?._id, variantTitle: v?.title, title: p.title, price, qty });
  }
  const subtotal = lines.reduce((a, l) => a + l.price * l.qty, 0);
  let discountTotal = 0, code;
  if (discountCode) {
    const d = await Discount.findOne({ storeId: store._id, code: String(discountCode).toUpperCase() });
    const r = applyDiscount(d, subtotal);
    if (r.error) return fail(400, r.error);
    const used = await Discount.updateOne({ _id: d._id, $or: [{ usageLimit: null }, { $expr: { $lt: ['$usedCount', '$usageLimit'] } }] }, { $inc: { usedCount: 1 } });
    if (!used.modifiedCount) return fail(400, 'Mã đã hết lượt dùng');
    discountTotal = r.amount; code = d.code;
  }
  if (customer.email) await Customer.updateOne({ storeId: store._id, email: customer.email }, { name: customer.name }, { upsert: true });
  const { nextOrderNumber } = await Store.findByIdAndUpdate(store._id, { $inc: { nextOrderNumber: 1 } });
  const t = computeTotals(store.settings, { subtotal, discountTotal, weightKg, province: customer.province });
  if (t.error) return fail(400, t.error);
  const { shippingTotal, taxTotal, total } = t;
  const sub = await Subscription.findOne({ orgId: store.orgId }); // ghi nhận phí nền tảng theo gói (chưa thu, thu khi có Stripe Connect)
  const platformFee = Math.round(total * (PLANS[sub?.planKey]?.transactionFeePct || 0));
  const order = await Order.create({ storeId: store._id, platformFee, number: nextOrderNumber, items: lines, subtotal, discountCode: code, discountTotal, shippingTotal, taxTotal, total, customer, payment: { method }, events: [{ type: 'created', message: source === 'draft' ? 'Tạo từ đơn nháp' : `Khách đặt hàng (${method === 'bank_transfer' ? 'chuyển khoản' : 'COD'})` }] });
  if (method === 'bank_transfer') { order.payment.reference = `DH${order.number}`; await order.save(); }
  notify('order_confirmation', { store, order });
  const instructions = paymentInstructions(store.settings, order);
  return { status: 201, body: instructions ? { ...order.toJSON(), paymentInstructions: instructions } : order };
}
