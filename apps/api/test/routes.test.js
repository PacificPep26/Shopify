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
  A = (await call('/auth/register', { method: 'POST', body: { email: 'a@r.com', password: 'secret1', storeName: 'A' } })).json;
  B = (await call('/auth/register', { method: 'POST', body: { email: 'b@r.com', password: 'secret1', storeName: 'B' } })).json;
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
