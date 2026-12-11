import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Store, User, Organization, Membership, Invite, Subscription, Product, PasswordReset } from './models.js';
import { PLANS, STAFF_PERMISSIONS, isActive, billingEnabled, okPassword } from './plans.js';
import { signToken, requireAdmin, requireOwner } from './tenancy.js';
import { notify } from './mail.js';

const slugify = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
export const planOf = (sub) => (billingEnabled() ? PLANS[sub?.planKey] || PLANS.trial : PLANS.free);
const newStore = (orgId, name) => Store.create({ orgId, name, slug: `${slugify(name) || 'shop'}-${Date.now().toString(36)}${crypto.randomBytes(2).toString('hex')}` });

// Kiểm giới hạn theo gói. Trả thông báo lỗi hoặc null.
export async function overLimit(req, key) {
  const limit = planOf(req.sub).limits[key];
  const now = new Date();
  const used = key === 'stores' ? await Store.countDocuments({ orgId: req.orgId })
    : key === 'staff' ? (await Membership.countDocuments({ orgId: req.orgId })) + (await Invite.countDocuments({ orgId: req.orgId, acceptedAt: null, expiresAt: { $gt: now } }))
    : await Product.countDocuments({ storeId: req.storeId });
  const label = { stores: 'cửa hàng', staff: 'nhân viên', products: 'sản phẩm' }[key];
  return used >= limit ? `Gói ${planOf(req.sub).name} chỉ cho tối đa ${limit} ${label}, hãy nâng cấp` : null;
}

export async function createAccount({ email, password, name, storeName }, secret) {
  const user = await User.create({ email, name, passwordHash: await bcrypt.hash(password, 10) });
  const org = await Organization.create({ name: storeName, ownerId: user._id });
  const store = await newStore(org._id, storeName);
  await Membership.create({ userId: user._id, orgId: org._id, role: 'owner', storeIds: [] });
  await Subscription.create(billingEnabled() ? { orgId: org._id, planKey: 'trial', status: 'trialing', trialEndsAt: new Date(Date.now() + PLANS.trial.trialDays * 864e5) } : { orgId: org._id, planKey: 'free', status: 'active' });
  return { token: signToken(secret, user._id, store._id, user.tokenVersion), store, user };
}

// Các cửa hàng mà thành viên được vào.
async function storesOf(userId) {
  const out = [];
  for (const m of await Membership.find({ userId })) out.push(...(await Store.find(m.storeIds.length ? { _id: { $in: m.storeIds } } : { orgId: m.orgId })));
  return out;
}
export const loginResult = async (user, secret) => {
  const stores = await storesOf(user._id);
  return stores.length ? { token: signToken(secret, user._id, stores[0]._id, user.tokenVersion), stores } : null;
};

export function mountOrg(api, auth, wrap, secret) {
  // Mật khẩu: quên/đặt lại qua email (luôn trả 200 để không lộ email nào đã đăng ký), đổi mật khẩu khi đang đăng nhập.
  api.post('/auth/forgot', wrap(async (q, s) => {
    const u = await User.findOne({ email: String(q.body.email || '').toLowerCase() });
    if (u) {
      const token = crypto.randomBytes(24).toString('hex');
      await PasswordReset.create({ userId: u._id, tokenHash: sha(token), expiresAt: new Date(Date.now() + 36e5) });
      const store = (await storesOf(u._id))[0];
      notify('password_reset', { store: store || { name: 'Shoptify' }, to: u.email, extra: { link: `${process.env.PUBLIC_ADMIN_URL || 'http://localhost:8081'}/reset-password?token=${token}` } });
    }
    s.json({ ok: true });
  }));
  api.post('/auth/reset', wrap(async (q, s) => {
    const { token, password } = q.body;
    if (!okPassword(password)) return s.status(400).json({ error: 'mật khẩu từ 8 đến 200 ký tự' });
    const r = await PasswordReset.findOneAndUpdate({ tokenHash: sha(String(token || '')), usedAt: null, expiresAt: { $gt: new Date() } }, { usedAt: new Date() }); // dùng một lần
    if (!r) return s.status(400).json({ error: 'liên kết không hợp lệ hoặc đã hết hạn' });
    await User.updateOne({ _id: r.userId }, { passwordHash: await bcrypt.hash(password, 10), $inc: { tokenVersion: 1 }, failedLogins: 0, lockedUntil: null }); // đặt lại mật khẩu cũng mở khóa tài khoản
    s.json({ ok: true });
  }));
  api.post('/auth/logout-all', auth, wrap(async (q, s) => { await User.updateOne({ _id: q.userId }, { $inc: { tokenVersion: 1 } }); s.sendStatus(204); })); // đăng xuất mọi thiết bị
  api.post('/auth/change-password', auth, wrap(async (q, s) => {
    const u = await User.findById(q.userId);
    if (typeof q.body.oldPassword !== 'string' || !(await bcrypt.compare(q.body.oldPassword, u.passwordHash))) return s.status(400).json({ error: 'mật khẩu hiện tại không đúng' });
    if (!okPassword(q.body.newPassword)) return s.status(400).json({ error: 'mật khẩu mới từ 8 ký tự' });
    u.passwordHash = await bcrypt.hash(q.body.newPassword, 10); u.tokenVersion += 1; await u.save();
    s.json({ token: signToken(secret, u._id, q.storeId, u.tokenVersion) }); // phiên hiện tại nhận token mới, các phiên khác bị đăng xuất
  }));

  api.get('/me', auth, wrap(async (q, s) => {
    const [user, stores, org] = await Promise.all([User.findById(q.userId).select('email name isPlatformAdmin totpEnabled'), storesOf(q.userId), Organization.findById(q.orgId)]);
    const me = user;
    s.json({ user, org, role: q.member.role, permissions: q.member.permissions, storeId: q.storeId, stores: stores.map((x) => ({ _id: x._id, name: x.name, slug: x.slug })), subscription: q.sub, plan: planOf(q.sub), active: isActive(q.sub), billingEnabled: billingEnabled(), platformAdmin: !!me?.isPlatformAdmin, twoFactorEnabled: !!me?.totpEnabled, require2fa: !!org?.require2fa });
  }));
  api.post('/auth/switch-store', auth, wrap(async (q, s) => {
    const ok = (await storesOf(q.userId)).some((x) => String(x._id) === String(q.body.storeId));
    ok ? s.json({ token: signToken(secret, q.userId, q.body.storeId, (await User.findById(q.userId).select('tokenVersion')).tokenVersion) }) : s.status(403).json({ error: 'không có quyền vào cửa hàng này' });
  }));
  api.post('/stores', auth, requireAdmin, wrap(async (q, s) => {
    const name = String(q.body.name || '').trim();
    if (!name) return s.status(400).json({ error: 'thiếu tên cửa hàng' });
    const err = await overLimit(q, 'stores'); if (err) return s.status(402).json({ error: err });
    const store = await newStore(q.orgId, name);
    s.status(201).json({ store, token: signToken(secret, q.userId, store._id, (await User.findById(q.userId).select('tokenVersion')).tokenVersion) });
  }));

  // Nhân viên: mời bằng token dùng một lần (gửi email là bước sau).
  api.get('/staff', auth, requireAdmin, wrap(async (q, s) => {
    const ms = await Membership.find({ orgId: q.orgId });
    const users = await User.find({ _id: { $in: ms.map((m) => m.userId) } }).select('email name');
    const by = Object.fromEntries(users.map((u) => [String(u._id), u]));
    const invites = await Invite.find({ orgId: q.orgId, acceptedAt: null, expiresAt: { $gt: new Date() } }).select('email role storeIds permissions expiresAt');
    s.json({ members: ms.map((m) => ({ _id: m._id, role: m.role, storeIds: m.storeIds, permissions: m.permissions, email: by[String(m.userId)]?.email, name: by[String(m.userId)]?.name })), invites });
  }));
  const cleanAccess = async (q, body) => {
    const role = ['admin', 'staff'].includes(body.role) ? body.role : null;
    const own = (await Store.find({ orgId: q.orgId }).select('_id')).map((x) => String(x._id));
    const storeIds = (Array.isArray(body.storeIds) ? body.storeIds : []).map(String);
    if (!role || storeIds.some((i) => !own.includes(i))) return null;
    return { role, storeIds, permissions: role === 'staff' ? (body.permissions || ['products', 'orders', 'customers']).filter((p) => STAFF_PERMISSIONS.includes(p)) : [] };
  };
  api.post('/staff/invite', auth, requireAdmin, wrap(async (q, s) => {
    const email = String(q.body.email || '').toLowerCase();
    const acc = await cleanAccess(q, q.body);
    if (!/^\S+@\S+\.\S+$/.test(email) || !acc) return s.status(400).json({ error: 'dữ liệu không hợp lệ' });
    const err = await overLimit(q, 'staff'); if (err) return s.status(402).json({ error: err });
    const token = crypto.randomBytes(24).toString('hex');
    await Invite.create({ orgId: q.orgId, email, ...acc, tokenHash: sha(token), expiresAt: new Date(Date.now() + 7 * 864e5) });
    notify('staff_invite', { store: await Store.findOne({ orgId: q.orgId }), to: email, extra: { link: `${process.env.PUBLIC_ADMIN_URL || 'http://localhost:8081'}/accept-invite?token=${token}` } });
    s.status(201).json({ inviteToken: token, expiresInDays: 7 }); // token chỉ trả một lần, DB chỉ giữ băm
  }));
  api.post('/auth/accept-invite', wrap(async (q, s) => {
    const { token, password, name } = q.body;
    const inv = await Invite.findOneAndUpdate({ tokenHash: sha(String(token || '')), acceptedAt: null, expiresAt: { $gt: new Date() } }, { acceptedAt: new Date() }); // nguyên tử: dùng một lần
    if (!inv) return s.status(400).json({ error: 'lời mời không hợp lệ hoặc đã hết hạn' });
    let user = await User.findOne({ email: inv.email });
    if (!user) {
      if (!okPassword(password)) { await Invite.updateOne({ _id: inv._id }, { acceptedAt: null }); return s.status(400).json({ error: 'cần mật khẩu từ 8 ký tự' }); }
      user = await User.create({ email: inv.email, name, passwordHash: await bcrypt.hash(password, 10) });
    }
    await Membership.updateOne({ userId: user._id, orgId: inv.orgId }, { $setOnInsert: { role: inv.role, storeIds: inv.storeIds, permissions: inv.permissions } }, { upsert: true });
    s.status(201).json(await loginResult(user, secret));
  }));
  api.put('/staff/:id', auth, requireAdmin, wrap(async (q, s) => {
    const m = await Membership.findOne({ _id: q.params.id, orgId: q.orgId });
    if (!m) return s.sendStatus(404);
    if (m.role === 'owner') return s.status(403).json({ error: 'không đổi được chủ sở hữu' });
    const acc = await cleanAccess(q, q.body); if (!acc) return s.status(400).json({ error: 'dữ liệu không hợp lệ' });
    Object.assign(m, acc); s.json(await m.save());
  }));
  api.delete('/staff/:id', auth, requireAdmin, wrap(async (q, s) => {
    const m = await Membership.findOne({ _id: q.params.id, orgId: q.orgId });
    if (!m) return s.sendStatus(404);
    if (m.role === 'owner') return s.status(403).json({ error: 'không xóa được chủ sở hữu' });
    await m.deleteOne(); s.sendStatus(204);
  }));

  // Thuê bao: Stripe Checkout nếu có khóa; BILLING_MODE=dev kích hoạt thẳng (chỉ để thử, không dùng khi chạy thật).
  api.get('/billing', auth, requireOwner, wrap(async (q, s) => s.json({ subscription: q.sub, plan: planOf(q.sub), plans: PLANS, active: isActive(q.sub), usage: { stores: await Store.countDocuments({ orgId: q.orgId }), staff: await Membership.countDocuments({ orgId: q.orgId }), products: await Product.countDocuments({ storeId: q.storeId }) } })));
  api.post('/billing/subscribe', auth, requireOwner, wrap(async (q, s) => {
    const plan = PLANS[q.body.planKey];
    if (!plan || q.body.planKey === 'trial') return s.status(400).json({ error: 'gói không hợp lệ' });
    if (process.env.STRIPE_SECRET_KEY) {
      const price = process.env[plan.stripePriceEnv];
      if (!price) return s.status(501).json({ error: `thiếu ${plan.stripePriceEnv}` });
      const origin = process.env.PUBLIC_ADMIN_URL || 'http://localhost:8081';
      const meta = { orgId: String(q.orgId), planKey: q.body.planKey };
      const body = new URLSearchParams({ mode: 'subscription', 'line_items[0][price]': price, 'line_items[0][quantity]': '1', success_url: `${origin}/billing?ok=1`, cancel_url: `${origin}/billing`, client_reference_id: meta.orgId, 'metadata[orgId]': meta.orgId, 'metadata[planKey]': meta.planKey });
      const r = await fetch('https://api.stripe.com/v1/checkout/sessions', { method: 'POST', headers: { authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`, 'content-type': 'application/x-www-form-urlencoded' }, body });
      const j = await r.json();
      return r.ok ? s.json({ url: j.url }) : s.status(502).json({ error: 'không tạo được phiên thanh toán' });
    }
    if (process.env.BILLING_MODE === 'dev') {
      await Subscription.updateOne({ orgId: q.orgId }, { planKey: q.body.planKey, status: 'active', currentPeriodEnd: new Date(Date.now() + 30 * 864e5) });
      return s.json({ activated: true });
    }
    s.status(501).json({ error: 'chưa cấu hình thanh toán (STRIPE_SECRET_KEY)' });
  }));
}

// Webhook Stripe: kiểm chữ ký HMAC (không cần SDK), chỉ tin sự kiện đã ký.
export function mountStripeWebhook(api, wrap) {
  api.post('/billing/webhook', wrap(async (q, s) => {
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    const parts = Object.fromEntries(String(q.headers['stripe-signature'] || '').split(',').map((p) => p.split('=')));
    if (!secret || !q.rawBody || !parts.t || Math.abs(Date.now() / 1000 - Number(parts.t)) > 300) return s.sendStatus(400);
    const mac = crypto.createHmac('sha256', secret).update(`${parts.t}.${q.rawBody}`).digest('hex');
    const a = Buffer.from(mac), b = Buffer.from(String(parts.v1 || ''));
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return s.sendStatus(400);
    const ev = q.body, o = ev.data?.object || {};
    const orgId = o.metadata?.orgId || o.client_reference_id;
    const by = orgId ? { orgId } : o.subscription ? { stripeSubscriptionId: o.subscription } : o.id ? { stripeSubscriptionId: o.id } : null;
    if (by) {
      if (ev.type === 'checkout.session.completed' && orgId) await Subscription.updateOne({ orgId }, { planKey: o.metadata?.planKey, status: 'active', stripeCustomerId: o.customer, stripeSubscriptionId: o.subscription });
      if (ev.type === 'invoice.paid') await Subscription.updateOne(by, { status: 'active', currentPeriodEnd: new Date((o.lines?.data?.[0]?.period?.end || 0) * 1000) });
      if (ev.type === 'invoice.payment_failed') await Subscription.updateOne(by, { status: 'past_due' });
      if (ev.type === 'customer.subscription.deleted') await Subscription.updateOne(by, { status: 'canceled' });
    }
    s.json({ received: true });
  }));
}
