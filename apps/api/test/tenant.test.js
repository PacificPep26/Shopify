import test, { before, after } from 'node:test';
import assert from 'node:assert';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';

let mem, server, base;
before(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri());
  server = createApp().listen(0);
  base = `http://localhost:${server.address().port}/api`;
});
after(async () => { server.close(); await mongoose.disconnect(); await mem.stop(); });

const call = async (path, { token, method = 'GET', body } = {}) => {
  const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) }, body: body && JSON.stringify(body) });
  return { status: r.status, json: await r.json().catch(() => null) };
};

test('store A không đọc/sửa được dữ liệu store B, và luồng đặt hàng', async () => {
  const a = (await call('/auth/register', { method: 'POST', body: { email: 'a@x.com', password: 'secret123', storeName: 'Kinh A' } })).json;
  const b = (await call('/auth/register', { method: 'POST', body: { email: 'b@x.com', password: 'secret123', storeName: 'Kinh B' } })).json;
  const p = (await call('/products', { token: a.token, method: 'POST', body: { title: 'Ray', price: 100, status: 'active' } })).json;

  assert.equal((await call('/products', { token: b.token })).json.length, 0);
  assert.equal((await call(`/products/${p._id}`, { token: b.token })).status, 404);
  assert.equal((await call(`/products/${p._id}`, { token: b.token, method: 'PUT', body: { title: 'hack' } })).status, 404);
  assert.equal((await call(`/products/${p._id}`, { token: b.token, method: 'DELETE' })).status, 404);
  assert.equal((await call('/products')).status, 401);

  const o = await call(`/shop/${a.store.slug}/orders`, { method: 'POST', body: { items: [{ productId: p._id, qty: 2, price: 1 }], customer: { name: 'K', email: 'k@x.com' } } });
  assert.equal(o.json.total, 200); // giá lấy từ DB, bỏ qua price client
  assert.equal((await call('/orders', { token: a.token })).json.length, 1);
  assert.equal((await call('/orders', { token: b.token })).json.length, 0);
  assert.equal((await call(`/shop/${b.store.slug}/products`)).json.length, 0);
});
