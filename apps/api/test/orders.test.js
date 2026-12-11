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
  A = (await call('/auth/register', { method: 'POST', body: { email: 'a@o.com', password: 'secret123', storeName: 'Shop A' } })).json;
  B = (await call('/auth/register', { method: 'POST', body: { email: 'b@o.com', password: 'secret123', storeName: 'Shop B' } })).json;
});
after(async () => { server.close(); await mongoose.disconnect(); await mem.stop(); });

const call = async (path, { token, method = 'GET', body } = {}) => {
  const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) }, body: body && JSON.stringify(body) });
  return { status: r.status, json: await r.json().catch(() => null) };
};
const a = (path, method, body) => call(path, { token: A.token, method, body });
const mk = (qty = 10) => a('/products', 'POST', { title: 'SP', status: 'active', variants: [{ title: 'V', price: 100, inventoryQty: qty }] }).then((r) => r.json);
const place = async (p, qty, extra = {}) => (await call(`/shop/${A.store.slug}/orders`, { method: 'POST', body: { items: [{ productId: p._id, variantId: p.variants[0]._id, qty }], customer: { name: 'K', email: 'k@x.com' }, ...extra } })).json;
const stock = async (p) => (await a(`/products/${p._id}`)).json.variants[0].inventoryQty;

test('giao một phần rồi giao nốt, có mã vận đơn, không giao vượt', async () => {
  const p = await mk(); const o = await place(p, 3);
  assert.equal(o.events[0].type, 'created');
  const id = o.items[0]._id;
  const f1 = await a(`/orders/${o._id}/fulfillments`, 'POST', { items: [{ itemId: id, qty: 2 }], trackingNumber: 'GHN123', trackingCompany: 'GHN' });
  assert.equal(f1.json.fulfillmentStatus, 'partially_fulfilled');
  assert.equal(f1.json.fulfillments[0].trackingNumber, 'GHN123');
  assert.equal((await a(`/orders/${o._id}/fulfillments`, 'POST', { items: [{ itemId: id, qty: 2 }] })).status, 409);
  assert.equal((await a(`/orders/${o._id}/fulfillments`, 'POST', { items: [{ itemId: id, qty: -1 }] })).status, 400);
  assert.equal((await a(`/orders/${o._id}/fulfillments`, 'POST', { items: [{ itemId: id, qty: 1 }] })).json.fulfillmentStatus, 'fulfilled');
  assert.equal((await call(`/orders/${o._id}/fulfillments`, { token: B.token, method: 'POST', body: { items: [{ itemId: id, qty: 1 }] } })).status, 404);
});

test('hoàn tiền: chặn khi chưa trả, giới hạn số tiền, hoàn kho chọn lọc, trạng thái từng phần rồi toàn phần', async () => {
  const p = await mk(10); const o = await place(p, 4); // total 400, kho 6
  const id = o.items[0]._id;
  assert.equal((await a(`/orders/${o._id}/refunds`, 'POST', { amount: 10 })).status, 409); // chưa trả tiền
  await a(`/orders/${o._id}/mark-paid`, 'POST');
  assert.equal((await a(`/orders/${o._id}/mark-paid`, 'POST')).status, 409); // trả hai lần
  assert.equal((await a(`/orders/${o._id}/refunds`, 'POST', { amount: 401 })).status, 400);
  const r1 = await a(`/orders/${o._id}/refunds`, 'POST', { items: [{ itemId: id, qty: 1 }], restock: true, reason: 'lỗi' });
  assert.equal(r1.json.financialStatus, 'partially_refunded');
  assert.equal(r1.json.totalRefunded, 100);
  assert.equal(await stock(p), 7); // chỉ cộng lại 1
  const r2 = await a(`/orders/${o._id}/refunds`, 'POST', { items: [{ itemId: id, qty: 3 }], restock: false });
  assert.equal(r2.json.financialStatus, 'refunded');
  assert.equal(await stock(p), 7); // không hoàn kho
  assert.equal((await a(`/orders/${o._id}/refunds`, 'POST', { amount: 1 })).status, 400); // hết tiền để hoàn
});

test('hủy đơn: chặn khi đã giao; đơn đã trả thì tự hoàn; hoàn kho đúng phần chưa hoàn', async () => {
  const p = await mk(10); const o = await place(p, 2);
  await a(`/orders/${o._id}/fulfillments`, 'POST', { items: [{ itemId: o.items[0]._id, qty: 1 }] });
  assert.equal((await a(`/orders/${o._id}/cancel`, 'POST', {})).status, 409);
  const o2 = await place(p, 3); // kho 10-2-3=5
  await a(`/orders/${o2._id}/mark-paid`, 'POST');
  await a(`/orders/${o2._id}/refunds`, 'POST', { items: [{ itemId: o2.items[0]._id, qty: 1 }], restock: true }); // kho 6
  const c = await a(`/orders/${o2._id}/cancel`, 'POST', { reason: 'khách đổi ý' });
  assert.equal(c.json.financialStatus, 'refunded');
  assert.equal(c.json.totalRefunded, 300);
  assert.equal(await stock(p), 8); // 5 + 1 (hoàn lẻ) + 2 (phần còn lại), không cộng trùng
  assert.equal(c.json.events.at(-1).type, 'cancelled');
  assert.equal((await a(`/orders/${o2._id}/mark-paid`, 'POST')).status, 409); // đơn hủy không thao tác nữa
});

test('đóng/mở, ghi chú, thẻ; không sửa được tiền qua PATCH', async () => {
  const p = await mk(); const o = await place(p, 1);
  assert.ok((await a(`/orders/${o._id}/close`, 'POST')).json.closedAt);
  assert.equal((await a(`/orders/${o._id}/open`, 'POST')).json.closedAt, null);
  assert.equal((await a(`/orders/${o._id}/comments`, 'POST', { message: '  ' })).status, 400);
  assert.equal((await a(`/orders/${o._id}/comments`, 'POST', { message: 'gọi khách' })).json.events.at(-1).message, 'gọi khách');
  const r = await a(`/orders/${o._id}`, 'PATCH', { note: 'giao giờ hành chính', tags: ['vip'], total: 1, financialStatus: 'paid' });
  assert.equal(r.json.note, 'giao giờ hành chính');
  assert.equal(r.json.total, 100);
  assert.equal(r.json.financialStatus, 'pending');
});

test('phí ship và thuế tính ở server; giá đã gồm thuế thì không cộng thêm', async () => {
  const p = await mk();
  assert.equal((await a('/settings', 'PUT', { taxRate: 2, shipping: { flatRate: 0 } })).status, 400);
  await a('/settings', 'PUT', { taxRate: 0.1, taxesIncluded: false, shipping: { flatRate: 30, freeOver: 500 } });
  let o = await place(p, 2); // 200 + ship 30 + thuế 20
  assert.deepEqual([o.shippingTotal, o.taxTotal, o.total], [30, 20, 250]);
  o = await place(p, 5); // 500 >= freeOver
  assert.deepEqual([o.shippingTotal, o.taxTotal, o.total], [0, 50, 550]);
  await a('/settings', 'PUT', { taxRate: 0.1, taxesIncluded: true, shipping: { flatRate: 0 } });
  o = await place(p, 1); // 100 đã gồm thuế: thuế = 9, tổng vẫn 100
  assert.deepEqual([o.taxTotal, o.total], [9, 100]);
  assert.equal((await call('/settings', { token: B.token })).json.taxRate, 0); // cài đặt cách ly theo store
});

test('hai yêu cầu hoàn tiền song song không vượt số đã trả', async () => {
  const p = await mk(); const o = await place(p, 2); // 200
  await a(`/orders/${o._id}/mark-paid`, 'POST');
  const rs = await Promise.all([a(`/orders/${o._id}/refunds`, 'POST', { amount: 150 }), a(`/orders/${o._id}/refunds`, 'POST', { amount: 150 })]);
  const st = rs.map((r) => r.status).sort();
  assert.equal(st[0], 201);
  assert.ok([400, 409].includes(st[1]), `trạng thái thứ hai: ${st[1]}`); // 400 nếu đọc sau, 409 nếu đụng phiên bản
  assert.equal((await a(`/orders/${o._id}`)).json.totalRefunded, 150);
});
