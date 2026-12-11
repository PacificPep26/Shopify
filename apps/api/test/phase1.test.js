import test, { before, after } from 'node:test';
import assert from 'node:assert';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { sendAbandonedReminders } from '../src/extras.js';
import { shippingFor, fold } from '../src/pricing.js';

let mem, server, base, A, B, sent = [];
before(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri());
  server = createApp({ mailer: async (m) => { sent.push(m); } }).listen(0);
  base = `http://localhost:${server.address().port}/api`;
  A = await signup('a@p1.com'); B = await signup('b@p1.com');
});
after(async () => { server.close(); await mongoose.disconnect(); await mem.stop(); });

const call = async (path, { token, method = 'GET', body, headers = {} } = {}) => {
  const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }), ...headers }, body: body && JSON.stringify(body) });
  return { status: r.status, json: await r.json().catch(() => null) };
};
async function signup(email) { return (await call('/auth/register', { method: 'POST', body: { email, password: 'secret123', storeName: 'Shop' } })).json; }
const a = (p, m, b) => call(p, { token: A.token, method: m, body: b });
const shopA = `/shop/${A ? '' : ''}`;
const sp = (path, o = {}) => call(`/shop/${A.store.slug}${path}`, o);
const tick = () => new Promise((r) => setTimeout(r, 40));
const mk = (v = {}) => a('/products', 'POST', { title: 'SP', status: 'active', variants: [{ title: 'V', price: 100000, inventoryQty: 10, weight: 0.5, ...v }] }).then((r) => r.json);
const item = (p, qty = 1) => ({ productId: p._id, variantId: p.variants[0]._id, qty });
const settings = (over = {}) => ({ taxRate: 0, taxesIncluded: false, shipping: { flatRate: 0 }, ...over });

test('pricing: tên tỉnh không phân biệt dấu/hoa thường; khu vực mặc định; miễn phí; theo cân nặng; không giao được', () => {
  assert.equal(fold('Hà Nội'), 'ha noi'); assert.equal(fold('Đà Nẵng'), 'da nang');
  const sh = { zones: [{ name: 'HN', provinces: ['Hà Nội'], flatRate: 30000, perKg: 0, includedKg: 0, freeOver: 500000 }, { name: 'Còn lại', provinces: [], flatRate: 40000, perKg: 5000, includedKg: 1 }] };
  assert.equal(shippingFor(sh, { base: 100000, province: 'HA NOI' }).amount, 30000);
  assert.equal(shippingFor(sh, { base: 600000, province: 'hà nội' }).amount, 0);
  assert.equal(shippingFor(sh, { base: 100000, weightKg: 3, province: 'Cần Thơ' }).amount, 40000 + 5000 * 2); // 3kg, 1kg đã gồm
  assert.equal(shippingFor(sh, { base: 100000, weightKg: 0.2, province: 'Cần Thơ' }).amount, 40000);
  assert.ok(shippingFor({ zones: [{ name: 'HN', provinces: ['Hà Nội'], flatRate: 1 }] }, { base: 1, province: 'Huế' }).error);
  assert.ok(shippingFor({ zones: [{ name: 'HN', provinces: ['Hà Nội'], flatRate: 1 }] }, { base: 1 }).error);
  assert.equal(shippingFor({ flatRate: 25000, freeOver: 200000 }, { base: 100000 }).amount, 25000); // cấu hình cũ không khu vực
});

test('cài đặt: kiểm hợp lệ thanh toán và khu vực giao hàng', async () => {
  const bad = (over) => a('/settings', 'PUT', settings(over)).then((r) => r.status);
  assert.equal(await bad({ payments: { cod: { enabled: false }, bankTransfer: { enabled: false } } }), 400); // phải còn ít nhất một cách trả
  assert.equal(await bad({ payments: { bankTransfer: { enabled: true, bankCode: 'VCB', accountNumber: '12', accountName: 'X' } } }), 400);
  assert.equal(await bad({ payments: { bankTransfer: { enabled: true, bankCode: 'V C B', accountNumber: '123456789', accountName: 'X' } } }), 400);
  assert.equal(await bad({ shipping: { flatRate: -1 } }), 400);
  assert.equal(await bad({ shipping: { flatRate: 0, zones: [{ name: '', provinces: [] }] } }), 400);
  assert.equal(await bad({ shipping: { flatRate: 0, zones: Array.from({ length: 21 }, (_, i) => ({ name: `z${i}` })) } }), 400);
  assert.equal(await bad({ shipping: { flatRate: 0, zones: [{ name: 'x', perKg: 'abc' }] } }), 400);
  assert.equal((await call('/settings', { token: B.token, method: 'PUT', body: settings({ shipping: { flatRate: 7 } }) })).status, 200);
  assert.equal((await call('/settings', { token: A.token })).json.shipping.flatRate, 0); // cửa hàng khác không bị ảnh hưởng
});

test('thanh toán: COD mặc định; chuyển khoản có QR + mã tham chiếu; phương thức tắt bị từ chối; tra cứu thấy hướng dẫn', async () => {
  const p = await mk();
  const o1 = await sp('/orders', { method: 'POST', body: { items: [item(p)], customer: { email: 'k@x.com' } } });
  assert.equal(o1.json.payment.method, 'cod'); assert.equal(o1.json.paymentInstructions, undefined);
  assert.equal((await sp('/orders', { method: 'POST', body: { items: [item(p)], paymentMethod: 'bank_transfer' } })).status, 400); // chưa bật
  assert.equal((await sp('/orders', { method: 'POST', body: { items: [item(p)], paymentMethod: 'bitcoin' } })).status, 400);
  const st = await a('/settings', 'PUT', settings({ payments: { cod: { enabled: true }, bankTransfer: { enabled: true, bankCode: 'VCB', accountNumber: '0123456789', accountName: 'NGUYEN VAN A', note: 'Ghi mã đơn' } } }));
  assert.equal(st.status, 200);
  const pub = (await sp('')).json.settings;
  assert.deepEqual(pub.payments, { cod: true, bankTransfer: true });
  assert.ok(!JSON.stringify(pub).includes('0123456789'), 'không được lộ số tài khoản trong cài đặt công khai');
  const o2 = (await sp('/orders', { method: 'POST', body: { items: [item(p, 2)], paymentMethod: 'bank_transfer', customer: { name: 'K', email: 'k@x.com' } } })).json;
  assert.equal(o2.payment.reference, `DH${o2.number}`);
  assert.equal(o2.paymentInstructions.amount, 200000);
  assert.ok(o2.paymentInstructions.qrUrl.startsWith('https://img.vietqr.io/image/VCB-0123456789-compact2.png?amount=200000&addInfo=DH'));
  const look = (await sp('/order-lookup', { method: 'POST', body: { number: o2.number, email: 'k@x.com' } })).json;
  assert.equal(look.paymentInstructions.accountNumber, '0123456789');
  assert.equal((await sp('/order-lookup', { method: 'POST', body: { number: o1.json.number, email: 'k@x.com' } })).json.paymentInstructions, undefined);
  await a('/settings', 'PUT', settings({ payments: { cod: { enabled: false }, bankTransfer: { enabled: true, bankCode: 'VCB', accountNumber: '0123456789', accountName: 'X' } } }));
  assert.equal((await sp('/orders', { method: 'POST', body: { items: [item(p)], paymentMethod: 'cod' } })).status, 400); // COD đã tắt
  await a('/settings', 'PUT', settings()); // trả về mặc định (payments giữ nguyên cấu hình hiện có)
  await a('/settings', 'PUT', settings({ payments: { cod: { enabled: true }, bankTransfer: { enabled: false } } }));
});

test('phí ship theo tỉnh và cân nặng: báo giá khớp đơn thật; không giao được thì hoàn kho; số điện thoại', async () => {
  const p = await mk({ weight: 1.5, inventoryQty: 5 });
  await a('/settings', 'PUT', settings({ shipping: { flatRate: 0, zones: [{ name: 'Nội thành', provinces: ['Hà Nội', 'Hồ Chí Minh'], flatRate: 20000, freeOver: 1_000_000 }, { name: 'Tỉnh khác', provinces: [], flatRate: 35000, perKg: 6000, includedKg: 1 }] } }));
  const quote = (province, qty = 1, extra = {}) => sp('/quote', { method: 'POST', body: { items: [item(p, qty)], province, ...extra } });
  assert.equal((await quote('Hà Nội')).json.shippingTotal, 20000);
  const q2 = (await quote('Cần Thơ', 2)).json; // 3kg -> 35000 + 6000*2
  assert.equal(q2.shippingTotal, 47000); assert.equal(q2.zone, 'Tỉnh khác');
  const placed = (await sp('/orders', { method: 'POST', body: { items: [item(p, 2)], customer: { province: 'cần thơ', phone: '0901234567' } } })).json;
  assert.equal(placed.shippingTotal, q2.shippingTotal); assert.equal(placed.total, q2.total); // báo giá = đơn thật
  assert.equal(placed.customer.province, 'cần thơ');
  assert.equal((await sp('/orders', { method: 'POST', body: { items: [item(p)], customer: { phone: 'abc' } } })).status, 400);
  assert.equal((await quote('Hà Nội', 20)).json.shippingTotal, 0); // 20 x 100000 = 2.000.000 >= ngưỡng miễn phí
  await a('/settings', 'PUT', settings({ shipping: { flatRate: 0, zones: [{ name: 'Chỉ Hà Nội', provinces: ['Hà Nội'], flatRate: 20000 }] } }));
  const before = (await a(`/products/${p._id}`)).json.variants[0].inventoryQty;
  const no = await sp('/orders', { method: 'POST', body: { items: [item(p)], customer: { province: 'Huế' } } });
  assert.equal(no.status, 400); assert.match(no.json.error, /Chưa hỗ trợ giao hàng tới Huế/);
  assert.equal((await a(`/products/${p._id}`)).json.variants[0].inventoryQty, before); // không trừ kho khi không giao được
  assert.equal((await quote(undefined)).status, 400);
  assert.equal((await sp('/quote', { method: 'POST', body: { items: [] } })).status, 400);
  assert.equal((await sp('/quote', { method: 'POST', body: { items: [{ productId: p._id, variantId: new mongoose.Types.ObjectId(), qty: 1 }], province: 'Hà Nội' } })).status, 400);
  await a('/settings', 'PUT', settings());
});

test('trang nội dung: CRUD, đường dẫn tự sinh và duy nhất, bản nháp ẩn với khách, cách ly cửa hàng', async () => {
  const pg = (await a('/pages', 'POST', { title: 'Chính sách đổi trả', body: 'Đổi trong 7 ngày.\n<script>alert(1)</script>' })).json;
  assert.equal(pg.handle, 'chinh-sach-doi-tra');
  assert.equal((await a('/pages', 'POST', { title: 'Chính sách đổi trả' })).status, 409);
  assert.equal((await a('/pages', 'POST', { title: '   ' })).status, 400);
  const draft = (await a('/pages', 'POST', { title: 'Nháp', published: false })).json;
  const list = (await sp('/pages')).json.map((x) => x.handle);
  assert.ok(list.includes('chinh-sach-doi-tra') && !list.includes('nhap'));
  assert.equal((await sp(`/pages/${draft.handle}`)).status, 404);
  const pub = (await sp(`/pages/${pg.handle}`)).json;
  assert.equal(pub.body, 'Đổi trong 7 ngày.\n<script>alert(1)</script>'); // lưu nguyên văn bản, storefront hiển thị như chữ
  assert.equal((await call(`/pages/${pg._id}`, { token: B.token })).status, 404);
  assert.equal((await call(`/pages/${pg._id}`, { token: B.token, method: 'DELETE' })).status, 404);
  assert.equal((await a(`/pages/${pg._id}`, 'PUT', { title: 'Đổi trả mới', body: 'x' })).json.handle, 'doi-tra-moi');
  assert.equal((await call(`/shop/${B.store.slug}/pages/doi-tra-moi`)).status, 404);
  assert.equal((await a(`/pages/${pg._id}`, 'DELETE')).status, 204);
});

test('menu: chặn liên kết nguy hiểm, giới hạn số mục, storefront nhận menu', async () => {
  const put = (b) => a('/menus', 'PUT', b);
  for (const url of ['javascript:alert(1)', '//evil.com', 'data:text/html,x', 'http://không-https.com', 'ftp://x', '/có khoảng trắng', '']) assert.equal((await put({ header: [{ label: 'x', url }] })).status, 400, url);
  assert.equal((await put({ header: [{ label: '', url: '/a' }] })).status, 400);
  assert.equal((await put({ header: Array.from({ length: 13 }, () => ({ label: 'x', url: '/a' })) })).status, 400);
  const ok = await put({ header: [{ label: 'Bộ sưu tập', url: '/collections' }], footer: [{ label: 'Facebook', url: 'https://facebook.com/shop' }, { label: 'Đổi trả', url: '/pages/chinh-sach-doi-tra' }] });
  assert.equal(ok.status, 200);
  const m = (await sp('')).json.menus;
  assert.equal(m.header[0].url, '/collections'); assert.equal(m.footer.length, 2);
  assert.equal((await call('/menus', { token: B.token })).json.header.length, 0);
});

test('mật khẩu cửa hàng: khóa storefront, mở khóa bằng token, đổi mật khẩu thì token cũ chết, admin không bị ảnh hưởng', async () => {
  await mk();
  assert.equal((await a('/store-password', 'PUT', { enabled: true })).status, 400); // chưa có mật khẩu
  assert.equal((await a('/store-password', 'PUT', { enabled: true, password: 'abc' })).status, 400);
  assert.equal((await a('/store-password', 'PUT', { enabled: true, password: 'mo-cua-1' })).status, 200);
  const home = (await sp('')).json;
  assert.equal(home.passwordProtected, true); assert.ok(!home.menus && !home.settings, 'không lộ menu/cài đặt khi đang khóa');
  assert.equal((await sp('/products')).status, 401);
  assert.equal((await sp('/orders', { method: 'POST', body: { items: [] } })).status, 401);
  assert.equal((await sp('/unlock', { method: 'POST', body: { password: 'sai' } })).status, 401);
  const tok = (await sp('/unlock', { method: 'POST', body: { password: 'mo-cua-1' } })).json.token;
  assert.equal((await sp('/products', { headers: { 'x-store-token': tok } })).status, 200);
  assert.equal((await sp('', { headers: { 'x-store-token': tok } })).json.passwordProtected, false);
  assert.equal((await call(`/shop/${B.store.slug}/products`, { headers: { 'x-store-token': tok } })).status, 200); // B không khóa, token A không liên quan
  assert.equal((await a('/products')).status, 200); // admin vẫn dùng được
  await a('/store-password', 'PUT', { enabled: true, password: 'mat-khau-moi' });
  assert.equal((await sp('/products', { headers: { 'x-store-token': tok } })).status, 401); // đổi mật khẩu: token cũ hết hiệu lực
  assert.equal((await sp('/products', { headers: { 'x-store-token': 'rac' } })).status, 401);
  await a('/store-password', 'PUT', { enabled: false });
  assert.equal((await sp('/products')).status, 200);
  assert.equal((await sp('/unlock', { method: 'POST', body: {} })).json.passwordProtected, false);
});

test('phân tích: doanh thu bỏ đơn hủy, theo ngày, sản phẩm bán chạy trừ phần hoàn, giỏ bỏ dở; cách ly', async () => {
  const C = await signup('c@p1.com'); const c = (pth, m, b) => call(pth, { token: C.token, method: m, body: b });
  const p = (await c('/products', 'POST', { title: 'Bán chạy', status: 'active', variants: [{ title: 'V', price: 1000, inventoryQty: null }] })).json;
  const q = (await c('/products', 'POST', { title: 'Ế', status: 'active', variants: [{ title: 'V', price: 100, inventoryQty: null }] })).json;
  const place = (prod, qty) => call(`/shop/${C.store.slug}/orders`, { method: 'POST', body: { items: [{ productId: prod._id, variantId: prod.variants[0]._id, qty }], customer: { email: 'x@y.com' } } }).then((r) => r.json);
  const o1 = await place(p, 3); const o2 = await place(p, 1); const o3 = await place(q, 5);
  await c(`/orders/${o3._id}/cancel`, 'POST', {});
  await c(`/orders/${o1._id}/mark-paid`, 'POST');
  await c(`/orders/${o1._id}/refunds`, 'POST', { items: [{ itemId: o1.items[0]._id, qty: 1 }], restock: false });
  const r = (await c('/analytics?days=7')).json;
  assert.equal(r.totals.orders, 2); assert.equal(r.totals.cancelled, 1);
  assert.equal(r.totals.revenue, 4000); assert.equal(r.totals.collected, 3000); assert.equal(r.totals.refunded, 1000);
  assert.equal(r.totals.averageOrder, 2000);
  assert.equal(r.byDay.length, 1); assert.equal(r.byDay[0].orders, 2); assert.equal(r.byDay[0].revenue, 4000);
  assert.equal(r.topProducts[0].title, 'Bán chạy'); assert.equal(r.topProducts[0].qty, 3); assert.equal(r.topProducts[0].revenue, 3000); // 4 bán - 1 hoàn
  assert.ok(!r.topProducts.some((x) => x.title === 'Ế')); // đơn hủy không tính
  assert.equal((await call('/analytics', { token: B.token })).json.totals.orders, 0);
  assert.equal((await c('/analytics?days=abc')).json.days, 30);
  assert.equal((await c('/analytics?days=99999')).json.days, 365);
  assert.equal((await call('/analytics')).status, 401);
});

test('nhắc giỏ bỏ dở: chỉ giỏ 1-48 giờ chưa đặt hàng, mỗi giỏ một lần, liên kết khôi phục giỏ', async () => {
  sent.length = 0;
  const p = await mk(); const items = [item(p, 2)];
  const mkCheckout = (email) => sp('/checkouts', { method: 'POST', body: { email, items } }).then((r) => r.json.token);
  const t1 = await mkCheckout('moi@x.com'), t2 = await mkCheckout('cu@x.com'), t3 = await mkCheckout('rat-cu@x.com'), t4 = await mkCheckout('da-mua@x.com');
  const Checkouts = mongoose.connection.collection('checkouts');
  const age = (token, hours) => Checkouts.updateOne({ token }, { $set: { updatedAt: new Date(Date.now() - hours * 36e5) } });
  await age(t2, 2); await age(t3, 72); await age(t4, 3);
  await sp('/orders', { method: 'POST', body: { items, checkoutToken: t4 } }); // t4 đã đặt hàng
  assert.equal(await sendAbandonedReminders(), 1);
  await tick();
  assert.equal(sent.length, 1); assert.equal(sent[0].to, 'cu@x.com');
  assert.ok(sent[0].html.includes(`/${A.store.slug}/cart?checkout=${t2}`));
  assert.equal(await sendAbandonedReminders(), 0); // không nhắc lần hai
  const rec = await sp(`/checkouts/${t2}`);
  assert.equal(rec.status, 200); assert.equal(rec.json.items[0].qty, 2);
  assert.equal((await sp(`/checkouts/${t4}`)).status, 404); // đã mua thì không khôi phục
  assert.equal((await call(`/shop/${B.store.slug}/checkouts/${t2}`)).status, 404); // cửa hàng khác
  assert.equal((await sp('/checkouts/khong-co')).status, 404);
  void t1; void t3;
});
