// Tổ chức, gói, nhân viên, AI, tra cứu đơn qua UI thật. Cần: node apps/api/scripts/e2e-server.mjs (:4000), admin :5173, storefront :5174.
import { chromium } from 'playwright';
import assert from 'node:assert';
const A = 'http://localhost:5173', S = 'http://localhost:5174';
const b = await chromium.launch(); const errs = [];
const vis = (l) => l.locator('visible=true').first();
const watch = (p, n) => { p.on('pageerror', (e) => errs.push(`${n} ${e.message}`)); p.on('response', (r) => { if (r.url().includes('/api/') && r.status() >= 500) errs.push(`${n} ${r.status()} ${r.url()}`); }); };
const text = (p) => p.locator('body').innerText();
const email = `own${Date.now()}@test.vn`;

// 1) Đăng ký chủ shop mới -> dùng thử, banner
const o = await b.newPage({ viewport: { width: 1280, height: 900 } }); watch(o, 'owner');
await o.goto(`${A}/register`);
await o.getByLabel('Tên cửa hàng').fill('Tiệm Kính E2E');
await o.getByLabel('Email').fill(email);
await o.getByLabel('Mật khẩu').fill('secret123');
await o.locator('button[type=submit]').first().click(); await o.waitForTimeout(2000);
let t = await text(o);
// Chế độ miễn phí (mặc định): không banner dùng thử/hết hạn, không mục thanh toán
assert(!/dùng thử|hết hạn|Nâng cấp/i.test(t), 'chế độ miễn phí vẫn hiện banner gói');
assert(!/Gói & Thanh toán/.test(t), 'chế độ miễn phí vẫn hiện mục thanh toán');
await o.screenshot({ path: 'shots/v5-free-home.png' });

// 2) Miễn phí cho tối đa 3 cửa hàng: tạo thêm cửa hàng thứ hai qua UI
await vis(o.getByRole('button', { name: /Tạo cửa hàng mới/ })).click(); await o.waitForTimeout(600);
await vis(o.getByRole('textbox')).fill('Chi nhánh 2').catch(() => {});
await vis(o.getByRole('button', { name: /^(Tạo|Tạo cửa hàng)$/ })).click().catch(() => {}); await o.waitForTimeout(2000);
assert(/Chi nhánh 2/.test(await text(o)), 'không tạo được cửa hàng thứ hai ở chế độ miễn phí');
await o.screenshot({ path: 'shots/v5-second-store.png' });

// 3) AI: tạo bản xem trước -> áp dụng và xuất bản -> sản phẩm có trong danh sách
await o.goto(`${A}/ai`); await o.waitForTimeout(800);
await o.getByLabel('Mô tả ngành hàng, phong cách và sản phẩm').fill('tạo cho tôi 1 store bán mắt kính');
await vis(o.getByRole('button', { name: 'Tạo bản xem trước' })).click(); await o.waitForTimeout(2500);
t = await text(o);
assert(/Sản phẩm AI 1/.test(t) && /Bộ sưu tập A/.test(t), 'không thấy bản xem trước');
assert(/450\.000/.test(t), 'giá không hiển thị VND');
await o.screenshot({ path: 'shots/v5-ai-preview.png', fullPage: true });
await o.goto(`${A}/products`); await o.waitForTimeout(900);
assert(!/Sản phẩm AI 1/.test(await text(o)), 'bản xem trước đã ghi vào cửa hàng trước khi duyệt!');
await o.goBack().catch(() => {}); await o.goto(`${A}/ai`); await o.waitForTimeout(600);
await o.getByLabel('Mô tả ngành hàng, phong cách và sản phẩm').fill('tạo cho tôi 1 store bán mắt kính');
await vis(o.getByRole('button', { name: 'Tạo bản xem trước' })).click(); await o.waitForTimeout(2500);
await vis(o.getByRole('button', { name: 'Áp dụng và xuất bản' })).click(); await o.waitForTimeout(600);
await vis(o.getByRole('button', { name: 'Xác nhận áp dụng' })).click(); await o.waitForTimeout(2000);
await o.goto(`${A}/products`); await o.waitForTimeout(1000);
assert(/Sản phẩm AI 1/.test(await text(o)), 'sản phẩm AI không có sau khi duyệt');
await o.screenshot({ path: 'shots/v5-ai-applied.png', fullPage: true });

// 4) Nhân viên: mời, nhận lời mời ở phiên khác, thấy menu giới hạn
await o.goto(`${A}/staff`); await o.waitForTimeout(900);
await vis(o.getByRole('button', { name: 'Mời nhân viên' })).click(); await o.waitForTimeout(500);
await vis(o.getByLabel('Email nhân viên')).fill('nhanvien@test.vn');
await vis(o.getByRole('button', { name: 'Gửi lời mời' })).click(); await o.waitForTimeout(1500);
const link = await vis(o.getByLabel('Liên kết chấp nhận lời mời')).inputValue();
assert(/accept-invite\?token=/.test(link), 'không có liên kết mời');
await o.screenshot({ path: 'shots/v5-invite.png' });

const s = await b.newPage({ viewport: { width: 375, height: 812 } }); watch(s, 'staff');
await s.goto(link.replace(/^https?:\/\/[^/]+/, A)); await s.waitForTimeout(900);
await s.getByLabel('Họ và tên').fill('Nhân Viên A');
await s.getByLabel('Mật khẩu').fill('secret123');
await s.locator('button[type=submit]').first().click(); await s.waitForTimeout(2000);
await s.screenshot({ path: 'shots/v5-staff-home-m375.png', fullPage: true });
await s.getByRole('button', { name: /menu/i }).first().click().catch(() => {}); await s.waitForTimeout(500);
t = await text(s);
assert(/Sản phẩm/.test(t), 'nhân viên không thấy mục Sản phẩm');
assert(!/Gói & Thanh toán/.test(t), 'nhân viên không được thấy Gói & Thanh toán');
await s.goto(`${A}/billing`); await s.waitForTimeout(1000);
assert(/không có quyền|không đủ quyền/i.test(await text(s)), 'nhân viên vào được /billing');
await s.screenshot({ path: 'shots/v5-staff-forbidden.png' });

// 5) Tra cứu đơn ở storefront (đặt một đơn qua giao diện rồi tra)
const c = await b.newPage({ viewport: { width: 375, height: 812 } }); watch(c, 'khach');
await c.goto(`${S}/kinh-demo`); await c.waitForTimeout(1200);
await c.locator('a[href*="/products/"]').first().click(); await c.waitForTimeout(800);
await c.getByRole('button', { name: /thêm vào giỏ/i }).first().click();
await c.goto(`${S}/kinh-demo/checkout`); await c.waitForTimeout(700);
await c.getByLabel('Họ và tên').fill('Khách Tra Cứu');
await c.getByLabel('Email').fill('tracuu@test.vn');
await c.getByLabel('Địa chỉ nhận hàng').fill('9 Pasteur');
await c.getByLabel('Số điện thoại').fill('0901234567'); await c.getByLabel('Tỉnh/Thành phố').selectOption('Hà Nội');
await c.getByRole('button', { name: /đặt hàng/i }).click(); await c.waitForTimeout(1800);
const num = (await text(c)).match(/#(\d{4,})/)?.[1]; assert(num, 'không có số đơn');
await c.goto(`${S}/kinh-demo/track`); await c.waitForTimeout(700);
await c.getByLabel(/số đơn/i).fill(num);
await c.getByLabel(/email/i).fill('tracuu@test.vn');
await c.getByRole('button', { name: 'Tra cứu đơn hàng' }).click(); await c.waitForTimeout(1500);
t = await text(c);
assert(t.includes(`#${num}`) && /Aviator|Wayfarer|Round|Gọng/.test(t), 'tra cứu không ra đơn');
assert(!(await c.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), 'trang tra cứu cuộn ngang');
await c.screenshot({ path: 'shots/v5-track-ok.png', fullPage: true });
await c.getByLabel(/email/i).fill('nguoi-la@test.vn');
await c.getByRole('button', { name: 'Tra cứu đơn hàng' }).click(); await c.waitForTimeout(1200);
assert(/không tìm thấy/i.test(await text(c)), 'sai email vẫn ra đơn hoặc không báo lỗi');

console.log('LỖI JS/5xx:', errs.length ? errs : 'không'); console.log('V5 OK'); await b.close();
