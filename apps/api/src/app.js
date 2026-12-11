import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import { Store, User, Product, Collection, Customer, Order, Discount, Subscription, Organization } from './models.js';
import { makeAuth } from './tenancy.js';
import { mountOrg, mountStripeWebhook, createAccount, loginResult, overLimit } from './org.js';
import { isActive, okPassword } from './plans.js';
import { mountOrders } from './orders.js';
import { applyDiscount, placeOrder } from './place-order.js';
import { mountExtras, markRecovered } from './extras.js';
import { rateLimit } from './limit.js';
import { mountAi } from './ai.js';
import { mountPlatform } from './platform.js';
import { mountTwoFactor, twoFactorChallenge } from './twofactor.js';
import { validateTheme } from './theme.js';
import { sendPage } from './paging.js';
import { mountContent, mountUnlock, mountAnalytics, isUnlocked } from './content.js';
import { validateSettings, publicSettings, computeTotals } from './pricing.js';
import { mountUploads } from './uploads.js';
import { setMailer } from './mail.js';

if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) throw new Error('JWT_SECRET is required in production');
const SECRET = process.env.JWT_SECRET || 'dev-secret';

// Giá phẳng của sản phẩm = giá thấp nhất của biến thể (để UI cũ vẫn hiển thị được).
const normalizeProduct = (b) => (Array.isArray(b.variants) && b.variants.length ? { ...b, price: Math.min(...b.variants.map((v) => Number(v.price))) } : b);

const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);

const DUMMY_HASH = bcrypt.hashSync('khong-phai-mat-khau-that', 10);
const MAX_FAILED = 8;
const auth = makeAuth(SECRET); // storeId lấy từ token + kiểm lại thành viên mỗi request, không bao giờ từ body/query

function crud(Model, fields, normalize = (b) => b) {
  const r = express.Router().use(auth);
  const pick = (b) => Object.fromEntries(fields.filter((f) => f in normalize(b)).map((f) => [f, normalize(b)[f]]));
  r.get('/', wrap(async (q, s) => sendPage(q, s, Model, { storeId: q.storeId })));
  r.post('/', wrap(async (q, s) => s.status(201).json(await Model.create({ ...pick(q.body), storeId: q.storeId }))));
  r.get('/:id', wrap(async (q, s) => { const d = await Model.findOne({ _id: q.params.id, storeId: q.storeId }); d ? s.json(d) : s.sendStatus(404); }));
  r.put('/:id', wrap(async (q, s) => { const d = await Model.findOneAndUpdate({ _id: q.params.id, storeId: q.storeId }, pick(q.body), { new: true }); d ? s.json(d) : s.sendStatus(404); }));
  r.delete('/:id', wrap(async (q, s) => { const d = await Model.findOneAndDelete({ _id: q.params.id, storeId: q.storeId }); d ? s.sendStatus(204) : s.sendStatus(404); }));
  return r;
}

const writeLimit = rateLimit(Number(process.env.SHOP_WRITE_RATE) || 120, 60_000);

export function createApp({ ai, mailer, log = false } = {}) {
  setMailer(mailer); // ai: nhà cung cấp tạo cửa hàng (mặc định gọi Claude API; test truyền bản giả)
  const app = express();
  app.disable('x-powered-by');
  app.use((q, s, n) => { // mã yêu cầu để lần vết lỗi; log JSON một dòng khi bật
    q.id = s.locals.id = crypto.randomUUID(); s.set('X-Request-Id', q.id);
    if (log) { const t0 = Date.now(); s.on('finish', () => console.log(JSON.stringify({ id: q.id, method: q.method, path: q.originalUrl.split('?')[0], status: s.statusCode, ms: Date.now() - t0 }))); }
    n();
  });
  if (process.env.TRUST_PROXY) app.set('trust proxy', process.env.TRUST_PROXY); // sau reverse proxy mới tin X-Forwarded-For
  app.use((q, s, n) => { s.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer' }); n(); });
  app.use(cors({ origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true, exposedHeaders: ['X-Total-Count', 'X-Page', 'X-Limit', 'X-Request-Id'] }), express.json({ limit: '100kb', verify: (q, s, buf) => { q.rawBody = buf.toString(); } }));
  const api = express.Router();

  api.get('/health', (q, s) => s.json({ ok: true })); // cho Docker/bộ cân bằng tải kiểm tra sống
  api.use('/auth', rateLimit(Number(process.env.AUTH_RATE) || 20, 60_000)); // chống dò mật khẩu
  api.post('/auth/register', wrap(async (q, s) => {
    const { email, password, storeName, name } = q.body;
    if (!/^\S+@\S+\.\S+$/.test(email || '') || !okPassword(password) || typeof storeName !== 'string' || !storeName.trim()) return s.status(400).json({ error: 'thiếu hoặc sai thông tin (mật khẩu từ 8 ký tự)' });
    if (await User.findOne({ email: email.toLowerCase() })) return s.status(409).json({ error: 'email đã tồn tại' });
    const r = await createAccount({ email: email.toLowerCase(), password, name, storeName }, SECRET);
    s.status(201).json({ token: r.token, store: r.store });
  }));
  api.post('/auth/login', wrap(async (q, s) => {
    const u = await User.findOne({ email: String(q.body.email || '').toLowerCase() });
    if (u?.lockedUntil > new Date()) return s.status(429).json({ error: `đăng nhập sai quá nhiều lần, thử lại sau ${Math.ceil((u.lockedUntil - Date.now()) / 60000)} phút` });
    const ok = await bcrypt.compare(String(q.body.password || ''), u?.passwordHash || DUMMY_HASH); // luôn so sánh để thời gian phản hồi không lộ email nào tồn tại
    if (!u || !ok) {
      if (u) { // đếm nguyên tử; quá ngưỡng thì khóa tạm, chống dò mật khẩu từ nhiều IP
        const f = await User.findByIdAndUpdate(u._id, { $inc: { failedLogins: 1 } }, { new: true });
        if (f.failedLogins >= MAX_FAILED) await User.updateOne({ _id: u._id }, { failedLogins: 0, lockedUntil: new Date(Date.now() + 15 * 60_000) });
      }
      return s.status(401).json({ error: 'sai email hoặc mật khẩu' });
    }
    if (u.failedLogins || u.lockedUntil) await User.updateOne({ _id: u._id }, { failedLogins: 0, lockedUntil: null });
    if (u.totpEnabled) return s.json(twoFactorChallenge(SECRET, u)); // đúng mật khẩu nhưng còn bước mã 2FA, chưa cấp phiên
    const r = await loginResult(u, SECRET);
    r ? s.json(r) : s.status(403).json({ error: 'tài khoản chưa có cửa hàng nào' });
  }));
  mountOrg(api, auth, wrap, SECRET);
  mountStripeWebhook(api, wrap);
  mountPlatform(api, wrap, SECRET);
  mountTwoFactor(api, auth, wrap, SECRET);
  mountAi(api, auth, wrap, ai);
  mountUploads(api, auth, wrap);

  // Giới hạn số sản phẩm theo gói (chỉ chặn khi tạo mới).
  api.post('/products', auth, wrap(async (q, s, n) => { const e = await overLimit(q, 'products'); e ? s.status(402).json({ error: e }) : n(); }));
  api.use('/products', crud(Product, ['title', 'description', 'price', 'images', 'variants', 'status', 'collectionIds', 'handle', 'vendor', 'productType', 'tags', 'seo'], normalizeProduct));
  api.use('/collections', crud(Collection, ['title', 'imageUrl']));
  api.get('/customers', auth, wrap(async (q, s) => sendPage(q, s, Customer, { storeId: q.storeId }, { sort: { _id: -1 } })));
  api.use('/discounts', crud(Discount, ['code', 'type', 'value', 'minSubtotal', 'usageLimit', 'active'], (b) => (b.code ? { ...b, code: String(b.code).toUpperCase() } : b)));

  mountOrders(api, auth, wrap);
  api.get('/settings', auth, wrap(async (q, s) => s.json((await Store.findById(q.storeId)).settings)));
  api.put('/settings', auth, wrap(async (q, s) => {
    const cur = (await Store.findById(q.storeId)).settings || {};
    const r = validateSettings(q.body, cur);
    if (r.error) return s.status(400).json({ error: r.error });
    s.json((await Store.findByIdAndUpdate(q.storeId, { settings: r.settings }, { new: true })).settings);
  }));
  api.get('/theme', auth, wrap(async (q, s) => s.json((await Store.findById(q.storeId)).theme)));
  api.put('/theme', auth, wrap(async (q, s) => {
    const r = validateTheme(q.body);
    if (r.error) return s.status(400).json({ error: r.error });
    s.json((await Store.findByIdAndUpdate(q.storeId, { theme: r.theme }, { new: true })).theme);
  }));

  // Storefront công khai theo slug; chỉ trả sản phẩm active.
  const shop = express.Router({ mergeParams: true });
  shop.use((q, s, n) => (q.method === 'POST' ? writeLimit(q, s, n) : n())); // chống spam đơn/giỏ
  shop.use(wrap(async (q, s, n) => { const st = await Store.findOne({ slug: q.params.slug }); if (!st) return s.sendStatus(404); q.store = st;
    if (await Organization.exists({ _id: st.orgId, suspendedAt: { $ne: null } })) return s.status(403).json({ error: 'cửa hàng tạm ngưng hoạt động', suspended: true }); // bị nền tảng khóa
    if (q.method === 'POST' && !isActive(await Subscription.findOne({ orgId: st.orgId }))) return s.status(402).json({ error: 'cửa hàng tạm ngưng nhận đơn' });
    // Cửa hàng khóa mật khẩu: chỉ cho xem thông tin chung và mở khóa, mọi thứ khác cần token.
    if (!isUnlocked(SECRET, st, q) && !(q.method === 'GET' && q.path === '/') && q.path !== '/unlock') return s.status(401).json({ error: 'cửa hàng yêu cầu mật khẩu', passwordProtected: true });
    n();
  }));
  shop.get('/', (q, s) => {
    const base = { name: q.store.name, slug: q.store.slug, theme: q.store.theme };
    if (!isUnlocked(SECRET, q.store, q)) return s.json({ ...base, passwordProtected: true });
    s.json({ ...base, menus: q.store.menus, settings: publicSettings(q.store.settings), passwordProtected: false });
  });
  shop.get('/products', wrap(async (q, s) => sendPage(q, s, Product, { storeId: q.store._id, status: 'active' }, { select: '-seo', defaultLimit: 500 })));
  shop.get('/collections', wrap(async (q, s) => s.json(await Collection.find({ storeId: q.store._id }))));
  shop.post('/discounts/validate', wrap(async (q, s) => {
    const d = await Discount.findOne({ storeId: q.store._id, code: String(q.body.code || '').toUpperCase() });
    const r = applyDiscount(d, Number(q.body.subtotal) || 0);
    r.error ? s.status(400).json(r) : s.json(r);
  }));
  // Báo giá cho giỏ hàng: phí ship, thuế, tổng. Không trừ kho, không dùng mã. Khớp đúng cách tính của đặt hàng.
  shop.post('/quote', wrap(async (q, s) => {
    const { items = [], province, discountCode } = q.body;
    if (!Array.isArray(items) || !items.length || items.length > 50) return s.status(400).json({ error: 'giỏ hàng không hợp lệ' });
    let subtotal = 0, weightKg = 0;
    for (const it of items) {
      const qty = Math.max(1, Math.min(99, Math.floor(Number(it.qty)) || 1));
      const p = await Product.findOne({ _id: it.productId, storeId: q.store._id, status: 'active' });
      const v = p?.variants.length ? p.variants.id(it.variantId) : null;
      if (!p || (p.variants.length && !v)) return s.status(400).json({ error: 'sản phẩm không hợp lệ' });
      subtotal += (v ? v.price : p.price) * qty; weightKg += (v?.weight || 0) * qty;
    }
    let discountTotal = 0;
    if (discountCode) {
      const r = applyDiscount(await Discount.findOne({ storeId: q.store._id, code: String(discountCode).toUpperCase() }), subtotal);
      if (r.error) return s.status(400).json(r);
      discountTotal = r.amount;
    }
    const t = computeTotals(q.store.settings, { subtotal, discountTotal, weightKg, province });
    t.error ? s.status(400).json({ error: t.error }) : s.json({ subtotal, discountTotal, ...t });
  }));
  shop.post('/orders', wrap(async (q, s) => {
    const key = q.headers['idempotency-key'];
    if (key !== undefined && !/^[A-Za-z0-9_-]{8,64}$/.test(String(key))) return s.status(400).json({ error: 'Idempotency-Key không hợp lệ (8-64 ký tự chữ, số, gạch)' });
    const r = await placeOrder(q.store, { ...q.body, source: 'storefront', idempotencyKey: key });
    if (r.status === 201 || r.duplicate) await markRecovered(q.store._id, q.body.checkoutToken, r.body._id);
    s.status(r.status).json(r.body);
  }));
  mountExtras(api, shop, auth, wrap);
  mountContent(api, shop, auth, wrap, SECRET);
  mountUnlock(shop, wrap, SECRET);
  mountAnalytics(api, auth, wrap);
  api.use('/shop/:slug', shop);

  app.use('/api', api);
  app.use((e, q, s, n) => {
    if (e.name === 'CastError' || e.name === 'ValidationError') return s.status(400).json({ error: 'dữ liệu không hợp lệ' }); // ID/kiểu sai (kể cả toán tử Mongo gửi lên) không phải lỗi máy chủ
    if (e.type === 'entity.too.large') return s.status(413).json({ error: 'dữ liệu quá lớn' });
    if (e.type === 'entity.parse.failed') return s.status(400).json({ error: 'JSON không hợp lệ' });
    if (e.name === 'VersionError') return s.status(409).json({ error: 'đơn vừa được thay đổi, hãy thử lại' });
    console.error(JSON.stringify({ id: q.id, error: e.message, stack: String(e.stack).split('\n').slice(0, 4) }));
    s.status(500).json({ error: 'server error' });
  });
  return app;
}
