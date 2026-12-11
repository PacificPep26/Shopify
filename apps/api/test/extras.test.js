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
  A = (await call('/auth/register', { method: 'POST', body: { email: 'a@e.com', password: 'secret123', storeName: 'Shop A' } })).json;
  B = (await call('/auth/register', { method: 'POST', body: { email: 'b@e.com', password: 'secret123', storeName: 'Shop B' } })).json;
});
after(async () => { server.close(); await mongoose.disconnect(); await mem.stop(); });

const call = async (path, { token, method = 'GET', body } = {}) => {
  const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) }, body: body && JSON.stringify(body) });
  return { status: r.status, json: await r.json().catch(() => null) };
};
const a = (path, method, body) => call(path, { token: A.token, method, body });
const mk = (v = {}) => a('/products', 'POST', { title: 'SP', status: 'active', vendor: 'Ray', productType: 'Kính', tags: ['hot'], seo: { title: 'T' }, variants: [{ title: 'V', price: 100, inventoryQty: 5, barcode: '893', ...v }] }).then((r) => r.json);
const stock = async (p) => (await a(`/products/${p._id}`)).json.variants[0].inventoryQty;

test('trường sản phẩm kiểu Shopify được lưu', async () => {
  const p = await mk();
  assert.equal(p.vendor, 'Ray'); assert.deepEqual(p.tags, ['hot']); assert.equal(p.seo.title, 'T'); assert.equal(p.variants[0].barcode, '893');
});

test('bán khi hết hàng: bật thì cho vượt kho, tắt thì 409', async () => {
  const off = await mk(); const on = await mk({ allowOversell: true, inventoryQty: 1 });
  const buy = (p, qty) => call(`/shop/${A.store.slug}/orders`, { method: 'POST', body: { items: [{ productId: p._id, variantId: p.variants[0]._id, qty }] } });
  assert.equal((await buy(off, 9)).status, 409);
  assert.equal((await buy(on, 3)).status, 201);
  assert.equal(await stock(on), -2);
});

test('đơn nháp: giá riêng, trừ kho khi hoàn tất, hoàn tất hai lần chỉ ra một đơn, cách ly store', async () => {
  const p = await mk(); // kho 5
  const d = (await a('/draft-orders', 'POST', { items: [{ productId: p._id, variantId: p.variants[0]._id, qty: 2, price: 80 }], customer: { name: 'Zalo', email: 'z@x.com' } })).json;
  assert.equal(await stock(p), 5); // nháp chưa trừ kho
  assert.equal((await call(`/draft-orders/${d._id}`, { token: B.token })).status, 404);
  assert.equal((await call(`/draft-orders/${d._id}/complete`, { token: B.token, method: 'POST', body: {} })).status, 404);
  const rs = await Promise.all([a(`/draft-orders/${d._id}/complete`, 'POST', { paid: true }), a(`/draft-orders/${d._id}/complete`, 'POST', { paid: true })]);
  assert.deepEqual(rs.map((r) => r.status).sort(), [201, 404]);
  const order = rs.find((r) => r.status === 201).json;
  assert.equal(order.total, 160); // giá riêng 80 x 2
  assert.equal(order.financialStatus, 'paid');
  assert.equal(order.events[0].message, 'Tạo từ đơn nháp');
  assert.equal(await stock(p), 3);
  assert.equal((await a(`/draft-orders/${d._id}`, 'PUT', { note: 'x' })).status, 404); // nháp đã hoàn tất không sửa nữa
});

test('đơn nháp hết hàng thì giữ nguyên nháp để thử lại', async () => {
  const p = await mk({ inventoryQty: 1 });
  const d = (await a('/draft-orders', 'POST', { items: [{ productId: p._id, variantId: p.variants[0]._id, qty: 3 }] })).json;
  assert.equal((await a(`/draft-orders/${d._id}/complete`, 'POST', {})).status, 409);
  assert.equal((await a(`/draft-orders/${d._id}`)).json.status, 'open');
});

test('giỏ bỏ dở: lưu theo token, hết khi đặt hàng, không lộ sang store khác', async () => {
  const p = await mk();
  const items = [{ productId: p._id, variantId: p.variants[0]._id, qty: 1 }];
  const shop = `/shop/${A.store.slug}`;
  assert.equal((await call(`${shop}/checkouts`, { method: 'POST', body: { email: 'bad', items } })).status, 400);
  const c1 = (await call(`${shop}/checkouts`, { method: 'POST', body: { email: 'k@x.com', items } })).json;
  await call(`${shop}/checkouts`, { method: 'POST', body: { token: c1.token, email: 'k@x.com', items: [{ ...items[0], qty: 2 }] } }); // cập nhật cùng token
  const list = (await a('/abandoned-checkouts')).json;
  assert.equal(list.length, 1); assert.equal(list[0].items[0].qty, 2);
  assert.equal((await call('/abandoned-checkouts', { token: B.token })).json.length, 0);
  await call(`${shop}/orders`, { method: 'POST', body: { items, checkoutToken: c1.token } });
  assert.equal((await a('/abandoned-checkouts')).json.length, 0);
});

test('tra cứu đơn: cần đúng số đơn và email; không lộ trường nội bộ; không dò được đơn người khác', async () => {
  const p = await mk(); const shop = `/shop/${A.store.slug}`;
  const o = (await call(`${shop}/orders`, { method: 'POST', body: { items: [{ productId: p._id, variantId: p.variants[0]._id, qty: 1 }], customer: { name: 'K', email: 'Khach@X.com' } } })).json;
  await a(`/orders/${o._id}/fulfillments`, 'POST', { items: [{ itemId: o.items[0]._id, qty: 1 }], trackingNumber: 'VN123' });
  await a(`/orders/${o._id}/comments`, 'POST', { message: 'ghi chú nội bộ bí mật' });
  const r = await call(`${shop}/order-lookup`, { method: 'POST', body: { number: o.number, email: 'khach@x.com' } }); // không phân biệt hoa thường
  assert.equal(r.status, 200); assert.equal(r.json.shipments[0].trackingNumber, 'VN123'); assert.equal(r.json.fulfillmentStatus, 'fulfilled');
  const raw = JSON.stringify(r.json);
  for (const leak of ['ghi chú nội bộ', 'events', 'storeId', 'platformFee', 'totalPaid', '_id']) assert.ok(!raw.includes(leak), `lộ ${leak}`);
  const bad = [{ number: o.number, email: 'khac@x.com' }, { number: 999999, email: 'khach@x.com' }, { number: o.number }, { email: 'khach@x.com' }, { number: '1001; drop', email: 'khach@x.com' }];
  const rs = await Promise.all(bad.map((body) => call(`${shop}/order-lookup`, { method: 'POST', body })));
  assert.ok(rs.every((x) => x.status === 404 && x.json.error === 'không tìm thấy đơn hàng'));
  assert.equal((await call(`/shop/${B.store.slug}/order-lookup`, { method: 'POST', body: { number: o.number, email: 'khach@x.com' } })).status, 404); // cửa hàng khác
});
