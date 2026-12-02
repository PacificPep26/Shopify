// Giai đoạn 1 qua UI thật: khu vực ship + chuyển khoản, đặt hàng mobile, QR, trang nội dung, menu, mật khẩu cửa hàng, phân tích, giỏ bỏ dở.
// Cần e2e-server (:4000, dữ liệu mẫu), admin :5173, storefront :5174. Chạy được nhiều lần (mỗi lần tạo trang/đơn mới).
import { chromium } from 'playwright';
import assert from 'node:assert';
const A = 'http://localhost:5173', S = 'http://localhost:5174', API = 'http://localhost:4000/api';
const b = await chromium.launch(); const errs = [];
const vis = (l) => l.locator('visible=true').first();
const watch = (p, n) => { p.on('pageerror', (e) => errs.push(`${n} ${e.message}`)); p.on('response', (r) => { if (r.url().includes('/api/') && r.status() >= 500) errs.push(`${n} ${r.status()} ${r.url()}`); }); };
const body = (p) => p.locator('body').innerText();
const nox = async (p, m) => assert(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), `cuộn ngang: ${m}`);
const api = async (path, { token, method = 'GET', data } = {}) => { const r = await fetch(API + path, { method, headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) }, body: data && JSON.stringify(data) }); return { status: r.status, json: await r.json().catch(() => null) }; };
const token = (await api('/auth/login', { method: 'POST', data: { email: 'demo@shoptify.dev', password: 'demo1234' } })).json.token;

const RESET = { taxRate: 0, taxesIncluded: false, shipping: { flatRate: 0, zones: [] }, payments: { cod: { enabled: true }, bankTransfer: { enabled: false } } };
await api('/settings', { token, method: 'PUT', data: RESET }); await api('/store-password', { token, method: 'PUT', data: { enabled: false } }); await api('/menus', { token, method: 'PUT', data: { header: [], footer: [] } });

// ---------- 1) Admin: khu vực giao hàng + chuyển khoản qua giao diện
const ad = await b.newPage({ viewport: { width: 1280, height: 900 } }); watch(ad, 'admin');
await ad.goto(`${A}/login`);
await ad.locator('input[type=email]').first().fill('demo@shoptify.dev'); await ad.locator('input[type=password]').first().fill('demo1234');
await ad.locator('button[type=submit]').first().click(); await ad.waitForTimeout(1500);
await ad.goto(`${A}/settings`); await ad.waitForTimeout(1000);
await ad.getByRole('button', { name: /Thêm khu vực/ }).first().click(); await ad.waitForTimeout(300);
await ad.getByRole('button', { name: /Thêm khu vực/ }).first().click(); await ad.waitForTimeout(300);
const names = ad.getByLabel('Tên khu vực'); assert.equal(await names.count(), 2, 'phải có 2 khu vực');
await names.nth(0).fill('Nội thành'); await names.nth(1).fill('Tỉnh khác');
await ad.getByLabel('Phí cố định', { exact: true }).nth(0).fill('20000');
await ad.getByLabel('Phí cố định', { exact: true }).nth(1).fill('35000');
await ad.getByLabel('Phí mỗi kg thêm', { exact: true }).nth(1).fill('6000');
await ad.getByLabel('Số kg đã gồm', { exact: true }).nth(1).fill('1');
await ad.getByLabel('Ngưỡng miễn phí vận chuyển', { exact: true }).nth(0).fill('5000000');
await ad.getByLabel('Hà Nội', { exact: true }).first().check();
await ad.getByLabel('Hồ Chí Minh', { exact: true }).first().check();
const bank = ad.getByLabel(/Chuyển khoản ngân hàng/); if (!(await bank.isChecked())) await bank.check();
await ad.getByLabel('Mã ngân hàng').fill('VCB'); await ad.getByLabel('Số tài khoản').fill('0123456789'); await ad.getByLabel('Tên chủ tài khoản').fill('NGUYEN VAN A');
await ad.screenshot({ path: 'shots/v8-settings.png', fullPage: true });
await vis(ad.getByRole('button', { name: 'Lưu cài đặt' })).click(); await ad.waitForTimeout(1500);
const saved = (await api('/settings', { token })).json;
assert.equal(saved.shipping.zones.length, 2, 'khu vực chưa được lưu');
assert.deepEqual(saved.shipping.zones[0].provinces.sort(), ['Hà Nội', 'Hồ Chí Minh']);
assert.equal(saved.shipping.zones[1].perKg, 6000); assert.equal(saved.payments.bankTransfer.accountNumber, '0123456789');
// cài đặt sai bị server từ chối và hiện lỗi (chuyển khoản thiếu số tài khoản)
await ad.reload(); await ad.waitForTimeout(1000);
await ad.getByLabel('Số tài khoản').fill('12');
await vis(ad.getByRole('button', { name: 'Lưu cài đặt' })).click(); await ad.waitForTimeout(1200);
assert(/6-20|số tài khoản|không hợp lệ/i.test(await body(ad)), 'không hiện lỗi cài đặt sai');
assert.equal((await api('/settings', { token })).json.payments.bankTransfer.accountNumber, '0123456789', 'cài đặt sai vẫn bị lưu');

// ---------- 2) Khách mobile: báo giá theo tỉnh, đặt hàng chuyển khoản, QR
const c = await b.newPage({ viewport: { width: 375, height: 812 } }); watch(c, 'khach');
await c.goto(`${S}/kinh-demo`); await c.waitForTimeout(1200);
await c.locator('a[href*="/products/"]').first().click(); await c.waitForTimeout(800);
await vis(c.getByRole('button', { name: /thêm vào giỏ/i })).click(); await c.waitForTimeout(300);
await c.goto(`${S}/kinh-demo/checkout`); await c.waitForTimeout(1000);
await c.getByLabel('Họ và tên').fill('Khách Chuyển Khoản'); await c.getByLabel('Email').fill('ck@test.vn');
await c.getByLabel('Số điện thoại').fill('0912345678'); await c.getByLabel('Địa chỉ nhận hàng').fill('5 Lê Lợi');
await c.getByLabel('Tỉnh/Thành phố').selectOption('Cần Thơ'); await c.waitForTimeout(1200);
assert(/35\.000/.test(await body(c)), 'báo giá Cần Thơ phải 35.000');
await c.getByLabel('Tỉnh/Thành phố').selectOption('Hà Nội'); await c.waitForTimeout(1200);
assert(/20\.000/.test(await body(c)), 'báo giá Hà Nội phải 20.000');
await c.screenshot({ path: 'shots/v8-checkout-m375.png', fullPage: true }); await nox(c, 'thanh toán');
await c.getByRole('radio', { name: /chuyển khoản/i }).check();
await c.getByRole('button', { name: /đặt hàng/i }).click(); await c.waitForTimeout(2200);
const t = await body(c); const num = t.match(/#(\d{4,})/)?.[1]; assert(num, 'không có số đơn');
assert(t.includes('0123456789') && t.includes('NGUYEN VAN A') && t.includes(`DH${num}`), 'thiếu hướng dẫn chuyển khoản');
assert((await c.locator('img[src*="img.vietqr.io"]').count()) >= 1, 'không có mã QR');
const real = (await api('/orders', { token })).json.find((o) => String(o.number) === num);
assert.equal(real.shippingTotal, 20000); assert.equal(real.total, real.subtotal + 20000, 'server tính sai tổng');
assert(t.includes(real.total.toLocaleString('vi-VN')), `trang cảm ơn phải hiện đúng tổng ${real.total}`);
await nox(c, 'cảm ơn'); await c.screenshot({ path: 'shots/v8-bank-instructions-m375.png', fullPage: true });
await c.goto(`${S}/kinh-demo/track`); await c.waitForTimeout(600);
await c.getByLabel(/số đơn/i).fill(num); await c.getByLabel(/email/i).fill('ck@test.vn');
await c.getByRole('button', { name: 'Tra cứu đơn hàng' }).click(); await c.waitForTimeout(1500);
assert((await body(c)).includes(`DH${num}`), 'tra cứu không hiện lại hướng dẫn chuyển khoản');

// ---------- 3) Admin thấy đơn: điện thoại, tỉnh, chuyển khoản, chờ nhận tiền
await ad.goto(`${A}/orders`); await ad.waitForTimeout(1000);
await vis(ad.getByText(`#${num}`)).click().catch(async () => { await vis(ad.getByRole('button', { name: 'Xem' })).click(); }); await ad.waitForTimeout(1200);
const od = await body(ad);
assert(/0912345678/.test(od) && /Hà Nội/.test(od), 'chi tiết đơn thiếu điện thoại/tỉnh');
assert(/Chuyển khoản/i.test(od) && od.includes(`DH${num}`), 'chi tiết đơn thiếu cách thanh toán');
assert(/Chờ nhận tiền/i.test(od), 'thiếu nhãn Chờ nhận tiền');
await ad.screenshot({ path: 'shots/v8-order-bank.png', fullPage: true });
await vis(ad.getByRole('button', { name: 'Đánh dấu đã thanh toán' })).click(); await ad.waitForTimeout(1200);
assert(!/Chờ nhận tiền/i.test(await body(ad)), 'đã nhận tiền mà vẫn Chờ nhận tiền');

// ---------- 4) Trang nội dung: văn bản thuần, HTML không được thực thi
const slugTitle = `Chính sách ${Date.now() % 100000}`;
await ad.goto(`${A}/pages/new`); await ad.waitForTimeout(900);
await ad.getByLabel('Tiêu đề').fill(slugTitle);
await ad.getByLabel('Nội dung (văn bản thuần)').fill('Dòng một\nDòng hai <b>không in đậm</b> <img src=x onerror="window.__xss=1">');
await vis(ad.getByRole('button', { name: 'Tạo trang' })).click(); await ad.waitForTimeout(1500);
const pages = (await api('/pages', { token })).json; const pg = pages.find((x) => x.title === slugTitle); assert(pg, 'trang chưa được tạo');
const g = await b.newPage({ viewport: { width: 375, height: 812 } }); watch(g, 'trang');
await g.goto(`${S}/kinh-demo/pages/${pg.handle}`); await g.waitForTimeout(1200);
const gt = await body(g);
assert(gt.includes('<b>không in đậm</b>'), 'HTML phải hiện như chữ');
assert.equal(await g.locator('main b').count(), 0, 'thẻ b bị thực thi');
assert.equal(await g.locator('main img[src="x"]').count(), 0, 'thẻ img bị chèn');
assert.equal(await g.evaluate(() => window.__xss), undefined, 'XSS chạy được');
await nox(g, 'trang nội dung');
await g.goto(`${S}/kinh-demo/pages/khong-co`); await g.waitForTimeout(800);
assert(/không tìm thấy|không tồn tại/i.test(await body(g)), 'trang 404 không thân thiện');

// ---------- 5) Menu: lưu qua API (giao diện sửa menu chỉ kiểm tải được), storefront hiển thị
await ad.goto(`${A}/menus`); await ad.waitForTimeout(900); assert(/Menu|Đầu trang/i.test(await body(ad)), 'trang menu lỗi');
assert.equal((await api('/menus', { token, method: 'PUT', data: { header: [{ label: 'Javascript', url: 'javascript:alert(1)' }] } })).status, 400);
await api('/menus', { token, method: 'PUT', data: { header: [{ label: 'Chính sách', url: `/pages/${pg.handle}` }], footer: [{ label: 'Facebook', url: 'https://facebook.com/x' }] } });
await g.goto(`${S}/kinh-demo`); await g.waitForTimeout(1200);
await g.getByRole('button', { name: /menu/i }).first().click().catch(() => {}); await g.waitForTimeout(400);
const home = await body(g);
assert(home.includes('Chính sách'), 'menu header không hiện');
const fb = g.locator('a[href="https://facebook.com/x"]'); assert.equal(await fb.count(), 1, 'liên kết footer https không hiện');
assert.match((await fb.getAttribute('rel')) || '', /noopener/);
await api('/menus', { token, method: 'PUT', data: { header: [], footer: [] } });

// ---------- 6) Mật khẩu cửa hàng
await api('/store-password', { token, method: 'PUT', data: { enabled: true, password: 'mo-cua-123' } });
const k = await b.newPage({ viewport: { width: 375, height: 812 } }); watch(k, 'khoa');
await k.goto(`${S}/kinh-demo`); await k.waitForTimeout(1200);
const kt = await body(k);
assert(/mật khẩu/i.test(kt) && !/Aviator|Wayfarer/.test(kt), 'cửa hàng khóa vẫn lộ sản phẩm');
await k.screenshot({ path: 'shots/v8-password-gate.png' });
await k.locator('input[type=password]').first().fill('sai-roi'); await k.locator('main button[type=submit], form button[type=submit]').first().click(); await k.waitForTimeout(1000);
assert(/sai mật khẩu/i.test(await body(k)), 'không báo sai mật khẩu');
await k.locator('input[type=password]').first().fill('mo-cua-123'); await k.locator('main button[type=submit], form button[type=submit]').first().click(); await k.waitForTimeout(1800);
assert(/Aviator|Wayfarer|Round/.test(await body(k)), 'nhập đúng mật khẩu mà không vào được');
await api('/store-password', { token, method: 'PUT', data: { enabled: false } });
await k.reload(); await k.waitForTimeout(1200); assert(/Aviator|Wayfarer|Round/.test(await body(k)), 'tắt khóa rồi mà vẫn không vào được');

// ---------- 7) Giỏ bỏ dở: lưu khi nhập email, khôi phục từ liên kết
const d = await b.newPage({ viewport: { width: 375, height: 812 } }); watch(d, 'bo-do');
await d.goto(`${S}/kinh-demo`); await d.waitForTimeout(1000);
await d.locator('a[href*="/products/"]').first().click(); await d.waitForTimeout(800);
await vis(d.getByRole('button', { name: /thêm vào giỏ/i })).click(); await d.waitForTimeout(300);
await d.goto(`${S}/kinh-demo/checkout`); await d.waitForTimeout(900);
const mail = `bo-do${Date.now() % 100000}@test.vn`;
await d.getByLabel('Email').fill(mail); await d.waitForTimeout(3000);
const ab = (await api('/abandoned-checkouts', { token })).json; const row = ab.find((x) => x.email === mail); assert(row, 'giỏ bỏ dở chưa được lưu');
const d2 = await b.newPage({ viewport: { width: 375, height: 812 } }); watch(d2, 'khoi-phuc');
await d2.goto(`${S}/kinh-demo/cart?checkout=${row.token}`); await d2.waitForTimeout(1500);
assert(/Aviator|Wayfarer|Round|Gọng/.test(await body(d2)), 'giỏ không được khôi phục từ liên kết');

// ---------- 8) Phân tích có số liệu
await ad.goto(`${A}/analytics`); await ad.waitForTimeout(1500);
assert(/Doanh thu/.test(await body(ad)) && !/Doanh thu\s*0 ₫/.test(await body(ad)), 'phân tích không có doanh thu');
await ad.screenshot({ path: 'shots/v8-analytics.png', fullPage: true });
const m = await b.newPage({ viewport: { width: 375, height: 812 } }); watch(m, 'admin-m');
await m.goto(`${A}/login`); await m.locator('input[type=email]').first().fill('demo@shoptify.dev'); await m.locator('input[type=password]').first().fill('demo1234');
await m.locator('button[type=submit]').first().click(); await m.waitForTimeout(1500);
for (const r of ['/settings', '/pages', '/pages/new', '/menus', '/analytics']) { await m.goto(A + r); await m.waitForTimeout(900); await nox(m, `admin mobile ${r}`); await m.screenshot({ path: `shots/v8-m375${r.replace(/\//g, '_')}.png`, fullPage: true }); }

// trả cài đặt về mặc định để chạy lại được
await api('/settings', { token, method: 'PUT', data: RESET });
console.log('LỖI JS/5xx:', errs.length ? errs : 'không'); console.log('V8 OK'); await b.close();
