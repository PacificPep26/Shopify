import test, { before, after } from 'node:test';
import assert from 'node:assert';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';

let mem, server, base, sent = [], failMail = false;
before(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri());
  server = createApp({ mailer: async (m) => { if (failMail) throw new Error('smtp down'); sent.push(m); } }).listen(0);
  base = `http://localhost:${server.address().port}/api`;
});
after(async () => { server.close(); await mongoose.disconnect(); await mem.stop(); });

const call = async (path, { token, method = 'GET', body, raw, type } = {}) => {
  const r = await fetch(base + path, { method, headers: { ...(!raw && { 'content-type': 'application/json' }), ...(raw && { 'content-type': type }), ...(token && { authorization: `Bearer ${token}` }) }, body: raw ?? (body && JSON.stringify(body)) });
  const ct = r.headers.get('content-type') || '';
  return { status: r.status, headers: r.headers, json: ct.includes('json') ? await r.json().catch(() => null) : null, buf: Buffer.from(await r.arrayBuffer().catch(() => [])) };
};
const tick = () => new Promise((r) => setTimeout(r, 30));
const signup = (email) => call('/auth/register', { method: 'POST', body: { email, password: 'secret123', storeName: 'Shop <b>X</b>' } }).then((r) => r.json);

test('email: xác nhận đơn, giao hàng, hoàn tiền, hủy; escape HTML; lỗi gửi không làm hỏng đơn', async () => {
  sent.length = 0;
  const o = await signup('m1@t.com'); const a = (p, m, b) => call(p, { token: o.token, method: m, body: b });
  const p = (await a('/products', 'POST', { title: 'SP', status: 'active', variants: [{ title: 'V', price: 1000, inventoryQty: 9 }] })).json.constructor === Object ? (await a('/products')).json[0] : null;
  const order = (await call(`/shop/${o.store.slug}/orders`, { method: 'POST', body: { items: [{ productId: p._id, variantId: p.variants[0]._id, qty: 2 }], customer: { name: '<script>alert(1)</script>', email: 'k@t.com' } } })).json;
  await tick();
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, 'k@t.com'); assert.match(sent[0].subject, new RegExp(`#${order.number}`));
  assert.ok(!sent[0].html.includes('<script>'), 'tên khách phải được escape');
  assert.ok(sent[0].html.includes('&lt;script&gt;'));
  assert.ok(sent[0].html.includes('Shop &lt;b&gt;X&lt;/b&gt;'));
  await a(`/orders/${order._id}/fulfillments`, 'POST', { items: [{ itemId: order.items[0]._id, qty: 1 }], trackingNumber: 'GHN9' });
  await a(`/orders/${order._id}/mark-paid`, 'POST');
  await a(`/orders/${order._id}/refunds`, 'POST', { amount: 100, reason: 'lỗi' });
  await tick();
  assert.deepEqual(sent.map((m) => m.type), ['order_confirmation', 'shipping_confirmation', 'refund']);
  assert.ok(sent[1].html.includes('GHN9'));
  const o2 = (await call(`/shop/${o.store.slug}/orders`, { method: 'POST', body: { items: [{ productId: p._id, variantId: p.variants[0]._id, qty: 1 }], customer: { email: 'k2@t.com' } } })).json;
  await a(`/orders/${o2._id}/cancel`, 'POST', { reason: 'hết hàng' });
  await call(`/shop/${o.store.slug}/orders`, { method: 'POST', body: { items: [{ productId: p._id, variantId: p.variants[0]._id, qty: 1 }] } }); // không email: không gửi
  await tick();
  assert.deepEqual(sent.map((m) => m.type), ['order_confirmation', 'shipping_confirmation', 'refund', 'order_confirmation', 'cancel']);
  failMail = true;
  const r = await call(`/shop/${o.store.slug}/orders`, { method: 'POST', body: { items: [{ productId: p._id, variantId: p.variants[0]._id, qty: 1 }], customer: { email: 'k3@t.com' } } });
  assert.equal(r.status, 201); // gửi mail lỗi nhưng đơn vẫn tạo
  failMail = false;
});

test('mời nhân viên gửi email chứa liên kết', async () => {
  sent.length = 0;
  const o = await signup('m2@t.com');
  const r = await call('/staff/invite', { token: o.token, method: 'POST', body: { email: 'nv@t.com', role: 'staff' } });
  await tick();
  assert.equal(sent[0].to, 'nv@t.com');
  assert.ok(sent[0].html.includes(`accept-invite?token=${r.json.inviteToken}`));
});

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32, 1)]);
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(32, 2)]);

test('upload ảnh: kiểm chữ ký byte, từ chối SVG/HTML/giả mạo, tối đa 2MB, phục vụ đúng loại', async () => {
  const o = await signup('u1@t.com');
  const up = (buf, type = 'image/png', token = o.token) => call('/uploads', { token, method: 'POST', raw: buf, type });
  const r = await up(PNG);
  assert.equal(r.status, 201); assert.equal(r.json.contentType, 'image/png');
  const got = await call(r.json.url.replace('/api', ''));
  assert.equal(got.status, 200); assert.equal(got.headers.get('content-type'), 'image/png'); assert.deepEqual(got.buf, PNG);
  assert.match(got.headers.get('cache-control'), /immutable/);
  assert.equal(got.headers.get('x-content-type-options'), 'nosniff');
  assert.equal((await up(JPG, 'image/jpeg')).json.contentType, 'image/jpeg');
  assert.equal((await up(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), 'image/svg+xml')).status, 415);
  assert.equal((await up(Buffer.from('<html><script>alert(1)</script></html>'), 'image/png')).status, 415); // khai báo PNG nhưng nội dung là HTML
  assert.equal((await up(Buffer.alloc(0))).status, 400);
  assert.equal((await up(Buffer.concat([PNG, Buffer.alloc(3 * 1024 * 1024)]))).status, 413);
  assert.equal((await up(PNG, 'image/png', null)).status, 401); // phải đăng nhập
  assert.equal((await call('/auth/login', { method: 'POST', raw: '{khong-phai-json', type: 'application/json' })).status, 400); // JSON hỏng không phải lỗi 500
  assert.equal((await call('/uploads/not-an-id')).status, 404);
  assert.equal((await call('/uploads/6b0e342a75c6a2779e246fec')).status, 404);
});
