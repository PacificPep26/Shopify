import test, { before, after } from 'node:test';
import assert from 'node:assert';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { Order, Discount, IdempotencyClaim } from '../src/models.js';

let mem, server, base, A, B;
before(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri());
  server = createApp().listen(0);
  base = `http://localhost:${server.address().port}/api`;
  A = await signup('a@idem.vn'); B = await signup('b@idem.vn');
  await Promise.all([Order.init(), IdempotencyClaim.init()]); // bảo đảm chỉ mục unique đã được tạo trước khi chạy song song
});
after(async () => { server.close(); await mongoose.disconnect(); await mem.stop(); });

const call = async (path, { token, method = 'GET', body, headers = {} } = {}) => {
  const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }), ...headers }, body: body && JSON.stringify(body) });
  return { status: r.status, json: await r.json().catch(() => null) };
};
async function signup(email) { return (await call('/auth/register', { method: 'POST', body: { email, password: 'matkhau-123', storeName: 'S' } })).json; }
const mk = (S, qty = 10) => call('/products', { token: S.token, method: 'POST', body: { title: 'SP', status: 'active', variants: [{ title: 'V', price: 100000, inventoryQty: qty }] } }).then((r) => r.json);
const stock = async (S, p) => (await call(`/products/${p._id}`, { token: S.token })).json.variants[0].inventoryQty;
const order = (S, p, key, extra = {}) => call(`/shop/${S.store.slug}/orders`, { method: 'POST', headers: key ? { 'idempotency-key': key } : {}, body: { items: [{ productId: p._id, variantId: p.variants[0]._id, qty: 2 }], customer: { email: 'k@x.vn' }, ...extra } });

test('bấm đặt hàng nhiều lần song song cùng khóa: đúng một đơn, kho trừ một lần, mọi phản hồi cùng số đơn', async () => {
  const p = await mk(A, 10);
  const rs = await Promise.all(Array.from({ length: 6 }, () => order(A, p, 'khoa-bam-dup-0001')));
  assert.ok(rs.every((r) => [200, 201].includes(r.status)), rs.map((r) => r.status).join());
  assert.equal(rs.filter((r) => r.status === 201).length, 1, 'chỉ một yêu cầu được tạo đơn mới');
  assert.equal(new Set(rs.map((r) => r.json.number)).size, 1, 'mọi phản hồi phải cùng một đơn');
  assert.equal(await Order.countDocuments({ storeId: A.store._id, idempotencyKey: 'khoa-bam-dup-0001' }), 1);
  assert.equal(await stock(A, p), 8, 'kho chỉ trừ 2, không phải 12');
});

test('gửi lại sau khi đã thành công trả đúng đơn cũ (kể cả hướng dẫn chuyển khoản); khóa khác thì ra đơn mới; không khóa vẫn chạy như cũ', async () => {
  const p = await mk(A, 10);
  await call('/settings', { token: A.token, method: 'PUT', body: { taxRate: 0, shipping: { flatRate: 0 }, payments: { cod: { enabled: true }, bankTransfer: { enabled: true, bankCode: 'VCB', accountNumber: '0123456789', accountName: 'NGUYEN VAN A' } } } });
  const first = await order(A, p, 'khoa-chuyen-khoan-1', { paymentMethod: 'bank_transfer' });
  assert.equal(first.status, 201);
  const again = await order(A, p, 'khoa-chuyen-khoan-1', { paymentMethod: 'bank_transfer' });
  assert.equal(again.status, 200); assert.equal(again.json.number, first.json.number);
  assert.equal(again.json.paymentInstructions.reference, first.json.paymentInstructions.reference);
  assert.equal(await stock(A, p), 8);
  const other = await order(A, p, 'khoa-chuyen-khoan-2', { paymentMethod: 'bank_transfer' });
  assert.equal(other.status, 201); assert.notEqual(other.json.number, first.json.number);
  const a = await order(A, p), b = await order(A, p); // không gửi khóa: hành vi cũ, mỗi lần một đơn
  assert.deepEqual([a.status, b.status], [201, 201]);
  assert.equal(await stock(A, p), 2);
});

test('khóa chỉ có hiệu lực trong từng cửa hàng; khóa sai định dạng bị từ chối', async () => {
  const pa = await mk(A), pb = await mk(B);
  const ra = await order(A, pa, 'khoa-dung-chung-01'); const rb = await order(B, pb, 'khoa-dung-chung-01');
  assert.deepEqual([ra.status, rb.status], [201, 201]); // cửa hàng khác dùng cùng khóa vẫn tạo đơn của mình
  assert.notEqual(String(ra.json.storeId), String(rb.json.storeId));
  for (const bad of ['ngan', 'x'.repeat(65), 'co khoang trang!!', '$ne{}']) assert.equal((await order(A, pa, bad)).status, 400, bad);
});

test('đặt hàng thất bại vì không giao được tới tỉnh thì KHÔNG mất lượt dùng mã giảm giá và không trừ kho', async () => {
  const p = await mk(A, 10);
  await call('/settings', { token: A.token, method: 'PUT', body: { taxRate: 0, shipping: { flatRate: 0, zones: [{ name: 'Chỉ Hà Nội', provinces: ['Hà Nội'], flatRate: 20000 }] }, payments: { cod: { enabled: true } } } });
  const d = (await call('/discounts', { token: A.token, method: 'POST', body: { code: 'GIAM10', type: 'percentage', value: 10, usageLimit: 1 } })).json;
  const no = await order(A, p, 'khoa-khong-giao-duoc', { discountCode: 'GIAM10', customer: { province: 'Huế' } });
  assert.equal(no.status, 400); assert.match(no.json.error, /Chưa hỗ trợ giao hàng/);
  assert.equal((await Discount.findById(d._id)).usedCount, 0, 'mã không được tính lượt dùng khi đơn thất bại');
  assert.equal(await stock(A, p), 10);
  const ok = await order(A, p, 'khoa-giao-duoc-0001', { discountCode: 'GIAM10', customer: { province: 'Hà Nội' } });
  assert.equal(ok.status, 201); assert.equal(ok.json.discountTotal, 20000);
  assert.equal((await Discount.findById(d._id)).usedCount, 1);
  assert.equal((await order(A, p, 'khoa-het-luot-0001', { discountCode: 'GIAM10', customer: { province: 'Hà Nội' } })).status, 400); // hết lượt, đúng giới hạn 1
  assert.equal((await Discount.findById(d._id)).usedCount, 1);
});

test('đơn thất bại nhả khóa: thử lại cùng khóa sau khi sửa lỗi thì thành công', async () => {
  const p = await mk(A, 10);
  await call('/settings', { token: A.token, method: 'PUT', body: { taxRate: 0, shipping: { flatRate: 0, zones: [{ name: 'Chỉ Hà Nội', provinces: ['Hà Nội'], flatRate: 20000 }] }, payments: { cod: { enabled: true } } } });
  const key = 'khoa-thu-lai-sau-loi';
  assert.equal((await order(A, p, key, { customer: { province: 'Huế' } })).status, 400);
  assert.equal(await IdempotencyClaim.countDocuments({ storeId: A.store._id, key }), 0, 'khóa phải được nhả khi thất bại');
  const retry = await order(A, p, key, { customer: { province: 'Hà Nội' } });
  assert.equal(retry.status, 201);
  assert.equal(await stock(A, p), 8);
  assert.equal((await order(A, p, key, { customer: { province: 'Hà Nội' } })).status, 200); // giờ là gửi lại sau thành công
});
