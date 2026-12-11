import test, { before, after } from 'node:test';
import assert from 'node:assert';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
process.env.BILLING_ENABLED = '1'; // các test này kiểm luồng thu phí
import { validateSpec } from '../src/ai.js';
import { contrast } from '../src/theme.js';

delete process.env.ANTHROPIC_API_KEY;
process.env.AI_DAILY = '3';
process.env.AI_RATE = '1000';
let mem, server, base, fake, briefs = [];
const good = () => ({
  theme: { colors: { primary: '#111111', accent: '#0055AA', bg: '#f5f5f5', surface: '#ffffff', text: '#222222' }, hero: { title: 'Kính hiện đại', subtitle: 'Dễ phối đồ' } },
  collections: [{ title: 'Kính râm' }, { title: 'Gọng cận' }],
  products: [
    { title: 'Gọng Tròn', description: 'Gọng tròn nhẹ.', collection: 'Gọng cận', tags: ['nhẹ'], variants: [{ title: 'Đen', price: 650000, inventoryQty: 5 }, { title: 'Vàng', price: 690000 }] },
    { title: 'Kính Phi Công', collection: 'Kính râm', variants: [{ title: 'Bạc', price: 900000 }] },
  ],
});
before(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri());
  fake = async (brief) => { briefs.push(brief); return good(); };
  server = createApp({ ai: (b) => fake(b) }).listen(0);
  base = `http://localhost:${server.address().port}/api`;
});
after(async () => { server.close(); await mongoose.disconnect(); await mem.stop(); });

const call = async (path, { token, method = 'GET', body } = {}) => {
  const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) }, body: body && JSON.stringify(body) });
  return { status: r.status, json: await r.json().catch(() => null) };
};
const signup = (email) => call('/auth/register', { method: 'POST', body: { email, password: 'secret123', storeName: 'Shop' } }).then((r) => r.json);
const as = (token) => (path, method, body) => call(path, { token, method, body });

test('validateSpec: chặn màu độc hại, giá sai, bộ sưu tập ảo; làm sạch chuỗi, bỏ ảnh, cắt số lượng', () => {
  const bad = (mut) => { const g = good(); mut(g); return validateSpec(g).error; };
  assert.ok(bad((g) => { g.theme.colors.primary = 'red; background:url(//evil)'; }));
  assert.ok(bad((g) => { g.theme.colors.bg = '#fff'; }));
  assert.ok(bad((g) => { g.products[0].variants[0].price = 0; }));
  assert.ok(bad((g) => { g.products[0].variants[0].price = 9.5; }));
  assert.ok(bad((g) => { g.products[0].variants[0].price = '100'; }));
  assert.ok(bad((g) => { g.products[0].collection = 'Không có'; }));
  assert.ok(bad((g) => { g.products = []; }));
  assert.ok(validateSpec(null).error);
  const g = good();
  g.products[0].title = '<img src=x onerror=alert(1)>Gọng';
  g.products[0].images = ['https://evil.example/x.png']; g.products[0].variants[0].inventoryQty = -5;
  g.products = Array.from({ length: 30 }, (_, i) => ({ ...g.products[0], title: `P${i}` }));
  const { spec } = validateSpec(g);
  assert.equal(spec.products.length, 12);
  assert.ok(!('images' in spec.products[0]));
  assert.equal(spec.products[0].variants[0].inventoryQty, null); // âm thì bỏ, không bịa số
  const t = validateSpec({ ...good(), products: [{ ...good().products[0], title: '<b>Đẹp</b>' }] }).spec.products[0].title;
  assert.ok(!/[<>]/.test(t));
});

test('bảng màu AI hơi nhạt được tự làm đậm đủ tương phản và báo đã chỉnh; bảng màu tốt giữ nguyên', () => {
  const withColors = (c) => { const g = good(); g.theme.colors = { ...g.theme.colors, ...c }; return validateSpec(g); };
  const ratio = (a, b) => contrast(a, b);
  const fixedText = withColors({ text: '#bbbbbb' });
  assert.ok(fixedText.spec && fixedText.spec.theme.adjusted.includes('text'));
  const c = fixedText.spec.theme.colors;
  assert.ok(ratio(c.text, c.bg) >= 4.5 && ratio(c.text, c.surface) >= 4.5, 'chữ sau chỉnh phải đọc được');
  const fixedBtn = withColors({ primary: '#ffd54a' }); // nút chính quá sáng cho chữ trắng
  assert.ok(ratio(fixedBtn.spec.theme.colors.primary, '#ffffff') >= 4.5); assert.ok(fixedBtn.spec.theme.adjusted.includes('primary'));
  const red = withColors({ accent: '#e63946' }); // đỏ phổ biến, khoảng 4:1
  assert.ok(ratio(red.spec.theme.colors.accent, red.spec.theme.colors.surface) >= 4.5); assert.deepEqual(red.spec.theme.adjusted, ['accent']);
  assert.match(red.spec.theme.colors.accent, /^#[0-9a-f]{6}$/); // vẫn là mã hợp lệ
  const dark = withColors({ bg: '#111111', surface: '#1b1b1b', text: '#444444' }); // nền tối: chữ phải sáng lên, không tối đi
  assert.ok(ratio(dark.spec.theme.colors.text, '#111111') >= 4.5 && ratio(dark.spec.theme.colors.text, '#1b1b1b') >= 4.5);
  const keep = withColors({ primary: '#1d3557', accent: '#005bd3', text: '#222222' });
  assert.deepEqual(keep.spec.theme.adjusted, []); assert.equal(keep.spec.theme.colors.primary, '#1d3557'); // đã đạt thì không đổi
});

test('không có khóa API thì 501, không gọi ra ngoài', async () => {
  const s2 = createApp().listen(0); // nhà cung cấp mặc định
  const b2 = `http://localhost:${s2.address().port}/api`;
  const o = await fetch(b2 + '/auth/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'nokey@t.com', password: 'secret123', storeName: 'S' }) }).then((r) => r.json());
  const r = await fetch(b2 + '/ai/generate-store', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${o.token}` }, body: JSON.stringify({ brief: 'cửa hàng kính' }) });
  assert.equal(r.status, 501);
  s2.close();
});

test('bản xem trước chưa đụng cửa hàng; duyệt mới ghi; duyệt hai lần chỉ một lần; sản phẩm mặc định nháp', async () => {
  const o = await signup('ai1@t.com'); const a = as(o.token);
  const prev = await a('/ai/generate-store', 'POST', { brief: 'tạo cho tôi 1 store bán mắt kính' });
  assert.equal(prev.status, 201);
  assert.equal(briefs.at(-1), 'tạo cho tôi 1 store bán mắt kính');
  assert.equal((await a('/products')).json.length, 0);
  assert.equal((await a('/collections')).json.length, 0);
  const rs = await Promise.all([a(`/ai/drafts/${prev.json._id}/apply`, 'POST', {}), a(`/ai/drafts/${prev.json._id}/apply`, 'POST', {})]);
  assert.deepEqual(rs.map((r) => r.status).sort(), [200, 404]);
  const products = (await a('/products')).json;
  assert.equal(products.length, 2);
  assert.ok(products.every((p) => p.status === 'draft'));
  assert.equal((await a('/collections')).json.length, 2);
  const withCol = products.find((p) => p.title === 'Gọng Tròn');
  const cols = (await a('/collections')).json;
  assert.equal(String(withCol.collectionIds[0]), cols.find((c) => c.title === 'Gọng cận')._id);
  assert.equal(withCol.price, 650000);
  assert.equal(withCol.variants[1].inventoryQty, null);
  assert.equal((await a('/theme')).json.tokens.color.primary, '#111111');
  assert.equal((await call(`/shop/${o.store.slug}/products`)).json.length, 0); // nháp thì khách chưa thấy
});

test('xuất bản khi chủ shop chọn; kết quả AI sai thì 502 và không lưu gì', async () => {
  const o = await signup('ai2@t.com'); const a = as(o.token);
  const d = (await a('/ai/generate-store', 'POST', { brief: 'quán cà phê' })).json;
  await a(`/ai/drafts/${d._id}/apply`, 'POST', { publish: true });
  assert.equal((await call(`/shop/${o.store.slug}/products`)).json.length, 2);
  fake = async () => { const g = good(); g.theme.colors.primary = 'javascript:alert(1)'; return g; };
  assert.equal((await a('/ai/generate-store', 'POST', { brief: 'quán cà phê' })).status, 502);
  fake = async () => { throw Object.assign(new Error('dịch vụ AI lỗi'), { status: 502 }); };
  assert.equal((await a('/ai/generate-store', 'POST', { brief: 'quán cà phê' })).status, 502);
  fake = async (b) => { briefs.push(b); return good(); };
});

test('cách ly cửa hàng, quyền, giới hạn gói và hạn mức mỗi ngày', async () => {
  const o = await signup('ai3@t.com'); const a = as(o.token);
  const other = await signup('ai3b@t.com');
  const d = (await a('/ai/generate-store', 'POST', { brief: 'cửa hàng giày' })).json;
  assert.equal((await as(other.token)(`/ai/drafts/${d._id}`)).status, 404);
  assert.equal((await as(other.token)(`/ai/drafts/${d._id}/apply`, 'POST', {})).status, 404);
  assert.equal((await call('/ai/generate-store', { method: 'POST', body: { brief: 'abcdef' } })).status, 401);
  assert.equal((await a('/ai/generate-store', 'POST', { brief: 'ab' })).status, 400);
  // gói dùng thử tối đa 50 sản phẩm: đang có 49 thì 2 sản phẩm mới là vượt
  for (let i = 0; i < 49; i++) await mongoose.connection.collection('products').insertOne({ storeId: new mongoose.Types.ObjectId(o.store._id), title: `p${i}` });
  assert.equal((await a(`/ai/drafts/${d._id}/apply`, 'POST', {})).status, 402);
  assert.equal((await a(`/ai/drafts/${d._id}`)).json.status, 'preview'); // vẫn nguyên để thử lại sau khi nâng cấp
  await a('/ai/generate-store', 'POST', { brief: 'cửa hàng giày 2' });
  await a('/ai/generate-store', 'POST', { brief: 'cửa hàng giày 3' });
  assert.equal((await a('/ai/generate-store', 'POST', { brief: 'cửa hàng giày 4' })).status, 429); // AI_DAILY=3
});
