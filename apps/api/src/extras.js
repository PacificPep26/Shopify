import crypto from 'node:crypto';
import { Store, DraftOrder, Checkout, Order, Product } from './models.js';
import { notify } from './mail.js';
import { sendPage } from './paging.js';
import { paymentInstructions } from './pricing.js';
import { placeOrder } from './place-order.js';

// Đơn nháp (chủ shop tạo đơn qua chat/điện thoại) và giỏ bỏ dở (khách để lại email ở checkout).
export function mountExtras(api, shop, auth, wrap) {
  const pickDraft = (b) => Object.fromEntries(['items', 'customer', 'note', 'discountCode'].filter((k) => k in b).map((k) => [k, b[k]]));
  api.get('/draft-orders', auth, wrap(async (q, s) => sendPage(q, s, DraftOrder, { storeId: q.storeId }, { sort: { createdAt: -1 } })));
  api.post('/draft-orders', auth, wrap(async (q, s) => s.status(201).json(await DraftOrder.create({ ...pickDraft(q.body), storeId: q.storeId }))));
  api.get('/draft-orders/:id', auth, wrap(async (q, s) => { const d = await DraftOrder.findOne({ _id: q.params.id, storeId: q.storeId }); d ? s.json(d) : s.sendStatus(404); }));
  api.put('/draft-orders/:id', auth, wrap(async (q, s) => { const d = await DraftOrder.findOneAndUpdate({ _id: q.params.id, storeId: q.storeId, status: 'open' }, pickDraft(q.body), { new: true }); d ? s.json(d) : s.sendStatus(404); }));
  api.delete('/draft-orders/:id', auth, wrap(async (q, s) => { const d = await DraftOrder.findOneAndDelete({ _id: q.params.id, storeId: q.storeId, status: 'open' }); d ? s.sendStatus(204) : s.sendStatus(404); }));
  api.post('/draft-orders/:id/complete', auth, wrap(async (q, s) => {
    // Khóa nguyên tử: hai lần bấm chỉ tạo một đơn.
    const d = await DraftOrder.findOneAndUpdate({ _id: q.params.id, storeId: q.storeId, status: 'open' }, { status: 'completing' });
    if (!d) return s.sendStatus(404);
    const priceOverrides = Object.fromEntries(d.items.map((it, i) => [i, it.price]).filter(([, p]) => p != null));
    const r = await placeOrder(await Store.findById(q.storeId), { items: d.items.map((i) => ({ productId: i.productId, variantId: i.variantId, qty: i.qty })), customer: d.customer || {}, discountCode: d.discountCode, source: 'draft', priceOverrides });
    if (r.status !== 201) { await DraftOrder.updateOne({ _id: d._id }, { status: 'open' }); return s.status(r.status).json(r.body); }
    let order = r.body;
    if (q.body?.paid) { order.financialStatus = 'paid'; order.totalPaid = order.total; order.status = 'paid'; order.events.push({ type: 'paid', message: `Đã thanh toán ${order.total}` }); order = await order.save(); }
    await DraftOrder.updateOne({ _id: d._id }, { status: 'completed', orderId: order._id });
    s.status(201).json(order);
  }));

  // Giỏ bỏ dở: lưu khi khách nhập email; đánh dấu đã khôi phục khi đặt hàng với cùng token.
  shop.post('/checkouts', wrap(async (q, s) => {
    const { email, items, customer } = q.body;
    if (!/^\S+@\S+\.\S+$/.test(email || '') || !Array.isArray(items) || !items.length || items.length > 50) return s.status(400).json({ error: 'dữ liệu không hợp lệ' });
    const token = typeof q.body.token === 'string' && /^[0-9a-f]{16,64}$/.test(q.body.token) ? q.body.token : crypto.randomBytes(12).toString('hex'); // chỉ nhận chuỗi hex, không nhận object/toán tử
    const clean = items.map((i) => ({ productId: i.productId, variantId: i.variantId, qty: Math.max(1, Math.min(99, Math.floor(Number(i.qty)) || 1)) }));
    await Checkout.updateOne({ storeId: q.store._id, token }, { email, items: clean, customer: { name: customer?.name, email, address: customer?.address } }, { upsert: true });
    s.status(201).json({ token });
  }));
  // Khách tra cứu đơn bằng số đơn + email. Lỗi giống nhau cho "không có" và "sai email" để không dò được đơn của người khác.
  shop.post('/order-lookup', wrap(async (q, s) => {
    const number = Number(q.body.number), email = String(q.body.email || '').trim().toLowerCase();
    const o = Number.isInteger(number) && email ? await Order.findOne({ storeId: q.store._id, number }) : null;
    if (!o || (o.customer?.email || '').toLowerCase() !== email) return s.status(404).json({ error: 'không tìm thấy đơn hàng' });
    s.json({ number: o.number, createdAt: o.createdAt, status: o.cancelledAt ? 'cancelled' : o.fulfillmentStatus, financialStatus: o.financialStatus, fulfillmentStatus: o.fulfillmentStatus, cancelledAt: o.cancelledAt,
      items: o.items.map((i) => ({ title: i.title, variantTitle: i.variantTitle, qty: i.qty, price: i.price })), subtotal: o.subtotal, discountTotal: o.discountTotal, shippingTotal: o.shippingTotal, taxTotal: o.taxTotal, total: o.total,
      payment: o.payment, paymentInstructions: paymentInstructions(q.store.settings, o),
      shipments: o.fulfillments.map((f) => ({ at: f.at, trackingNumber: f.trackingNumber, trackingCompany: f.trackingCompany, trackingUrl: f.trackingUrl })) });
  }));
  // Khôi phục giỏ từ liên kết trong email nhắc: token là bí mật ngẫu nhiên, chỉ trả danh sách dòng hàng.
  shop.get('/checkouts/:token', wrap(async (q, s) => {
    const c = await Checkout.findOne({ storeId: q.store._id, token: String(q.params.token), recoveredOrderId: null });
    c ? s.json({ items: c.items.map((i) => ({ productId: i.productId, variantId: i.variantId, qty: i.qty })), customer: c.customer }) : s.sendStatus(404);
  }));
  api.get('/abandoned-checkouts', auth, wrap(async (q, s) => sendPage(q, s, Checkout, { storeId: q.storeId, recoveredOrderId: null }, { sort: { updatedAt: -1 } })));
}
export const markRecovered = (storeId, token, orderId) => token && Checkout.updateOne({ storeId, token }, { recoveredOrderId: orderId });

// Gửi email nhắc giỏ bỏ dở: giỏ có email, chưa đặt hàng, im lặng từ 1 đến 48 giờ, mỗi giỏ nhắc đúng một lần.
export async function sendAbandonedReminders(now = Date.now()) {
  const due = await Checkout.find({ recoveredOrderId: null, reminderSentAt: null, email: { $ne: null }, updatedAt: { $lt: new Date(now - 36e5), $gt: new Date(now - 48 * 36e5) } }).limit(200);
  let sent = 0;
  for (const c of due) {
    const claimed = await Checkout.findOneAndUpdate({ _id: c._id, reminderSentAt: null }, { reminderSentAt: new Date(now) }); // nguyên tử: hai tiến trình không nhắc trùng
    if (!claimed) continue;
    const store = await Store.findById(c.storeId);
    if (!store) continue;
    const prods = await Product.find({ _id: { $in: c.items.map((i) => i.productId) }, storeId: c.storeId }).select('title');
    if (!prods.length) continue;
    notify('abandoned_cart', { store, to: c.email, extra: { titles: prods.map((p) => p.title), link: `${process.env.PUBLIC_STORE_URL || 'http://localhost:8082'}/${store.slug}/cart?checkout=${c.token}` } });
    sent++;
  }
  return sent;
}
