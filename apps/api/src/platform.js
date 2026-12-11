import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { User, Organization, Membership, Store, Subscription, Order, PlatformAudit } from './models.js';
import { PLANS } from './plans.js';
import { rateLimit } from './limit.js';

const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const idOk = (v) => /^[0-9a-f]{24}$/.test(String(v));
const STATUSES = ['active', 'trialing', 'past_due', 'canceled'];
const createdAt = (id) => new Date(parseInt(String(id).slice(0, 8), 16) * 1000); // thời điểm tạo lấy từ ObjectId, dùng được cho dữ liệu cũ chưa có createdAt

// Quyền quản trị nền tảng: cờ isPlatformAdmin trong DB, chỉ đặt được bằng scripts/make-admin.mjs trên máy chủ.
// Mỗi request đọc lại cờ nên thu hồi có hiệu lực ngay.
export const makePlatformAuth = (secret) => async (req, res, next) => {
  let t;
  try { t = jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), secret); } catch { return res.status(401).json({ error: 'unauthorized' }); }
  const u = await User.findById(t.userId).select('email tokenVersion isPlatformAdmin totpEnabled');
  if (!u || (u.tokenVersion || 0) !== (t.v || 0)) return res.status(401).json({ error: 'unauthorized' });
  if (!u.isPlatformAdmin) return res.status(403).json({ error: 'không đủ quyền' });
  // Quản trị nền tảng quyền rất lớn: ở môi trường thật bắt buộc bật 2FA (PLATFORM_REQUIRE_2FA=1 để ép ở nơi khác).
  if (!u.totpEnabled && (process.env.NODE_ENV === 'production' || process.env.PLATFORM_REQUIRE_2FA === '1')) return res.status(403).json({ error: 'quản trị nền tảng bắt buộc bật xác thực 2 lớp', twoFactorSetupRequired: true });
  req.admin = u; next();
};

export function mountPlatform(api, wrap, secret) {
  const guard = [rateLimit(120, 60_000), makePlatformAuth(secret)];
  const audit = (q, action, orgId, detail) => PlatformAudit.create({ adminId: q.admin._id, adminEmail: q.admin.email, action, orgId, detail });

  api.get('/platform/stats', guard, wrap(async (q, s) => {
    const since = new Date(Date.now() - 30 * 864e5);
    const live = { cancelledAt: null };
    const [orgs, stores, users, orders, gmv, gmv30, subs, signups, top] = await Promise.all([
      Organization.countDocuments(), Store.countDocuments(), User.countDocuments(),
      Order.countDocuments(live),
      Order.aggregate([{ $match: live }, { $group: { _id: null, v: { $sum: '$total' } } }]),
      Order.aggregate([{ $match: { ...live, createdAt: { $gte: since } } }, { $group: { _id: null, v: { $sum: '$total' }, n: { $sum: 1 } } }]),
      Subscription.aggregate([{ $group: { _id: { plan: '$planKey', status: '$status' }, n: { $sum: 1 } } }]),
      Organization.aggregate([{ $match: { _id: { $gte: mongoose.Types.ObjectId.createFromTime(Math.floor(since / 1000)) } } }, { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: { $toDate: '$_id' }, timezone: 'Asia/Ho_Chi_Minh' } }, n: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
      Order.aggregate([{ $match: { ...live, createdAt: { $gte: since } } }, { $group: { _id: '$storeId', revenue: { $sum: '$total' }, orders: { $sum: 1 } } }, { $sort: { revenue: -1 } }, { $limit: 10 }]),
    ]);
    const names = Object.fromEntries((await Store.find({ _id: { $in: top.map((x) => x._id) } }).select('name slug')).map((x) => [String(x._id), x]));
    s.json({
      totals: { organizations: orgs, stores, users, orders, gmv: gmv[0]?.v || 0 },
      last30d: { orders: gmv30[0]?.n || 0, gmv: gmv30[0]?.v || 0 },
      subscriptions: subs.map((x) => ({ plan: x._id.plan, status: x._id.status, count: x.n })),
      signupsByDay: signups.map((x) => ({ date: x._id, organizations: x.n })),
      topStores: top.map((x) => ({ storeId: x._id, name: names[String(x._id)]?.name, slug: names[String(x._id)]?.slug, revenue: x.revenue, orders: x.orders })),
    });
  }));

  // Danh sách tổ chức: tìm theo tên tổ chức hoặc email chủ sở hữu. Truy vấn theo lô, không N+1.
  async function describe(orgs) {
    const ids = orgs.map((o) => o._id);
    const [members, stores, subs] = await Promise.all([Membership.find({ orgId: { $in: ids } }), Store.find({ orgId: { $in: ids } }).select('name slug orgId'), Subscription.find({ orgId: { $in: ids } })]);
    const users = await User.find({ _id: { $in: members.map((m) => m.userId) } }).select('email name');
    const uBy = Object.fromEntries(users.map((u) => [String(u._id), u]));
    return orgs.map((o) => {
      const ms = members.filter((m) => String(m.orgId) === String(o._id));
      const owner = ms.find((m) => m.role === 'owner');
      const sb = subs.find((x) => String(x.orgId) === String(o._id));
      return {
        _id: o._id, name: o.name, createdAt: createdAt(o._id), suspendedAt: o.suspendedAt || null, suspendReason: o.suspendReason || null,
        owner: owner ? { email: uBy[String(owner.userId)]?.email, name: uBy[String(owner.userId)]?.name } : null,
        memberCount: ms.length, stores: stores.filter((x) => String(x.orgId) === String(o._id)).map((x) => ({ _id: x._id, name: x.name, slug: x.slug })),
        subscription: sb ? { planKey: sb.planKey, status: sb.status, trialEndsAt: sb.trialEndsAt, currentPeriodEnd: sb.currentPeriodEnd } : null,
        members: ms.map((m) => ({ role: m.role, email: uBy[String(m.userId)]?.email })),
      };
    });
  }
  api.get('/platform/orgs', guard, wrap(async (q, s) => {
    const page = Math.max(1, parseInt(q.query.page, 10) || 1), limit = Math.min(100, Math.max(1, parseInt(q.query.limit, 10) || 20));
    const term = String(q.query.q || '').trim().slice(0, 80);
    const filter = {};
    if (term) {
      const rx = new RegExp(esc(term), 'i');
      const owners = await Membership.find({ role: 'owner', userId: { $in: (await User.find({ email: rx }).select('_id').limit(500)).map((u) => u._id) } }).select('orgId');
      filter.$or = [{ name: rx }, { _id: { $in: owners.map((o) => o.orgId) } }];
    }
    if (q.query.suspended === '1') filter.suspendedAt = { $ne: null };
    const [total, orgs] = await Promise.all([Organization.countDocuments(filter), Organization.find(filter).sort({ _id: -1 }).skip((page - 1) * limit).limit(limit)]);
    s.json({ items: (await describe(orgs)).map(({ members, ...rest }) => rest), total, page, limit });
  }));
  api.get('/platform/orgs/:id', guard, wrap(async (q, s) => {
    const o = idOk(q.params.id) && (await Organization.findById(q.params.id));
    if (!o) return s.sendStatus(404);
    const [d] = await describe([o]);
    const since = new Date(Date.now() - 30 * 864e5);
    const rev = await Order.aggregate([{ $match: { storeId: { $in: d.stores.map((x) => x._id) }, cancelledAt: null, createdAt: { $gte: since } } }, { $group: { _id: null, revenue: { $sum: '$total' }, orders: { $sum: 1 } } }]);
    s.json({ ...d, last30d: { revenue: rev[0]?.revenue || 0, orders: rev[0]?.orders || 0 } });
  }));

  api.post('/platform/orgs/:id/suspend', guard, wrap(async (q, s) => {
    const reason = String(q.body.reason || '').trim().slice(0, 300);
    if (!reason) return s.status(400).json({ error: 'cần nêu lý do khóa' });
    const o = idOk(q.params.id) && (await Organization.findOneAndUpdate({ _id: q.params.id, suspendedAt: null }, { suspendedAt: new Date(), suspendReason: reason }, { new: true }));
    if (!o) return s.status(idOk(q.params.id) && (await Organization.exists({ _id: q.params.id })) ? 409 : 404).json({ error: 'không khóa được (không tồn tại hoặc đã bị khóa)' });
    await audit(q, 'suspend', o._id, { reason });
    s.json({ suspendedAt: o.suspendedAt });
  }));
  api.post('/platform/orgs/:id/unsuspend', guard, wrap(async (q, s) => {
    const o = idOk(q.params.id) && (await Organization.findOneAndUpdate({ _id: q.params.id, suspendedAt: { $ne: null } }, { suspendedAt: null, suspendReason: null }, { new: true }));
    if (!o) return s.status(404).json({ error: 'tổ chức không tồn tại hoặc không bị khóa' });
    await audit(q, 'unsuspend', o._id, {});
    s.json({ suspendedAt: null });
  }));
  // Hỗ trợ khách: cấp gói/đổi trạng thái thủ công (ví dụ tặng gói, gia hạn sau khi xử lý thanh toán ngoài hệ thống).
  api.put('/platform/orgs/:id/subscription', guard, wrap(async (q, s) => {
    const { planKey, status } = q.body;
    if (!PLANS[planKey] || !STATUSES.includes(status)) return s.status(400).json({ error: 'gói hoặc trạng thái không hợp lệ' });
    if (!idOk(q.params.id) || !(await Organization.exists({ _id: q.params.id }))) return s.sendStatus(404);
    const set = { planKey, status };
    if (q.body.trialEndsAt) { const d = new Date(q.body.trialEndsAt); if (isNaN(d)) return s.status(400).json({ error: 'ngày không hợp lệ' }); set.trialEndsAt = d; }
    if (q.body.currentPeriodEnd) { const d = new Date(q.body.currentPeriodEnd); if (isNaN(d)) return s.status(400).json({ error: 'ngày không hợp lệ' }); set.currentPeriodEnd = d; }
    const sub = await Subscription.findOneAndUpdate({ orgId: q.params.id }, set, { new: true, upsert: true });
    await audit(q, 'set-subscription', q.params.id, set);
    s.json(sub);
  }));
  api.get('/platform/audit', guard, wrap(async (q, s) => {
    const limit = Math.min(200, Math.max(1, parseInt(q.query.limit, 10) || 50));
    s.json(await PlatformAudit.find(idOk(q.query.orgId) ? { orgId: q.query.orgId } : {}).sort({ at: -1 }).limit(limit));
  }));
}
