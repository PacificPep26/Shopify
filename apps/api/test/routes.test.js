import test, { before, after } from 'node:test';
import assert from 'node:assert';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';

// Hợp đồng route: mọi endpoint mà admin gọi (docs/UI_CONTRACT.md) phải tồn tại, tránh mất route khi sửa app.js.
let mem, server, base, A, B;
before(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri());
  server = createApp().listen(0);
  base = `http://localhost:${server.address().port}/api`;
  A = (await call('/auth/register', { method: 'POST', body: { email: 'a@r.com', password: 'secret123', storeName: 'A' } })).json;
  B = (await call('/auth/register', { method: 'POST', body: { email: 'b@r.com', password: 'secret123', storeName: 'B' } })).json;
});
after(async () => { server.close(); await mongoose.disconnect(); await mem.stop(); });
const call = async (path, { token, method = 'GET', body } = {}) => {
  const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) }, body: body && JSON.stringify(body) });
  return { status: r.status, json: await r.json().catch(() => null) };
};

test('mọi route GET của admin trả 200 JSON mảng/đối tượng, không 404', async () => {
  for (const p of ['/products', '/collections', '/customers', '/discounts', '/orders', '/draft-orders', '/abandoned-checkouts', '/theme', '/settings', '/me', '/staff', '/billing']) {
    const r = await call(p, { token: A.token });
    assert.equal(r.status, 200, `${p} trả ${r.status}`);
    assert.notEqual(r.json, null, `${p} không trả JSON`);
  }
});

test('bộ sưu tập: CRUD đủ và cách ly cửa hàng; khách hàng chỉ thấy của mình', async () => {
  const c = (await call('/collections', { token: A.token, method: 'POST', body: { title: 'Kính râm', imageUrl: 'https://x/y.png', storeId: 'hack' } })).json;
  assert.equal(c.title, 'Kính râm');
  assert.notEqual(String(c.storeId), 'hack'); // không cho client chọn storeId
  assert.equal((await call(`/collections/${c._id}`, { token: A.token, method: 'PUT', body: { title: 'Mới' } })).json.title, 'Mới');
  assert.equal((await call(`/collections/${c._id}`, { token: B.token })).status, 404);
  assert.equal((await call(`/collections/${c._id}`, { token: B.token, method: 'DELETE' })).status, 404);
  assert.equal((await call(`/collections/${c._id}`, { token: A.token, method: 'DELETE' })).status, 204);
  await call(`/shop/${A.store.slug}/orders`, { method: 'POST', body: { items: [] } }); // giỏ rỗng 400, không tạo khách
  assert.equal((await call('/customers', { token: B.token })).json.length, 0);
});

test('chế độ miễn phí (mặc định): không dùng thử, không khóa, giới hạn gói Miễn phí, ẩn thanh toán', async () => {
  const me = (await call('/me', { token: A.token })).json;
  assert.equal(me.plan.name, 'Miễn phí'); assert.equal(me.active, true); assert.equal(me.billingEnabled, false);
  assert.equal(me.subscription.status, 'active'); assert.ok(!me.subscription.trialEndsAt);
  const s2 = await call('/stores', { token: A.token, method: 'POST', body: { name: 'Shop 2' } });
  const s3 = await call('/stores', { token: A.token, method: 'POST', body: { name: 'Shop 3' } });
  assert.deepEqual([s2.status, s3.status], [201, 201]);
  assert.equal((await call('/stores', { token: A.token, method: 'POST', body: { name: 'Shop 4' } })).status, 402); // tối đa 3
  const { Subscription } = await import('../src/models.js');
  await Subscription.updateMany({}, { status: 'canceled' }); // dữ liệu cũ hết hạn cũng không bị khóa khi chưa thu phí
  assert.equal((await call('/products', { token: A.token, method: 'POST', body: { title: 'x' } })).status, 201);
});

test('phân trang: mặc định trả mảng, X-Total-Count đủ, page/limit hoạt động, giới hạn tối đa, danh sách đơn nhẹ', async () => {
  const C = (await call('/auth/register', { method: 'POST', body: { email: 'page@r.com', password: 'secret123', storeName: 'Page' } })).json; // tài khoản riêng, dữ liệu sạch
  const mk = (i) => call('/products', { token: C.token, method: 'POST', body: { title: `SP ${String(i).padStart(2, '0')}`, status: 'active', variants: [{ title: 'V', price: 100, inventoryQty: null }] } }).then((r) => r.json);
  const ps = []; for (let i = 0; i < 7; i++) ps.push(await mk(i));
  const raw = (p, token = C.token) => fetch(base + p, { headers: { authorization: `Bearer ${token}` } });
  let r = await raw('/products'); assert.equal(r.headers.get('x-total-count'), '7'); assert.equal((await r.json()).length, 7);
  r = await raw('/products?limit=3&page=2'); const page2 = await r.json();
  assert.equal(page2.length, 3); assert.equal(r.headers.get('x-page'), '2'); assert.equal(r.headers.get('x-limit'), '3');
  assert.deepEqual(page2.map((x) => x.title), ['SP 03', 'SP 04', 'SP 05']); // thứ tự ổn định
  assert.equal((await (await raw('/products?limit=3&page=3')).json()).length, 1);
  assert.equal((await (await raw('/products?limit=3&page=99')).json()).length, 0);
  assert.equal((await raw('/products?limit=99999')).headers.get('x-limit'), '500');
  assert.equal((await raw('/products?limit=abc&page=-1')).headers.get('x-limit'), '200');
  assert.equal((await raw('/products?limit[$gt]=1')).status, 200);
  assert.equal((await raw('/products', B.token)).headers.get('x-total-count'), '0'); // cách ly cửa hàng
  const sp = await fetch(`${base}/shop/${C.store.slug}/products?limit=2`); assert.equal(sp.headers.get('x-total-count'), '7'); assert.equal((await sp.json()).length, 2);
  const p = ps[0];
  await call(`/shop/${C.store.slug}/orders`, { method: 'POST', body: { items: [{ productId: p._id, variantId: p.variants[0]._id, qty: 1 }], customer: { email: 'a@b.vn' } } });
  const orders = await (await raw('/orders')).json();
  assert.equal(orders.length, 1); assert.equal(orders[0].events, undefined); assert.equal(orders[0].fulfillments, undefined); // danh sách không kèm dữ liệu nặng
  assert.ok((await call(`/orders/${orders[0]._id}`, { token: C.token })).json.events.length >= 1); // chi tiết vẫn đủ
});
