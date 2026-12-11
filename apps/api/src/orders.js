import { Order, Product, Store } from './models.js';
import { notify } from './mail.js';
import { sendPage } from './paging.js';

const ev = (type, message) => ({ type, message, at: new Date() });
const unitsLeft = (it) => it.qty - it.fulfilledQty;

async function restock(storeId, order, qtyOf) {
  for (const it of order.items) {
    const n = qtyOf(it);
    if (it.variantId && n > 0) await Product.updateOne({ _id: it.productId, storeId, variants: { $elemMatch: { _id: it.variantId, inventoryQty: { $ne: null } } } }, { $inc: { 'variants.$.inventoryQty': n } });
  }
}

// Gắn các route đơn hàng của chủ shop. `auth` đặt req.storeId từ token.
export function mountOrders(api, auth, wrap) {
  const mail = async (type, q, order, extra) => notify(type, { store: await Store.findById(q.storeId), order, extra });
  const load = async (q, s) => {
    const o = await Order.findOne({ _id: q.params.id, storeId: q.storeId });
    if (!o) { s.sendStatus(404); return null; }
    if (o.cancelledAt) { s.status(409).json({ error: 'đơn đã hủy' }); return null; }
    return o;
  };
  const posInt = (v) => Number.isInteger(v) && v > 0;
  const save = (o, s, status = 200) => o.save().then((d) => s.status(status).json(d));

  // Danh sách không kèm timeline/giao hàng/hoàn tiền (nặng); xem chi tiết đơn để có đủ.
  api.get('/orders', auth, wrap(async (q, s) => sendPage(q, s, Order, { storeId: q.storeId }, { sort: { number: -1 }, select: '-events -fulfillments -refunds' })));
  api.get('/orders/:id', auth, wrap(async (q, s) => { const d = await Order.findOne({ _id: q.params.id, storeId: q.storeId }); d ? s.json(d) : s.sendStatus(404); }));

  api.post('/orders/:id/mark-paid', auth, wrap(async (q, s) => {
    const o = await load(q, s); if (!o) return;
    if (o.financialStatus !== 'pending') return s.status(409).json({ error: 'đơn không ở trạng thái chờ thanh toán' });
    o.financialStatus = 'paid'; o.totalPaid = o.total; o.status = 'paid';
    o.events.push(ev('paid', `Đã thanh toán ${o.total}`));
    await save(o, s);
  }));

  api.post('/orders/:id/fulfillments', auth, wrap(async (q, s) => {
    const o = await load(q, s); if (!o) return;
    const { items, trackingNumber, trackingCompany, trackingUrl } = q.body;
    if (!Array.isArray(items) || !items.length) return s.status(400).json({ error: 'chưa chọn sản phẩm giao' });
    for (const x of items) {
      const it = o.items.id(x.itemId);
      if (!it || !posInt(x.qty)) return s.status(400).json({ error: 'dòng giao không hợp lệ' });
      if (x.qty > unitsLeft(it) - it.refundedQty) return s.status(409).json({ error: `${it.title} giao vượt số lượng còn lại` });
      it.fulfilledQty += x.qty;
    }
    o.fulfillments.push({ items: items.map(({ itemId, qty }) => ({ itemId, qty })), trackingNumber, trackingCompany, trackingUrl });
    o.fulfillmentStatus = o.items.every((it) => it.fulfilledQty >= it.qty - it.refundedQty) ? 'fulfilled' : 'partially_fulfilled';
    o.events.push(ev('fulfilled', `Giao ${items.reduce((a, x) => a + x.qty, 0)} sản phẩm${trackingNumber ? `, mã vận đơn ${trackingNumber}` : ''}`));
    await o.save();
    mail('shipping_confirmation', q, o, { trackingNumber, trackingCompany });
    s.status(201).json(o);
  }));

  api.post('/orders/:id/refunds', auth, wrap(async (q, s) => {
    const o = await load(q, s); if (!o) return;
    const { items = [], restock = false, reason } = q.body;
    if (o.totalPaid <= 0) return s.status(409).json({ error: 'đơn chưa thanh toán' });
    let amount = q.body.amount;
    let byItems = 0;
    for (const x of items) {
      const it = o.items.id(x.itemId);
      if (!it || !posInt(x.qty) || x.qty > it.qty - it.refundedQty) return s.status(400).json({ error: 'dòng hoàn không hợp lệ' });
      it.refundedQty += x.qty; byItems += it.price * x.qty;
    }
    amount = amount ?? byItems;
    if (!(amount > 0) || amount > o.totalPaid - o.totalRefunded) return s.status(400).json({ error: 'số tiền hoàn không hợp lệ' });
    const restockMap = new Map();
    if (restock) for (const x of items) { const it = o.items.id(x.itemId); it.restockedQty += x.qty; restockMap.set(String(it._id), x.qty); }
    o.refunds.push({ amount, reason, restock, items: items.map(({ itemId, qty }) => ({ itemId, qty })) });
    o.totalRefunded += amount;
    o.financialStatus = o.totalRefunded >= o.totalPaid ? 'refunded' : 'partially_refunded';
    o.events.push(ev('refunded', `Hoàn ${amount}${reason ? `: ${reason}` : ''}`));
    await o.save(); // lỗi (VersionError) thì chưa hoàn kho
    await restock_(q.storeId, o, restockMap);
    mail('refund', q, o, { amount, reason });
    s.status(201).json(o);
  }));
  const restock_ = (storeId, o, map) => restock(storeId, o, (it) => map.get(String(it._id)) || 0);

  api.post('/orders/:id/cancel', auth, wrap(async (q, s) => {
    const { restock: doRestock = true, reason } = q.body || {};
    const o = await Order.findOne({ _id: q.params.id, storeId: q.storeId });
    if (!o) return s.sendStatus(404);
    if (o.cancelledAt) return s.status(404).json({ error: 'đơn đã hủy' });
    if (o.items.some((it) => it.fulfilledQty > 0)) return s.status(409).json({ error: 'đơn đã giao, hãy dùng hoàn tiền' });
    // Khóa nguyên tử: chỉ một yêu cầu hủy thắng, nên kho chỉ được cộng lại một lần.
    const won = await Order.findOneAndUpdate({ _id: o._id, storeId: q.storeId, cancelledAt: null }, { cancelledAt: new Date(), status: 'cancelled', cancelReason: reason }, { new: true });
    if (!won) return s.sendStatus(404);
    if (doRestock) await restock(q.storeId, won, (it) => it.qty - it.restockedQty);
    const refundLeft = won.totalPaid - won.totalRefunded;
    const set = { $push: { events: ev('cancelled', `Hủy đơn${reason ? `: ${reason}` : ''}`) } };
    if (refundLeft > 0) { set.$inc = { totalRefunded: refundLeft }; set.$set = { financialStatus: 'refunded' }; set.$push = { ...set.$push, refunds: { amount: refundLeft, reason: 'Hủy đơn', restock: doRestock, items: [] } }; }
    const done = await Order.findByIdAndUpdate(won._id, set, { new: true });
    mail('cancel', q, done);
    s.json(done);
  }));

  api.post('/orders/:id/close', auth, wrap(async (q, s) => { const o = await load(q, s); if (!o) return; o.closedAt = new Date(); o.events.push(ev('closed', 'Lưu trữ đơn')); await save(o, s); }));
  api.post('/orders/:id/open', auth, wrap(async (q, s) => { const o = await load(q, s); if (!o) return; o.closedAt = null; o.events.push(ev('opened', 'Mở lại đơn')); await save(o, s); }));
  api.post('/orders/:id/comments', auth, wrap(async (q, s) => {
    const msg = String(q.body.message || '').trim().slice(0, 1000);
    if (!msg) return s.status(400).json({ error: 'nội dung trống' });
    const o = await Order.findOneAndUpdate({ _id: q.params.id, storeId: q.storeId }, { $push: { events: ev('comment', msg) } }, { new: true });
    o ? s.status(201).json(o) : s.sendStatus(404);
  }));
  // Chỉ cho sửa ghi chú, thẻ, thông tin nhận hàng; không sửa tiền hay trạng thái.
  api.patch('/orders/:id', auth, wrap(async (q, s) => {
    const o = await load(q, s); if (!o) return;
    if ('note' in q.body) o.note = String(q.body.note).slice(0, 2000);
    if (Array.isArray(q.body.tags)) o.tags = q.body.tags.map((t) => String(t).slice(0, 40)).slice(0, 20);
    if (q.body.customer) for (const k of ['name', 'email', 'address']) if (k in q.body.customer) o.customer[k] = String(q.body.customer[k]).slice(0, 300);
    await save(o, s);
  }));

  // Tương thích UI cũ: PUT chỉ còn là đường tắt cho các hành động hợp lệ, không sửa trạng thái tùy ý.
  api.put('/orders/:id', auth, wrap(async (q, s) => {
    const o = await load(q, s); if (!o) return;
    if (q.body.financialStatus === 'paid' && o.financialStatus === 'pending') { o.financialStatus = 'paid'; o.totalPaid = o.total; o.status = 'paid'; o.events.push(ev('paid', `Đã thanh toán ${o.total}`)); }
    if (q.body.fulfillmentStatus === 'fulfilled') {
      const items = o.items.filter((it) => it.qty - it.refundedQty - it.fulfilledQty > 0).map((it) => ({ itemId: it._id, qty: it.qty - it.refundedQty - it.fulfilledQty }));
      items.forEach((x) => { o.items.id(x.itemId).fulfilledQty += x.qty; });
      if (items.length) { o.fulfillments.push({ items }); o.events.push(ev('fulfilled', 'Giao toàn bộ')); }
      o.fulfillmentStatus = 'fulfilled';
    }
    await save(o, s);
  }));
}
