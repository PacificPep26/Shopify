import test, { before, after } from 'node:test';
import assert from 'node:assert';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';

let mem, server, base, A, B;
before(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri());
  server = createApp().listen(0);
  base = `http://localhost:${server.address().port}/api`;
  A = (await call('/auth/register', { method: 'POST', body: { email: 'a@c.com', password: 'secret123', storeName: 'Shop A' } })).json;
  B = (await call('/auth/register', { method: 'POST', body: { email: 'b@c.com', password: 'secret123', storeName: 'Shop B' } })).json;
});
after(async () => { server.close(); await mongoose.disconnect(); await mem.stop(); });

const call = async (path, { token, method = 'GET', body } = {}) => {
  const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) }, body: body && JSON.stringify(body) });
  return { status: r.status, json: await r.json().catch(() => null) };
};
const mk = (variants, extra = {}) => call('/products', { token: A.token, method: 'POST', body: { title: 'SP', status: 'active', variants, ...extra } }).then((r) => r.json);
const order = (body) => call(`/shop/${A.store.slug}/orders`, { method: 'POST', body });
const stock = async (id) => (await call(`/products/${id}`, { token: A.token })).json.variants.map((v) => v.inventoryQty);

test('biến thể: giá phẳng = giá thấp nhất, trừ kho, hết hàng trả 409', async () => {
  const p = await mk([{ title: 'Đen', sku: 'D', price: 200, inventoryQty: 3 }, { title: 'Nâu', sku: 'N', price: 150, inventoryQty: 1 }]);
  assert.equal(p.price, 150);
  assert.equal((await order({ items: [{ productId: p._id, qty: 1 }] })).status, 400); // thiếu biến thể
  const o = await order({ items: [{ productId: p._id, variantId: p.variants[0]._id, qty: 2 }] });
  assert.equal(o.json.total, 400);
  assert.deepEqual(await stock(p._id), [1, 1]);
  assert.equal((await order({ items: [{ productId: p._id, variantId: p.variants[0]._id, qty: 2 }] })).status, 409);
});

test('một dòng hết hàng thì hoàn lại kho các dòng trước đó', async () => {
  const p = await mk([{ title: 'X', price: 10, inventoryQty: 5 }]);
  const q = await mk([{ title: 'Y', price: 10, inventoryQty: 0 }]);
  const r = await order({ items: [{ productId: p._id, variantId: p.variants[0]._id, qty: 2 }, { productId: q._id, variantId: q.variants[0]._id, qty: 1 }] });
  assert.equal(r.status, 409);
  assert.deepEqual(await stock(p._id), [5]);
});

test('đặt song song không bán lố kho', async () => {
  const p = await mk([{ title: 'Z', price: 10, inventoryQty: 3 }]);
  const rs = await Promise.all(Array.from({ length: 8 }, () => order({ items: [{ productId: p._id, variantId: p.variants[0]._id, qty: 1 }] })));
  assert.equal(rs.filter((r) => r.status === 201).length, 3);
  assert.deepEqual(await stock(p._id), [0]);
});

test('hủy đơn cộng lại kho đúng một lần; số đơn tăng dần; cách ly store', async () => {
  const p = await mk([{ title: 'H', price: 10, inventoryQty: 4 }]);
  const o1 = (await order({ items: [{ productId: p._id, variantId: p.variants[0]._id, qty: 3 }] })).json;
  const o2 = (await order({ items: [{ productId: p._id, variantId: p.variants[0]._id, qty: 1 }] })).json;
  assert.equal(o2.number, o1.number + 1);
  assert.equal((await call(`/orders/${o1._id}/cancel`, { token: B.token, method: 'POST' })).status, 404); // store khác
  assert.equal((await call(`/orders/${o1._id}/cancel`, { token: A.token, method: 'POST' })).status, 200);
  assert.equal((await call(`/orders/${o1._id}/cancel`, { token: A.token, method: 'POST' })).status, 404); // hủy lần hai
  assert.deepEqual(await stock(p._id), [3]);
  const paid = await call(`/orders/${o2._id}`, { token: A.token, method: 'PUT', body: { financialStatus: 'paid', fulfillmentStatus: 'fulfilled', total: 1 } });
  assert.equal(paid.json.financialStatus, 'paid');
  assert.equal(paid.json.total, 10); // không cho sửa tổng tiền
});

test('mã giảm giá: phần trăm, cố định, tối thiểu, giới hạn lượt, sai mã', async () => {
  const p = await mk([{ title: 'G', price: 100, inventoryQty: null }]);
  const item = [{ productId: p._id, variantId: p.variants[0]._id, qty: 2 }]; // 200
  const d = (body) => call('/discounts', { token: A.token, method: 'POST', body }).then((r) => r.json);
  await d({ code: 'sale10', type: 'percentage', value: 10 });
  await d({ code: 'MIN500', type: 'fixed', value: 50, minSubtotal: 500 });
  await d({ code: 'ONCE', type: 'fixed', value: 30, usageLimit: 1 });
  assert.equal((await order({ items: item, discountCode: 'Sale10' })).json.total, 180);
  assert.equal((await order({ items: item, discountCode: 'MIN500' })).status, 400);
  assert.equal((await order({ items: item, discountCode: 'NOPE' })).status, 400);
  assert.equal((await order({ items: item, discountCode: 'ONCE' })).json.total, 170);
  assert.equal((await order({ items: item, discountCode: 'ONCE' })).status, 400);
  assert.equal((await call(`/shop/${A.store.slug}/discounts/validate`, { method: 'POST', body: { code: 'sale10', subtotal: 1000 } })).json.amount, 100);
  assert.equal((await call(`/shop/${B.store.slug}/discounts/validate`, { method: 'POST', body: { code: 'sale10', subtotal: 1000 } })).status, 400); // mã của store khác
});
