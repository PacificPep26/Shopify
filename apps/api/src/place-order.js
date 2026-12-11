import { Store, Product, Customer, Order, Discount, Subscription, IdempotencyClaim } from './models.js';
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
// Trả đơn đã có (chống đặt trùng) kèm hướng dẫn chuyển khoản nếu có.
const existingResponse = (store, order) => {
  const instructions = paymentInstructions(store.settings, order);
  return { status: 200, body: instructions ? { ...order.toJSON(), paymentInstructions: instructions } : order, duplicate: true };
};

// idempotencyKey: khách bấm đặt hàng hai lần hoặc mạng chập chờn gửi lại thì chỉ ra MỘT đơn (cùng khóa trả lại đơn cũ, không trừ kho lần nữa).
async function placeOrderOnce(store, { items = [], customer = {}, discountCode, source = 'storefront', checkoutToken, priceOverrides = {}, paymentMethod, idempotencyKey }) {
  if (!items.length || items.length > 50) return { status: 400, body: { error: 'giỏ hàng không hợp lệ' } };
  if (customer.email && !/^\S+@\S+\.\S+$/.test(customer.email)) return { status: 400, body: { error: 'email không hợp lệ' } };
  if (customer.phone && !/^[0-9+\s().-]{8,20}$/.test(customer.phone)) return { status: 400, body: { error: 'số điện thoại không hợp lệ' } };
  const enabled = [store.settings?.payments?.cod?.enabled !== false && 'cod', store.settings?.payments?.bankTransfer?.enabled && 'bank_transfer'].filter(Boolean);
  const method = paymentMethod || (source === 'draft' ? 'cod' : enabled[0] || 'cod');
  if (source !== 'draft' && !enabled.includes(method)) return { status: 400, body: { error: 'phương thức thanh toán không được hỗ trợ' } };
  if (idempotencyKey) {
    const prior = await Order.findOne({ storeId: store._id, idempotencyKey });
    if (prior) return existingResponse(store, prior);
  }
  const taken = []; // dòng đã trừ kho, để hoàn lại nếu bước sau thất bại
  const rollback = () => Promise.all(taken.map((t) => Product.updateOne({ _id: t.productId, 'variants._id': t.variantId }, { $inc: { 'variants.$.inventoryQty': t.qty } })));
  let usedDiscountId = null; // mã giảm giá đã tính một lượt dùng, phải trả lại nếu đơn không được tạo
  const undoDiscount = () => (usedDiscountId ? Discount.updateOne({ _id: usedDiscountId, usedCount: { $gt: 0 } }, { $inc: { usedCount: -1 } }) : null);
  const fail = async (status, error) => { await Promise.all([rollback(), undoDiscount()]); return { status, body: { error } }; };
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
  // Bước thuần (không ghi): tính giảm giá, phí ship, thuế. Nếu không giao được thì dừng ở đây, chưa tiêu thụ mã hay số đơn.
  let discountTotal = 0, code, discountDoc = null;
  if (discountCode) {
    discountDoc = await Discount.findOne({ storeId: store._id, code: String(discountCode).toUpperCase() });
    const r = applyDiscount(discountDoc, subtotal);
    if (r.error) return fail(400, r.error);
    discountTotal = r.amount; code = discountDoc.code;
  }
  const t = computeTotals(store.settings, { subtotal, discountTotal, weightKg, province: customer.province });
  if (t.error) return fail(400, t.error);
  const { shippingTotal, taxTotal, total } = t;
  if (discountDoc) { // tiêu thụ lượt dùng nguyên tử, sau khi đã chắc đơn hợp lệ
    const used = await Discount.updateOne({ _id: discountDoc._id, $or: [{ usageLimit: null }, { $expr: { $lt: ['$usedCount', '$usageLimit'] } }] }, { $inc: { usedCount: 1 } });
    if (!used.modifiedCount) return fail(400, 'Mã đã hết lượt dùng');
    usedDiscountId = discountDoc._id;
  }
  if (customer.email) await Customer.updateOne({ storeId: store._id, email: customer.email }, { name: customer.name }, { upsert: true });
  const { nextOrderNumber } = await Store.findByIdAndUpdate(store._id, { $inc: { nextOrderNumber: 1 } });
  const sub = await Subscription.findOne({ orgId: store.orgId }); // ghi nhận phí nền tảng theo gói (chưa thu, thu khi có Stripe Connect)
  const platformFee = Math.round(total * (PLANS[sub?.planKey]?.transactionFeePct || 0));
  let order;
  try {
    order = await Order.create({ storeId: store._id, idempotencyKey: idempotencyKey || undefined, platformFee, number: nextOrderNumber, items: lines, subtotal, discountCode: code, discountTotal, shippingTotal, taxTotal, total, customer, payment: { method }, events: [{ type: 'created', message: source === 'draft' ? 'Tạo từ đơn nháp' : `Khách đặt hàng (${method === 'bank_transfer' ? 'chuyển khoản' : 'COD'})` }] });
  } catch (e) {
    await Promise.all([rollback(), undoDiscount()]); // tạo đơn lỗi: trả lại kho và lượt dùng mã, không để hao hụt âm thầm
    if (e.code === 11000 && idempotencyKey) { // hai yêu cầu cùng khóa chạy song song: yêu cầu thua trả về đơn của yêu cầu thắng
      const prior = await Order.findOne({ storeId: store._id, idempotencyKey });
      if (prior) return existingResponse(store, prior);
    }
    throw e;
  }
  if (method === 'bank_transfer') { order.payment.reference = `DH${order.number}`; await order.save(); }
  notify('order_confirmation', { store, order });
  const instructions = paymentInstructions(store.settings, order);
  return { status: 201, body: instructions ? { ...order.toJSON(), paymentInstructions: instructions } : order };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Chiếm khóa; nếu đã có người chiếm thì chờ đơn của họ xuất hiện (tối đa ~5 giây). Nếu người đó thất bại và nhả khóa thì mình được chiếm và tự xử lý.
async function claimKey(storeId, key) {
  for (let i = 0; i < 50; i++) {
    try { await IdempotencyClaim.create({ storeId, key }); return { won: true }; } catch (e) { if (e.code !== 11000) throw e; }
    const prior = await Order.findOne({ storeId, idempotencyKey: key });
    if (prior) return { prior };
    await sleep(100);
  }
  return { busy: true };
}

export async function placeOrder(store, opts) {
  const key = opts.idempotencyKey;
  if (!key) return placeOrderOnce(store, opts);
  const c = await claimKey(store._id, key);
  if (c.prior) return existingResponse(store, c.prior);
  if (c.busy) return { status: 409, body: { error: 'đơn hàng đang được xử lý, vui lòng thử lại sau giây lát' } };
  let res;
  try { res = await placeOrderOnce(store, opts); } catch (e) { await IdempotencyClaim.deleteOne({ storeId: store._id, key }); throw e; }
  if (res.status !== 201) await IdempotencyClaim.deleteOne({ storeId: store._id, key }); // thất bại thì nhả khóa để khách thử lại được
  return res;
}
