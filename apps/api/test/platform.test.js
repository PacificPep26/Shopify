import test, { before, after } from 'node:test';
import assert from 'node:assert';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { User, Order } from '../src/models.js';

let mem, server, base, ADMIN, OWNER, OTHER;
before(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri());
  server = createApp().listen(0);
  base = `http://localhost:${server.address().port}/api`;
  ADMIN = await signup('boss@platform.vn', 'Cong Ty Nen Tang');
  OWNER = await signup('chushop@x.vn', 'Tiệm Kính Sài Gòn');
  OTHER = await signup('khac@x.vn', 'Shop Khác');
  await User.updateOne({ email: 'boss@platform.vn' }, { isPlatformAdmin: true }); // đúng như scripts/make-admin.mjs làm
});
after(async () => { server.close(); await mongoose.disconnect(); await mem.stop(); });

const call = async (path, { token, method = 'GET', body } = {}) => {
  const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) }, body: body && JSON.stringify(body) });
  return { status: r.status, json: await r.json().catch(() => null) };
};
async function signup(email, storeName) { return (await call('/auth/register', { method: 'POST', body: { email, password: 'secret123', storeName } })).json; }
const adm = (p, m, b) => call(p, { token: ADMIN.token, method: m, body: b });

test('chỉ quản trị nền tảng mới vào được: không đăng nhập 401, chủ shop thường 403, tự nhận quyền qua body/đăng ký không được', async () => {
  for (const p of ['/platform/stats', '/platform/orgs', '/platform/audit']) {
    assert.equal((await call(p)).status, 401, p);
    assert.equal((await call(p, { token: OWNER.token })).status, 403, p);
    assert.equal((await adm(p)).status, 200, p);
  }
  assert.equal((await call('/platform/stats', { token: 'rac' })).status, 401);
  const sneaky = await call('/auth/register', { method: 'POST', body: { email: 'sneaky@x.vn', password: 'secret123', storeName: 'S', isPlatformAdmin: true } });
  assert.equal((await call('/platform/orgs', { token: sneaky.json.token })).status, 403); // không cấp quyền qua đăng ký
  assert.equal((await call('/me', { token: ADMIN.token })).json.platformAdmin, true);
  assert.equal((await call('/me', { token: OWNER.token })).json.platformAdmin, false);
  await User.updateOne({ email: 'boss@platform.vn' }, { isPlatformAdmin: false });
  assert.equal((await adm('/platform/stats')).status, 403); // thu hồi có hiệu lực ngay
  await User.updateOne({ email: 'boss@platform.vn' }, { isPlatformAdmin: true });
});

test('thống kê nền tảng: tổng, 30 ngày, gói thuê bao, đăng ký theo ngày, cửa hàng doanh thu cao', async () => {
  const p = (await call('/products', { token: OWNER.token, method: 'POST', body: { title: 'SP', status: 'active', variants: [{ title: 'V', price: 1000 }] } })).json;
  const order = async (qty) => (await call(`/shop/${OWNER.store.slug}/orders`, { method: 'POST', body: { items: [{ productId: p._id, variantId: p.variants[0]._id, qty }] } })).json;
  const o1 = await order(2); const o2 = await order(3);
  await call(`/orders/${o2._id}/cancel`, { token: OWNER.token, method: 'POST', body: {} });
  const st = (await adm('/platform/stats')).json;
  assert.equal(st.totals.organizations, 4); assert.equal(st.totals.users, 4); assert.equal(st.totals.stores, 4);
  assert.equal(st.totals.orders, 1); assert.equal(st.totals.gmv, 2000); // đơn hủy không tính
  assert.equal(st.last30d.gmv, 2000);
  assert.equal(st.topStores[0].slug, OWNER.store.slug); assert.equal(st.topStores[0].revenue, 2000);
  assert.ok(st.subscriptions.length >= 1);
  assert.equal(st.signupsByDay.reduce((a, x) => a + x.organizations, 0), 4);
  void o1; void Order;
});

test('danh sách tổ chức: tìm theo tên và email chủ shop, phân trang, ký tự đặc biệt không làm hỏng, không rò mật khẩu', async () => {
  let r = (await adm('/platform/orgs')).json;
  assert.equal(r.total, 4); assert.equal(r.items.length, 4);
  r = (await adm('/platform/orgs?q=kính')).json; assert.equal(r.total, 1); assert.equal(r.items[0].owner.email, 'chushop@x.vn');
  r = (await adm('/platform/orgs?q=khac@x')).json; assert.equal(r.total, 1); assert.equal(r.items[0].name, 'Shop Khác');
  assert.equal((await adm('/platform/orgs?q=.*')).json.total, 0); // regex được escape, không khớp mọi thứ
  assert.equal((await adm('/platform/orgs?q=(')).status, 200);
  r = (await adm('/platform/orgs?limit=2&page=2')).json; assert.equal(r.items.length, 2); assert.equal(r.limit, 2);
  assert.equal((await adm('/platform/orgs?limit=99999&page=-5')).json.limit, 100);
  const raw = JSON.stringify((await adm('/platform/orgs')).json);
  assert.ok(!/passwordHash|tokenHash|\$2[aby]\$/.test(raw), 'không được lộ băm mật khẩu');
  const id = (await adm('/platform/orgs?q=kính')).json.items[0]._id;
  const d = (await adm(`/platform/orgs/${id}`)).json;
  assert.equal(d.members[0].role, 'owner'); assert.equal(d.last30d.orders, 1); assert.equal(d.stores.length, 1);
  assert.equal((await adm('/platform/orgs/không-phải-id')).status, 404);
  assert.equal((await adm('/platform/orgs/6b0e342a75c6a2779e246fec')).status, 404);
});

test('khóa tổ chức: bắt buộc lý do; chủ shop và nhân viên bị chặn, storefront ngừng; mở khóa khôi phục; có nhật ký', async () => {
  const id = (await adm('/platform/orgs?q=kính')).json.items[0]._id;
  assert.equal((await adm(`/platform/orgs/${id}/suspend`, 'POST', {})).status, 400);
  assert.equal((await call(`/platform/orgs/${id}/suspend`, { token: OWNER.token, method: 'POST', body: { reason: 'x' } })).status, 403); // chủ shop không tự khóa/mở của người khác
  assert.equal((await adm('/platform/orgs/6b0e342a75c6a2779e246fec/suspend', 'POST', { reason: 'x' })).status, 404);
  assert.equal((await adm(`/platform/orgs/${id}/suspend`, 'POST', { reason: 'Bán hàng cấm' })).status, 200);
  assert.equal((await adm(`/platform/orgs/${id}/suspend`, 'POST', { reason: 'lần hai' })).status, 409);
  const blocked = await call('/products', { token: OWNER.token });
  assert.equal(blocked.status, 403); assert.equal(blocked.json.suspended, true);
  assert.equal((await call('/products', { token: OWNER.token, method: 'POST', body: { title: 'x' } })).status, 403);
  assert.equal((await call('/me', { token: OWNER.token })).status, 200); // vẫn xem được thông tin để hiện thông báo
  assert.equal((await call(`/shop/${OWNER.store.slug}/products`)).status, 403); // khách thấy cửa hàng ngừng hoạt động
  assert.equal((await call(`/shop/${OTHER.store.slug}/products`)).status, 200); // tổ chức khác không bị ảnh hưởng
  assert.equal((await call('/products', { token: OTHER.token })).status, 200);
  assert.equal((await adm('/platform/orgs?suspended=1')).json.total, 1);
  assert.equal((await adm(`/platform/orgs/${id}/unsuspend`, 'POST')).status, 200);
  assert.equal((await adm(`/platform/orgs/${id}/unsuspend`, 'POST')).status, 404); // đã mở
  assert.equal((await call('/products', { token: OWNER.token })).status, 200);
  assert.equal((await call(`/shop/${OWNER.store.slug}/products`)).status, 200);
  const log = (await adm(`/platform/audit?orgId=${id}`)).json;
  assert.deepEqual(log.map((x) => x.action), ['unsuspend', 'suspend']);
  assert.equal(log[1].adminEmail, 'boss@platform.vn'); assert.equal(log[1].detail.reason, 'Bán hàng cấm');
});

test('cấp gói thủ công: kiểm gói/trạng thái/ngày, có hiệu lực và ghi nhật ký', async () => {
  const id = (await adm('/platform/orgs?q=khac@x')).json.items[0]._id;
  const put = (b) => adm(`/platform/orgs/${id}/subscription`, 'PUT', b);
  assert.equal((await put({ planKey: 'vip', status: 'active' })).status, 400);
  assert.equal((await put({ planKey: 'pro', status: 'tuỳ-ý' })).status, 400);
  assert.equal((await put({ planKey: 'pro', status: 'active', currentPeriodEnd: 'hôm-qua' })).status, 400);
  assert.equal((await adm('/platform/orgs/6b0e342a75c6a2779e246fec/subscription', 'PUT', { planKey: 'pro', status: 'active' })).status, 404);
  assert.equal((await call(`/platform/orgs/${id}/subscription`, { token: OTHER.token, method: 'PUT', body: { planKey: 'business', status: 'active' } })).status, 403); // tự cấp gói cho mình không được
  assert.equal((await put({ planKey: 'pro', status: 'active', currentPeriodEnd: '2030-01-01' })).status, 200);
  assert.equal((await adm(`/platform/orgs/${id}`)).json.subscription.planKey, 'pro');
  assert.equal((await adm('/platform/audit?limit=1')).json[0].action, 'set-subscription');
});
