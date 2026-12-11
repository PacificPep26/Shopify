import test, { before, after } from 'node:test';
import assert from 'node:assert';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
process.env.BILLING_ENABLED = '1'; // các test này kiểm luồng thu phí
import { Subscription, Order } from '../src/models.js';
import { signToken } from '../src/tenancy.js';

process.env.BILLING_MODE = 'dev';
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test';
let mem, server, base;
before(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri());
  server = createApp().listen(0);
  base = `http://localhost:${server.address().port}/api`;
});
after(async () => { server.close(); await mongoose.disconnect(); await mem.stop(); });

const call = async (path, { token, method = 'GET', body, headers = {}, raw } = {}) => {
  const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }), ...headers }, body: raw ?? (body && JSON.stringify(body)) });
  return { status: r.status, json: await r.json().catch(() => null) };
};
const signup = (email, storeName = 'Shop') => call('/auth/register', { method: 'POST', body: { email, password: 'secret123', storeName } }).then((r) => r.json);
const as = (token) => (path, method, body) => call(path, { token, method, body });

test('đăng ký tạo tổ chức, chủ sở hữu và gói dùng thử 14 ngày', async () => {
  const o = await signup('own1@t.com');
  const me = (await as(o.token)('/me')).json;
  assert.equal(me.role, 'owner'); assert.equal(me.plan.name, 'Dùng thử'); assert.equal(me.active, true);
  const days = (new Date(me.subscription.trialEndsAt) - Date.now()) / 864e5;
  assert.ok(days > 13.9 && days <= 14);
  assert.equal(me.stores.length, 1);
  assert.equal((await call('/auth/register', { method: 'POST', body: { email: 'own1@t.com', password: 'secret123', storeName: 'x' } })).status, 409);
  assert.equal((await call('/auth/register', { method: 'POST', body: { email: 'weak@t.com', password: '123', storeName: 'x' } })).status, 400);
  assert.equal((await call('/auth/login', { method: 'POST', body: { email: 'own1@t.com', password: 'sai-mat-khau' } })).status, 401);
  assert.ok((await call('/auth/login', { method: 'POST', body: { email: 'OWN1@t.com', password: 'secret123' } })).json.token);
});

test('giới hạn gói: dùng thử 1 cửa hàng; nâng cấp thì tạo thêm, đổi cửa hàng, dữ liệu tách biệt', async () => {
  const o = await signup('own2@t.com'); const a = as(o.token);
  assert.equal((await a('/stores', 'POST', { name: 'Thứ hai' })).status, 402);
  assert.equal((await a('/billing/subscribe', 'POST', { planKey: 'trial' })).status, 400);
  assert.equal((await a('/billing/subscribe', 'POST', { planKey: 'pro' })).json.activated, true);
  const s2 = (await a('/stores', 'POST', { name: 'Thứ hai' })).json;
  assert.equal(s2.store.name, 'Thứ hai');
  await a('/products', 'POST', { title: 'Chỉ ở shop 1', price: 1 });
  assert.equal((await as(s2.token)('/products')).json.length, 0); // token shop 2 không thấy hàng shop 1
  assert.equal((await a('/products')).json.length, 1);
  const back = (await a('/auth/switch-store', 'POST', { storeId: s2.store._id })).json;
  assert.equal((await as(back.token)('/me')).json.storeId, s2.store._id);
  const other = await signup('own2b@t.com');
  assert.equal((await a('/auth/switch-store', 'POST', { storeId: other.store._id })).status, 403); // cửa hàng của tổ chức khác
  assert.equal((await as(signToken('dev-secret', (await as(o.token)('/me')).json.user._id, other.store._id))('/products')).status, 401); // giả token cũng không vào được
});

test('nhân viên: mời một lần, quyền theo vai trò, giới hạn gói, thu hồi có hiệu lực ngay', async () => {
  const o = await signup('own3@t.com'); const a = as(o.token);
  assert.equal((await a('/staff/invite', 'POST', { email: 'bad', role: 'staff' })).status, 400);
  assert.equal((await a('/staff/invite', 'POST', { email: 'x@t.com', role: 'owner' })).status, 400); // không mời thêm chủ
  assert.equal((await a('/staff/invite', 'POST', { email: 'x@t.com', role: 'staff', storeIds: ['6b0e342a75c6a2779e246fec'] })).status, 400); // cửa hàng của tổ chức khác
  const inv = (await a('/staff/invite', 'POST', { email: 'nv@t.com', role: 'staff', permissions: ['products'] })).json;
  assert.equal((await a('/staff/invite', 'POST', { email: 'nv2@t.com', role: 'staff' })).status, 402); // dùng thử tối đa 2 người (chủ + 1 lời mời)
  assert.equal((await call('/auth/accept-invite', { method: 'POST', body: { token: inv.inviteToken, password: '1' } })).status, 400); // mật khẩu yếu, lời mời chưa bị đốt
  const acc = (await call('/auth/accept-invite', { method: 'POST', body: { token: inv.inviteToken, password: 'secret123', name: 'NV' } })).json;
  assert.equal((await call('/auth/accept-invite', { method: 'POST', body: { token: inv.inviteToken, password: 'secret123' } })).status, 400); // dùng một lần
  const staff = as(acc.token);
  assert.equal((await staff('/products')).status, 200);
  assert.equal((await staff('/orders')).status, 403); // không có quyền orders
  assert.equal((await staff('/staff')).status, 403); // chỉ admin/owner
  assert.equal((await staff('/billing')).status, 403);
  assert.equal((await staff('/me')).json.role, 'staff');
  const list = (await a('/staff')).json;
  const m = list.members.find((x) => x.email === 'nv@t.com');
  await a(`/staff/${m._id}`, 'PUT', { role: 'staff', permissions: ['orders'] });
  assert.equal((await staff('/orders')).status, 200); // đổi quyền có hiệu lực ngay
  assert.equal((await staff('/products')).status, 403);
  const owner = list.members.find((x) => x.role === 'owner');
  assert.equal((await a(`/staff/${owner._id}`, 'DELETE')).status, 403); // không xóa được chủ
  assert.equal((await a(`/staff/${m._id}`, 'DELETE')).status, 204);
  assert.equal((await staff('/orders')).status, 401); // thu hồi: token cũ vô dụng ngay
});

test('hết dùng thử: xem được, không sửa được, storefront ngừng nhận đơn; thanh toán vẫn mở', async () => {
  const o = await signup('own4@t.com'); const a = as(o.token);
  const p = (await a('/products', 'POST', { title: 'SP', status: 'active', variants: [{ title: 'V', price: 100, inventoryQty: 5 }] })).json;
  const orgId = (await a('/me')).json.org._id;
  await Subscription.updateOne({ orgId }, { trialEndsAt: new Date(Date.now() - 1000) }); // ép hết hạn dùng thử
  assert.equal((await a('/me')).json.active, false);
  assert.equal((await a('/products')).status, 200);
  assert.equal((await a('/products', 'POST', { title: 'mới' })).status, 402);
  assert.equal((await a(`/products/${p._id}`, 'PUT', { title: 'sửa' })).status, 402);
  const order = await call(`/shop/${o.store.slug}/orders`, { method: 'POST', body: { items: [{ productId: p._id, variantId: p.variants[0]._id, qty: 1 }] } });
  assert.equal(order.status, 402);
  assert.equal((await call(`/shop/${o.store.slug}/products`)).status, 200); // vẫn xem được cửa hàng
  assert.equal((await a('/billing/subscribe', 'POST', { planKey: 'basic' })).json.activated, true); // thanh toán không bị khóa
  assert.equal((await a('/products', 'POST', { title: 'mới' })).status, 201);
  assert.equal((await call(`/shop/${o.store.slug}/orders`, { method: 'POST', body: { items: [{ productId: p._id, variantId: p.variants[0]._id, qty: 1 }] } })).status, 201);
});

test('giới hạn số sản phẩm theo gói và phí nền tảng ghi trên đơn', async () => {
  const o = await signup('own5@t.com'); const a = as(o.token);
  await a('/billing/subscribe', 'POST', { planKey: 'pro' }); // phí 1%
  const p = (await a('/products', 'POST', { title: 'SP', status: 'active', variants: [{ title: 'V', price: 1000, inventoryQty: null }] })).json;
  const ord = (await call(`/shop/${o.store.slug}/orders`, { method: 'POST', body: { items: [{ productId: p._id, variantId: p.variants[0]._id, qty: 3 }] } })).json;
  assert.equal(ord.platformFee, 30);
  const t = await signup('own6@t.com'); // dùng thử tối đa 50 sản phẩm
  const ta = as(t.token);
  for (let i = 0; i < 50; i++) await Order.db.collection('products').insertOne({ storeId: new mongoose.Types.ObjectId(t.store._id), title: `p${i}` });
  assert.equal((await ta('/products', 'POST', { title: 'p51' })).status, 402);
});

test('webhook Stripe: chữ ký đúng mới kích hoạt gói; sai chữ ký hoặc quá cũ bị từ chối', async () => {
  const o = await signup('own7@t.com');
  const orgId = (await as(o.token)('/me')).json.org._id;
  const event = JSON.stringify({ type: 'checkout.session.completed', data: { object: { client_reference_id: orgId, metadata: { orgId, planKey: 'pro' }, customer: 'cus_1', subscription: 'sub_1' } } });
  const sign = (t, payload, secret = 'whsec_test') => `t=${t},v1=${crypto.createHmac('sha256', secret).update(`${t}.${payload}`).digest('hex')}`;
  const now = Math.floor(Date.now() / 1000);
  assert.equal((await call('/billing/webhook', { method: 'POST', raw: event, headers: { 'stripe-signature': sign(now, event, 'sai') } })).status, 400);
  assert.equal((await call('/billing/webhook', { method: 'POST', raw: event, headers: { 'stripe-signature': sign(now - 3600, event) } })).status, 400);
  assert.equal((await call('/billing/webhook', { method: 'POST', raw: event })).status, 400);
  assert.equal((await as(o.token)('/me')).json.subscription.planKey, 'trial'); // chưa đổi gì
  assert.equal((await call('/billing/webhook', { method: 'POST', raw: event, headers: { 'stripe-signature': sign(now, event) } })).status, 200);
  const sub = (await as(o.token)('/me')).json.subscription;
  assert.equal(sub.planKey, 'pro'); assert.equal(sub.status, 'active'); assert.equal(sub.stripeSubscriptionId, 'sub_1');
  const failed = JSON.stringify({ type: 'invoice.payment_failed', data: { object: { subscription: 'sub_1' } } });
  await call('/billing/webhook', { method: 'POST', raw: failed, headers: { 'stripe-signature': sign(now, failed) } });
  assert.equal((await as(o.token)('/me')).json.active, false); // trả tiền lỗi thì khóa ghi
});
