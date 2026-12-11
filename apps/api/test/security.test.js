import test, { before, after } from 'node:test';
import assert from 'node:assert';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
process.env.AUTH_RATE = '1000'; // kiểm khóa theo tài khoản, không phải giới hạn theo IP
import { createApp } from '../src/app.js';
import { User } from '../src/models.js';

let mem, server, base, app, A;
before(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri());
  app = createApp();
  server = app.listen(0);
  base = `http://localhost:${server.address().port}/api`;
  A = (await call('/auth/register', { method: 'POST', body: { email: 'a@sec.vn', password: 'secret123', storeName: 'A' } })).json;
});
after(async () => { server.close(); await mongoose.disconnect(); await mem.stop(); });

const call = async (path, { token, method = 'GET', body, raw, headers = {} } = {}) => {
  const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }), ...headers }, body: raw ?? (body && JSON.stringify(body)) });
  return { status: r.status, json: await r.json().catch(() => null), headers: r.headers };
};

// Dựng lại danh sách (method, đường dẫn) từ cây router của Express 4.
function listRoutes() {
  const out = [];
  const prefixOf = (layer) => {
    const src = layer.regexp.source.replace('\\/?(?=\\/|$)', '').replace(/^\^/, '').replace(/\\\//g, '/');
    return layer.keys.reduce((p, k) => p.replace('(?:/([^/]+?))', `/:${k.name}`), src);
  };
  const walk = (stack, prefix) => {
    for (const l of stack) {
      if (l.route) for (const m of Object.keys(l.route.methods)) out.push({ method: m.toUpperCase(), path: prefix + l.route.path });
      else if (l.handle?.stack) walk(l.handle.stack, prefix + prefixOf(l));
    }
  };
  walk(app._router.stack, '');
  return out.filter((r) => r.path.startsWith('/api/')).map((r) => ({ ...r, path: r.path.replace(/^\/api/, '').replace(/\/$/, '') || '/' }));
}

// Route công khai có chủ đích. Thêm route mới mà quên auth thì test này đỏ.
const PUBLIC = new Set([
  'GET /health', 'POST /auth/register', 'POST /auth/login', 'POST /auth/accept-invite', 'POST /auth/forgot', 'POST /auth/reset',
  'POST /billing/webhook', 'GET /uploads/:id',
]);
const isPublic = (r) => PUBLIC.has(`${r.method} ${r.path}`) || r.path.startsWith('/shop/:slug');

test('mọi route không công khai đều từ chối khi không có token (401); route công khai là danh sách đã duyệt', async () => {
  const routes = listRoutes();
  assert.ok(routes.length > 80, `chỉ dựng được ${routes.length} route, hàm liệt kê có thể hỏng`);
  const failures = [];
  for (const r of routes.filter((x) => !isPublic(x))) {
    const path = r.path.replace(/:\w+/g, '6b0e342a75c6a2779e246fec');
    const res = await call(path, { method: r.method, body: r.method === 'GET' || r.method === 'DELETE' ? undefined : {} });
    if (res.status !== 401) failures.push(`${r.method} ${r.path} -> ${res.status}`);
  }
  assert.deepEqual(failures, [], 'route thiếu xác thực');
  assert.ok(routes.some((r) => r.path.startsWith('/shop/:slug/')), 'phải nhận ra route storefront có :slug');
  const pub = routes.filter(isPublic).filter((r) => !r.path.startsWith('/shop/:slug'));
  const unexpected = pub.filter((r) => !PUBLIC.has(`${r.method} ${r.path}`));
  assert.deepEqual(unexpected, []);
});

test('route storefront công khai chỉ đọc dữ liệu cửa hàng được chỉ định theo slug, không có đường dẫn quản trị lọt vào', () => {
  const shop = listRoutes().filter((r) => r.path.startsWith('/shop/:slug'));
  assert.ok(shop.length >= 12, `chỉ thấy ${shop.length} route storefront, hàm liệt kê có thể hỏng`);
  const allowed = new Set(['GET /', 'GET /products', 'GET /collections', 'GET /pages', 'GET /pages/:handle', 'GET /checkouts/:token', 'POST /discounts/validate', 'POST /quote', 'POST /orders', 'POST /order-lookup', 'POST /checkouts', 'POST /unlock']);
  const extra = shop.map((r) => `${r.method} ${r.path.replace('/shop/:slug', '') || '/'}`).filter((k) => !allowed.has(k));
  assert.deepEqual(extra, [], 'route storefront mới chưa được duyệt');
});

test('NoSQL injection: toán tử Mongo trong body/query/header không đổi được kết quả, không gây 500', async () => {
  const bad = [];
  const expect = (label, res, ok) => { if (!ok.includes(res.status)) bad.push(`${label} -> ${res.status}`); };
  expect('login $ne', await call('/auth/login', { method: 'POST', body: { email: { $ne: null }, password: { $ne: null } } }), [400, 401]);
  expect('login $gt', await call('/auth/login', { method: 'POST', body: { email: { $gt: '' }, password: 'x' } }), [400, 401]);
  expect('register obj', await call('/auth/register', { method: 'POST', body: { email: { $ne: 1 }, password: 'secret123', storeName: 'x' } }), [400]);
  expect('forgot obj', await call('/auth/forgot', { method: 'POST', body: { email: { $ne: null } } }), [200]);
  expect('reset obj', await call('/auth/reset', { method: 'POST', body: { token: { $ne: null }, password: 'secret123' } }), [400]);
  expect('invite obj', await call('/auth/accept-invite', { method: 'POST', body: { token: { $ne: null }, password: 'secret123' } }), [400]);
  const shop = `/shop/${A.store.slug}`;
  expect('lookup obj', await call(`${shop}/order-lookup`, { method: 'POST', body: { number: { $gt: 0 }, email: { $ne: null } } }), [404]);
  expect('discount obj', await call(`${shop}/discounts/validate`, { method: 'POST', body: { code: { $ne: null }, subtotal: 100 } }), [400]);
  expect('quote obj', await call(`${shop}/quote`, { method: 'POST', body: { items: [{ productId: { $ne: null }, variantId: { $ne: null }, qty: 1 }], province: { $ne: 1 } } }), [400]);
  expect('order obj', await call(`${shop}/orders`, { method: 'POST', body: { items: [{ productId: { $ne: null }, qty: 1 }] } }), [400]);
  expect('checkout obj', await call(`${shop}/checkouts`, { method: 'POST', body: { token: { $ne: null }, email: 'a@b.vn', items: [{ productId: 'x', qty: 1 }] } }), [201, 400]);
  expect('checkout token obj', await call(`${shop}/checkouts/%7B%22$ne%22:1%7D`), [404]);
  expect('unlock obj', await call(`${shop}/unlock`, { method: 'POST', body: { password: { $ne: null } } }), [200, 401]);
  expect('products query', await call('/products?status[$ne]=x&title[$regex]=.*', { token: A.token }), [200]);
  expect('analytics query', await call('/analytics?days[$gt]=1', { token: A.token }), [200]);
  expect('pages query', await call('/pages?published[$ne]=1', { token: A.token }), [200]);
  expect('id obj', await call('/products/%7B%22$ne%22:1%7D', { token: A.token }), [404, 400]);
  expect('store-token header', await call(`${shop}/products`, { headers: { 'x-store-token': '{"$ne":1}' } }), [200]);
  assert.deepEqual(bad, []);
  assert.equal((await call('/auth/login', { method: 'POST', body: { email: { $ne: null }, password: { $ne: null } } })).json.token, undefined);
});

test('mass assignment: không ghi được storeId, _id, trạng thái nhạy cảm, quyền qua body', async () => {
  const p = (await call('/products', { token: A.token, method: 'POST', body: { title: 'P', storeId: '6b0e342a75c6a2779e246fec', _id: '6b0e342a75c6a2779e246fed', __v: 99 } })).json;
  assert.notEqual(String(p.storeId), '6b0e342a75c6a2779e246fec'); assert.notEqual(p._id, '6b0e342a75c6a2779e246fed');
  const c = (await call('/collections', { token: A.token, method: 'POST', body: { title: 'C', storeId: 'x', evil: 1 } })).json;
  assert.equal(c.evil, undefined);
  const me = (await call('/me', { token: A.token })).json;
  const mem = await call(`/staff/${me.org._id}`, { token: A.token, method: 'PUT', body: { role: 'owner' } });
  assert.ok([400, 403, 404].includes(mem.status));
  const reg = await call('/auth/register', { method: 'POST', body: { email: 'z@sec.vn', password: 'secret123', storeName: 'Z', role: 'owner', orgId: me.org._id, tokenVersion: 5 } });
  assert.equal((await call('/me', { token: reg.json.token })).json.org._id !== me.org._id, true); // không chui vào tổ chức khác
});

test('header bảo mật, không lộ thông tin máy chủ, lỗi nội bộ không rò chi tiết', async () => {
  const r = await call('/health');
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff'); assert.equal(r.headers.get('x-frame-options'), 'DENY');
  assert.equal(r.headers.get('x-powered-by'), null); assert.ok(r.headers.get('x-request-id'));
  const big = await call('/auth/login', { method: 'POST', raw: JSON.stringify({ email: 'a'.repeat(200_000) }) });
  assert.equal(big.status, 413);
  const bad = await call('/auth/login', { method: 'POST', raw: '{"email":' });
  assert.equal(bad.status, 400); assert.ok(!JSON.stringify(bad.json).includes('SyntaxError') && !JSON.stringify(bad.json).includes('node_modules'));
  const notfound = await call('/khong/co/route', { token: A.token });
  assert.ok(!JSON.stringify(notfound.json || '').includes('Cannot GET'));
});

test('khóa đăng nhập theo tài khoản: sai 8 lần thì khóa tạm kể cả đúng mật khẩu; hết hạn thì vào được; email lạ không lộ', async () => {
  await call('/auth/register', { method: 'POST', body: { email: 'khoa@sec.vn', password: 'matkhau-dung1', storeName: 'K' } });
  const login = (email, password) => call('/auth/login', { method: 'POST', body: { email, password } });
  for (let i = 0; i < 7; i++) assert.equal((await login('khoa@sec.vn', 'sai-mat-khau')).status, 401);
  assert.equal((await login('khoa@sec.vn', 'matkhau-dung1')).status, 200); // chưa đủ 8 lần sai, đúng thì vào và đếm lại từ 0
  for (let i = 0; i < 8; i++) await login('khoa@sec.vn', 'sai-mat-khau');
  const locked = await login('khoa@sec.vn', 'matkhau-dung1');
  assert.equal(locked.status, 429); assert.match(locked.json.error, /thử lại sau \d+ phút/);
  assert.equal(locked.json.token, undefined);
  const unknown = await login('khong-ton-tai@sec.vn', 'sai-mat-khau'); const wrong = await login('khoa@sec.vn', 'x');
  assert.equal(unknown.status, 401); assert.equal(unknown.json.error, 'sai email hoặc mật khẩu'); // email lạ trả đúng thông điệp như sai mật khẩu
  assert.equal(wrong.status, 429); // tài khoản thật đang khóa
  await User.updateOne({ email: 'khoa@sec.vn' }, { lockedUntil: new Date(Date.now() - 1000) });
  assert.equal((await login('khoa@sec.vn', 'matkhau-dung1')).status, 200);
  assert.equal((await User.findOne({ email: 'khoa@sec.vn' })).failedLogins, 0);
});

test('mật khẩu tối thiểu 8 ký tự ở đăng ký, đặt lại, đổi mật khẩu; đăng xuất mọi thiết bị', async () => {
  assert.equal((await call('/auth/register', { method: 'POST', body: { email: 'yeu@sec.vn', password: '1234567', storeName: 'Y' } })).status, 400);
  assert.equal((await call('/auth/register', { method: 'POST', body: { email: 'yeu@sec.vn', password: { $ne: 1 }, storeName: 'Y' } })).status, 400);
  const ok = (await call('/auth/register', { method: 'POST', body: { email: 'manh@sec.vn', password: '12345678', storeName: 'M' } }));
  assert.equal(ok.status, 201);
  assert.equal((await call('/auth/change-password', { token: ok.json.token, method: 'POST', body: { oldPassword: '12345678', newPassword: '1234567' } })).status, 400);
  const second = (await call('/auth/login', { method: 'POST', body: { email: 'manh@sec.vn', password: '12345678' } })).json.token;
  assert.equal((await call('/auth/logout-all', { token: ok.json.token, method: 'POST' })).status, 204);
  assert.equal((await call('/me', { token: ok.json.token })).status, 401);
  assert.equal((await call('/me', { token: second })).status, 401); // mọi thiết bị đều bị đăng xuất
  assert.equal((await call('/auth/logout-all', { method: 'POST' })).status, 401);
});

test('giao diện cửa hàng: token an toàn, không chèn được CSS/URL/mã, hero chỉ nhận ảnh tải lên hoặc https', async () => {
  const put = (b) => call('/theme', { token: A.token, method: 'PUT', raw: JSON.stringify(b) });
  const bad = [
    { tokens: { color: { primary: 'red; background:url(//evil/x.png)' } } }, { tokens: { color: { primary: 'url(https://evil/x)' } } },
    { tokens: { color: { primary: '#fff}</style><script>alert(1)</script>' } } }, { tokens: { color: { primary: '@import "x"' } } },
    { tokens: { '--font': 'a\b' } }, { tokens: { 'Bad Key!': '#fff' } }, { tokens: { color: { primary: { nested: 1 } } } }, { tokens: [] },
    { tokens: Object.fromEntries(Array.from({ length: 61 }, (_, i) => [`k${i}`, '#fff'])) },
    { hero: { image: 'javascript:alert(1)' } }, { hero: { image: 'http://khong-https.com/a.png' } }, { hero: { image: '/etc/passwd' } }, { hero: [] }, null, [],
  ];
  for (const b of bad) assert.equal((await put(b)).status, 400, JSON.stringify(b).slice(0, 80));
  const ok = await put({ tokens: { color: { primary: '#1d3557', accent: 'rgb(230, 57, 70)' }, '--radius-md': '12px', font: { family: "Inter, 'Segoe UI', sans-serif" } }, hero: { title: 'Xin chào', subtitle: 'Cửa hàng', image: 'https://images.unsplash.com/photo-1?w=1200' }, extra: 'bị bỏ' });
  assert.equal(ok.status, 200); assert.equal(ok.json.extra, undefined); assert.equal(ok.json.tokens.color.primary, '#1d3557');
  assert.equal((await put({ hero: { image: '/api/uploads/6b0e342a75c6a2779e246fec' } })).status, 200);
  assert.equal((await put({ hero: { title: 'x'.repeat(500) } })).json.hero.title.length, 120);
});
