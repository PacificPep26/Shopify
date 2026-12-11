import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { Store, Page, Order, Checkout } from './models.js';
import { fold } from './pricing.js';
import { rateLimit } from './limit.js';
import { sendPage } from './paging.js';

const handleOf = (s) => fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
// Liên kết menu: đường dẫn nội bộ ("/collections") hoặc https. Chặn javascript:, data:, //host...
const okUrl = (u) => typeof u === 'string' && u.length <= 300 && (/^\/(?!\/)[^\s]*$/.test(u) || /^https:\/\/[^\s]+$/.test(u));

export function mountContent(api, shop, auth, wrap, SECRET) {
  // ---- Trang nội dung (Giới thiệu, Chính sách...). Nội dung là văn bản thuần; storefront hiển thị an toàn, không chèn HTML.
  const pageFields = (b) => {
    const title = String(b.title || '').trim().slice(0, 120);
    const handle = handleOf(b.handle || title);
    return { title, handle, body: String(b.body || '').slice(0, 20000), published: b.published !== false };
  };
  api.get('/pages', auth, wrap(async (q, s) => sendPage(q, s, Page, { storeId: q.storeId }, { sort: { title: 1 } })));
  api.get('/pages/:id', auth, wrap(async (q, s) => { const d = await Page.findOne({ _id: q.params.id, storeId: q.storeId }); d ? s.json(d) : s.sendStatus(404); }));
  api.post('/pages', auth, wrap(async (q, s) => {
    const f = pageFields(q.body);
    if (!f.title || !f.handle) return s.status(400).json({ error: 'trang cần có tiêu đề' });
    try { s.status(201).json(await Page.create({ ...f, storeId: q.storeId })); } catch (e) { if (e.code === 11000) return s.status(409).json({ error: 'đường dẫn trang đã tồn tại' }); throw e; }
  }));
  api.put('/pages/:id', auth, wrap(async (q, s) => {
    const f = pageFields(q.body);
    if (!f.title || !f.handle) return s.status(400).json({ error: 'trang cần có tiêu đề' });
    try { const d = await Page.findOneAndUpdate({ _id: q.params.id, storeId: q.storeId }, f, { new: true }); d ? s.json(d) : s.sendStatus(404); } catch (e) { if (e.code === 11000) return s.status(409).json({ error: 'đường dẫn trang đã tồn tại' }); throw e; }
  }));
  api.delete('/pages/:id', auth, wrap(async (q, s) => { const d = await Page.findOneAndDelete({ _id: q.params.id, storeId: q.storeId }); d ? s.sendStatus(204) : s.sendStatus(404); }));
  shop.get('/pages', wrap(async (q, s) => s.json((await Page.find({ storeId: q.store._id, published: true }).sort({ title: 1 }).select('title handle')))));
  shop.get('/pages/:handle', wrap(async (q, s) => { const d = await Page.findOne({ storeId: q.store._id, handle: q.params.handle, published: true }).select('title handle body updatedAt'); d ? s.json(d) : s.sendStatus(404); }));

  // ---- Menu header/footer
  api.get('/menus', auth, wrap(async (q, s) => s.json((await Store.findById(q.storeId)).menus || { header: [], footer: [] })));
  api.put('/menus', auth, wrap(async (q, s) => {
    const clean = {};
    for (const k of ['header', 'footer']) {
      const arr = q.body[k] ?? [];
      if (!Array.isArray(arr) || arr.length > 12) return s.status(400).json({ error: 'mỗi menu tối đa 12 mục' });
      clean[k] = [];
      for (const it of arr) {
        const label = String(it?.label || '').trim().slice(0, 40);
        if (!label || !okUrl(it?.url)) return s.status(400).json({ error: `mục menu "${label || '?'}" thiếu tên hoặc liên kết không hợp lệ` });
        clean[k].push({ label, url: it.url });
      }
    }
    s.json((await Store.findByIdAndUpdate(q.storeId, { menus: clean }, { new: true })).menus);
  }));

  // ---- Mật khẩu cửa hàng (trang "Mật khẩu"): khóa storefront khi chưa ra mắt
  api.put('/store-password', auth, wrap(async (q, s) => {
    const { enabled, password } = q.body;
    const st = await Store.findById(q.storeId);
    if (enabled) {
      if (password != null && String(password).length >= 4) st.passwordHash = await bcrypt.hash(String(password), 10);
      else if (!st.passwordHash) return s.status(400).json({ error: 'mật khẩu cửa hàng từ 4 ký tự' });
    }
    st.passwordEnabled = !!enabled; await st.save();
    s.json({ enabled: st.passwordEnabled });
  }));
  api.get('/store-password', auth, wrap(async (q, s) => s.json({ enabled: !!(await Store.findById(q.storeId)).passwordEnabled })));
}

// Khóa theo mật khẩu mỗi cửa hàng: đổi mật khẩu thì mọi token cũ hết hiệu lực (khóa ký chứa passwordHash).
const keyOf = (SECRET, st) => `${SECRET}:${st.passwordHash}`;
export const isUnlocked = (SECRET, st, q) => {
  if (!st.passwordEnabled) return true;
  try { return jwt.verify(String(q.headers['x-store-token'] || ''), keyOf(SECRET, st)).slug === st.slug; } catch { return false; }
};
const unlockLimit = rateLimit(10, 60_000);
export function mountUnlock(shop, wrap, SECRET) {
  shop.post('/unlock', unlockLimit, wrap(async (q, s) => {
    const st = q.store;
    if (!st.passwordEnabled) return s.json({ token: null, passwordProtected: false });
    if (!(await bcrypt.compare(String(q.body.password || ''), st.passwordHash || ''))) return s.status(401).json({ error: 'sai mật khẩu' });
    s.json({ token: jwt.sign({ slug: st.slug }, keyOf(SECRET, st), { expiresIn: '12h' }) });
  }));
}

// ---- Phân tích: doanh thu, đơn theo ngày (giờ Việt Nam), sản phẩm bán chạy, giỏ bỏ dở
export function mountAnalytics(api, auth, wrap) {
  api.get('/analytics', auth, wrap(async (q, s) => {
    const days = Math.min(365, Math.max(1, parseInt(q.query.days, 10) || 30));
    const since = new Date(Date.now() - days * 864e5);
    const storeId = new mongoose.Types.ObjectId(q.storeId);
    const live = { storeId, createdAt: { $gte: since }, cancelledAt: null }; // đơn hủy không tính doanh thu
    const [byDay, totals, top, checkouts] = await Promise.all([
      Order.aggregate([{ $match: live }, { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Ho_Chi_Minh' } }, orders: { $sum: 1 }, revenue: { $sum: '$total' } } }, { $sort: { _id: 1 } }]),
      Order.aggregate([{ $match: { storeId, createdAt: { $gte: since } } }, { $group: { _id: null, orders: { $sum: 1 }, cancelled: { $sum: { $cond: [{ $ifNull: ['$cancelledAt', false] }, 1, 0] } }, revenue: { $sum: { $cond: [{ $ifNull: ['$cancelledAt', false] }, 0, '$total'] } }, paid: { $sum: { $cond: [{ $ifNull: ['$cancelledAt', false] }, 0, '$totalPaid'] } }, refunded: { $sum: '$totalRefunded' } } }]),
      Order.aggregate([{ $match: live }, { $unwind: '$items' }, { $group: { _id: { p: '$items.productId', t: '$items.title' }, qty: { $sum: { $subtract: ['$items.qty', '$items.refundedQty'] } }, revenue: { $sum: { $multiply: ['$items.price', { $subtract: ['$items.qty', '$items.refundedQty'] }] } } } }, { $sort: { revenue: -1 } }, { $limit: 10 }]),
      Checkout.aggregate([{ $match: { storeId, createdAt: { $gte: since } } }, { $group: { _id: null, total: { $sum: 1 }, recovered: { $sum: { $cond: [{ $ne: ['$recoveredOrderId', null] }, 1, 0] } } } }]),
    ]);
    const t = totals[0] || { orders: 0, cancelled: 0, revenue: 0, paid: 0, refunded: 0 };
    const placed = t.orders - t.cancelled;
    const c = checkouts[0] || { total: 0, recovered: 0 };
    s.json({
      days, totals: { orders: placed, cancelled: t.cancelled, revenue: t.revenue, collected: t.paid, refunded: t.refunded, averageOrder: placed ? Math.round(t.revenue / placed) : 0 },
      byDay: byDay.map((d) => ({ date: d._id, orders: d.orders, revenue: d.revenue })),
      topProducts: top.map((x) => ({ productId: x._id.p, title: x._id.t, qty: x.qty, revenue: x.revenue })),
      abandonedCheckouts: { total: c.total, recovered: c.recovered, open: c.total - c.recovered, recoveryRate: c.total ? Math.round((c.recovered / c.total) * 100) : 0 },
    });
  }));
}
