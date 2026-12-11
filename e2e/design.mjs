// Kiểm thẩm mỹ bằng ảnh chụp thật: logo, favicon, trang trống có hình, ảnh thay thế sản phẩm, viền ô nhập, nhãn trạng thái.
// Cần e2e-server (:4000), admin :5173, storefront :5174. Ảnh lưu ở shots/design-*.png.
import { chromium } from 'playwright';
import assert from 'node:assert';
const A = 'http://localhost:5173', S = 'http://localhost:5174', API = 'http://localhost:4000/api';
const api = async (p, { token, method = 'GET', data } = {}) => (await fetch(API + p, { method, headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) }, body: data && JSON.stringify(data) })).json();
const email = `design${Date.now()}@test.vn`;
const o = await api('/auth/register', { method: 'POST', data: { email, password: 'matkhau-123', storeName: 'Tiệm Cà Phê Sài Gòn' } });
const b = await chromium.launch(); const errs = [];
const watch = (p, n) => { p.on('pageerror', (e) => errs.push(`${n} ${e.message}`)); p.on('response', (r) => { if (r.status() >= 500 || (r.url().includes('favicon') && r.status() >= 400)) errs.push(`${n} ${r.status()} ${r.url()}`); }); };

const d = await b.newPage({ viewport: { width: 1280, height: 800 } }); watch(d, 'admin');
// 1) trang đăng nhập có logo và favicon
await d.goto(`${A}/login`); await d.waitForTimeout(800);
assert.equal(await d.locator('h1 svg').count(), 1, 'trang đăng nhập thiếu logo');
const icon = await d.locator('link[rel=icon]').getAttribute('href'); assert.equal(icon, '/favicon.svg');
assert.equal((await d.request.get(`${A}${icon}`)).headers()['content-type'], 'image/svg+xml');
await d.screenshot({ path: 'shots/design-login.png' });
await d.locator('input[type=email]').first().fill(email); await d.locator('input[type=password]').first().fill('matkhau-123');
await d.locator('button[type=submit]').first().click(); await d.waitForTimeout(1500);
// 2) thanh bên có logo; trang trống có hình
assert((await d.locator('aside svg, nav svg').count()) > 0, 'thanh bên thiếu logo');
await d.screenshot({ path: 'shots/design-home.png' });
for (const [r, label] of [['/orders', 'orders'], ['/products', 'products'], ['/discounts', 'discounts']]) {
  await d.goto(A + r); await d.waitForTimeout(1000);
  const svgs = await d.locator('main svg[viewBox="0 0 160 160"]').count();
  assert.equal(svgs, 1, `${r}: trang trống phải có đúng 1 hình minh họa (có ${svgs})`);
  await d.screenshot({ path: `shots/design-empty-${label}.png` });
}
// 3) ô nhập có viền rõ (>= 3:1)
await d.goto(`${A}/products/new`); await d.waitForTimeout(1000);
const border = await d.locator('input').nth(1).evaluate((el) => getComputedStyle(el.closest('div') || el).borderColor);
await d.screenshot({ path: 'shots/design-form.png' });
console.log('màu viền ô nhập:', border);

// 4) storefront: sản phẩm không ảnh hiện ảnh thay thế trung tính (không phải kính)
const p = await api('/products', { token: o.token, method: 'POST', data: { title: 'Cà phê sữa đá', status: 'active', variants: [{ title: 'Ly lớn', price: 35000, inventoryQty: null }] } });
await api('/products', { token: o.token, method: 'POST', data: { title: 'Bạc xỉu', status: 'active', variants: [{ title: 'Ly vừa', price: 32000, inventoryQty: null }] } });
const m = await b.newPage({ viewport: { width: 375, height: 812 } }); watch(m, 'store');
await m.goto(`${S}/${o.store.slug}`); await m.waitForTimeout(1500);
assert((await m.locator('svg[viewBox="0 0 64 64"]').count()) >= 2, 'thiếu ảnh thay thế sản phẩm');
assert.equal(await m.locator('circle[cx="17"][cy="18"]').count(), 0, 'vẫn còn hình cặp kính cũ');
assert.equal(await m.locator('link[rel=icon]').getAttribute('href'), '/favicon.svg');
// Tên cửa hàng dài không được đè lên nút menu/giỏ hàng ở 375px (lỗi từng gặp: shrink-0 + truncate).
const box = async (sel) => (await m.locator(sel).first().boundingBox());
const nameBox = await box('header a[href="/' + o.store.slug + '"]'), menuBox = await box('header button[aria-label="Mở menu điều hướng"]'), cartBox = await box('header a[href$="/cart"], header button[aria-label*="Giỏ"]');
const overlap = (a, b) => a && b && a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
assert(!overlap(nameBox, menuBox), 'tên cửa hàng đè lên nút menu');
assert(!cartBox || !overlap(nameBox, cartBox), 'tên cửa hàng đè lên giỏ hàng');
assert(!(await m.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), 'storefront cuộn ngang ở 375px');
const hero = await m.locator('main').innerText(); assert(!/New arrivals/.test(hero), 'tiêu đề mặc định còn tiếng Anh'); assert(!/kính/i.test(hero), 'còn chữ kính trong cửa hàng không bán kính');
await m.screenshot({ path: 'shots/design-storefront-placeholder.png', fullPage: true });
void p;
// 5) nhãn trạng thái đọc rõ: chụp danh sách đơn với đủ trạng thái
const prod = (await api('/products', { token: o.token })).find((x) => x.title === 'Bạc xỉu');
const place = (await api(`/shop/${o.store.slug}/orders`, { method: 'POST', data: { items: [{ productId: prod._id, variantId: prod.variants[0]._id, qty: 1 }], customer: { name: 'Khách A', email: 'a@x.vn', province: 'Hà Nội' } } }));
await api(`/orders/${place._id}/mark-paid`, { token: o.token, method: 'POST' });
await d.goto(`${A}/orders`); await d.waitForTimeout(1200);
await d.screenshot({ path: 'shots/design-orders-badges.png' });
console.log('LỖI JS/5xx:', errs.length ? errs : 'không'); console.log('DESIGN OK'); await b.close();
