// 2FA qua giao diện thật + quản trị nền tảng. Cần e2e-server (:4000, có tài khoản boss@shoptify.dev), admin :5173.
import { chromium } from 'playwright';
import assert from 'node:assert';
import { hotp, base32Decode, stepOf } from '../apps/api/src/totp.js';
const A = 'http://localhost:5173', API = 'http://localhost:4000/api';
const b = await chromium.launch(); const errs = [];
const watch = (p, n) => { p.on('pageerror', (e) => errs.push(`${n} ${e.message}`)); p.on('response', (r) => { if (r.url().includes('/api/') && r.status() >= 500) errs.push(`${n} ${r.status()} ${r.url()}`); }); };
const body = (p) => p.locator('body').innerText();
const vis = (l) => l.locator('visible=true').first();
const email = `tf${Date.now()}@test.vn`;
await fetch(API + '/auth/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password: 'matkhau-123', storeName: 'Cua Hang 2FA' }) });
let secret, base = stepOf();
const code = (off = 0) => hotp(base32Decode(secret), base + off); // bước gốc cố định để không phụ thuộc ranh giới 30 giây của đồng hồ thật

const p = await b.newPage({ viewport: { width: 1280, height: 900 } }); watch(p, '2fa');
const login = async (pw = 'matkhau-123', mail = email) => {
  await p.goto(`${A}/login`); await p.locator('input[type=email]').first().fill(mail); await p.locator('input[type=password]').first().fill(pw);
  await p.locator('button[type=submit]').first().click(); await p.waitForTimeout(1500);
};
await login();

// ---- 1) bật 2FA
await p.goto(`${A}/account`); await p.waitForTimeout(1000);
await vis(p.getByRole('button', { name: /Bật xác thực 2 lớp/ })).click(); await p.waitForTimeout(1500);
secret = (await body(p)).match(/\b[A-Z2-7]{32}\b/)?.[0]; assert(secret, 'không thấy khóa bí mật hiển thị để nhập tay');
assert((await p.locator('main canvas, main img[src^="data:image"]').count()) >= 1, 'không có mã QR');
await p.getByLabel('Mã 6 số từ ứng dụng xác thực').fill('000000');
await vis(p.getByRole('button', { name: 'Xác nhận bật 2FA' })).click(); await p.waitForTimeout(1200);
assert(/không đúng|sai/i.test(await body(p)), 'mã sai mà không báo lỗi');
await p.getByLabel('Mã 6 số từ ứng dụng xác thực').fill(code(0));
await vis(p.getByRole('button', { name: 'Xác nhận bật 2FA' })).click(); await p.waitForTimeout(1500);
const txt = await body(p); const recovery = txt.match(/\b[0-9a-f]{5}-[0-9a-f]{5}\b/g);
assert(recovery && new Set(recovery).size === 8, `phải hiện 8 mã khôi phục, thấy ${recovery?.length}`);
await p.screenshot({ path: 'shots/v9-recovery-codes.png' });
// phải xác nhận đã lưu mới đóng được
const confirm = p.getByRole('checkbox'); if (await confirm.count()) await vis(confirm).check();
await vis(p.getByRole('button', { name: /đã lưu|Hoàn tất|Đóng|Xong/i })).click(); await p.waitForTimeout(800);
assert(/Đã bật/i.test(await body(p)), 'trang Tài khoản không hiện trạng thái đã bật');

// ---- 2) đăng nhập hai bước: sai mã -> đúng mã (bước kế tiếp vì bước hiện tại đã dùng để bật)
await vis(p.getByRole('button', { name: 'Đăng xuất' })).click().catch(() => {}); await p.waitForTimeout(800);
await login();
assert(/Mã 6 số|xác thực/i.test(await body(p)) && p.url().includes('/login'), 'chưa hiện bước nhập mã 2FA');
await p.screenshot({ path: 'shots/v9-login-2fa.png' });
const codeBox = p.getByLabel(/Mã 6 số/);
await codeBox.fill('123456'); await p.locator('button[type=submit]').first().click(); await p.waitForTimeout(1200);
assert(/không đúng|sai|hết hạn/i.test(await body(p)) && p.url().includes('/login'), 'mã sai mà vẫn vào được hoặc không báo lỗi');
await codeBox.fill(code(1)); await p.locator('button[type=submit]').first().click(); await p.waitForTimeout(1800);
assert(!p.url().includes('/login'), 'nhập đúng mã mà không vào được');
assert(((await p.evaluate(() => localStorage.length)) > 0), 'không lưu phiên');

// ---- 3) mã khôi phục dùng được một lần
await p.goto(`${A}/account`); await vis(p.getByRole('button', { name: 'Đăng xuất' })).click().catch(() => {}); await p.waitForTimeout(800);
await login();
await vis(p.getByRole('button', { name: /mã khôi phục/i }).or(p.getByText(/Dùng mã khôi phục/i))).click(); await p.waitForTimeout(500);
await p.getByLabel(/mã khôi phục/i).fill(recovery[0]); await p.locator('button[type=submit]').first().click(); await p.waitForTimeout(1800);
assert(!p.url().includes('/login'), 'mã khôi phục đúng mà không vào được');
await vis(p.getByRole('button', { name: 'Đăng xuất' })).click().catch(() => {}); await p.goto(`${A}/login`); await p.waitForTimeout(500);
await login();
await vis(p.getByRole('button', { name: /mã khôi phục/i }).or(p.getByText(/Dùng mã khôi phục/i))).click(); await p.waitForTimeout(500);
await p.getByLabel(/mã khôi phục/i).fill(recovery[0]); await p.locator('button[type=submit]').first().click(); await p.waitForTimeout(1500);
assert(p.url().includes('/login') && /không đúng|sai/i.test(await body(p)), 'mã khôi phục đã dùng vẫn vào được');

// ---- 4) quản trị nền tảng: chỉ tài khoản có cờ mới thấy; có số liệu; khóa/mở khóa
const o = await b.newPage({ viewport: { width: 1280, height: 900 } }); watch(o, 'owner');
await o.goto(`${A}/login`); await o.locator('input[type=email]').first().fill(`plain${Date.now()}@t.vn`); // tài khoản thường (chưa tồn tại) không dùng được; đăng ký nhanh bằng API
const plain = `plain${Date.now()}@test.vn`;
await fetch(API + '/auth/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: plain, password: 'matkhau-123', storeName: 'Thuong' }) });
await o.locator('input[type=email]').first().fill(plain); await o.locator('input[type=password]').first().fill('matkhau-123'); await o.locator('button[type=submit]').first().click(); await o.waitForTimeout(1500);
assert(!/Nền tảng|Tổ chức/.test(await o.locator('aside, nav').first().innerText()) || !(await o.getByRole('link', { name: 'Tổng quan nền tảng' }).count()), 'chủ shop thường thấy mục nền tảng');
await o.goto(`${A}/platform`); await o.waitForTimeout(1000);
assert(/không có quyền/i.test(await body(o)), 'chủ shop thường vào được trang nền tảng');

const boss = await b.newPage({ viewport: { width: 1280, height: 900 } }); watch(boss, 'boss');
await boss.goto(`${A}/login`); await boss.locator('input[type=email]').first().fill('boss@shoptify.dev'); await boss.locator('input[type=password]').first().fill('boss-12345');
await boss.locator('button[type=submit]').first().click(); await boss.waitForTimeout(1800);
await boss.goto(`${A}/platform`); await boss.waitForTimeout(1500);
let t = await body(boss); assert(/Tổ chức|tổ chức/.test(t) && !/không có quyền/i.test(t), 'quản trị nền tảng không vào được trang tổng quan');
await boss.screenshot({ path: 'shots/v9-platform-overview.png', fullPage: true });
await boss.goto(`${A}/platform/orgs`); await boss.waitForTimeout(1500);
await boss.getByPlaceholder(/tìm/i).first().fill('Thuong'); await boss.waitForTimeout(1500);
assert(/Thuong/.test(await body(boss)) && plain.length > 0, 'không tìm thấy tổ chức theo tên');
await boss.screenshot({ path: 'shots/v9-platform-orgs.png', fullPage: true });
await vis(boss.getByRole('button', { name: 'Xem', exact: true })).click(); await boss.waitForTimeout(1500);
await vis(boss.getByRole('button', { name: /Khóa tổ chức/ })).click(); await boss.waitForTimeout(600);
await boss.getByLabel(/lý do/i).fill('Kiểm thử khóa');
await boss.getByRole('dialog').getByRole('button', { name: /khóa/i }).click(); await boss.waitForTimeout(1500);
// chủ shop bị khóa thấy trang khóa
await o.goto(`${A}/orders`); await o.waitForTimeout(1500);
assert(/tạm khóa|bị khóa/i.test(await body(o)), 'tổ chức bị khóa mà chủ shop vẫn dùng được');
await o.screenshot({ path: 'shots/v9-suspended.png' });
await vis(boss.getByRole('button', { name: /Mở khóa/ })).click(); await boss.waitForTimeout(800);
await boss.getByRole('dialog').getByRole('button', { name: /Mở khóa/ }).click(); await boss.waitForTimeout(1500);
await o.goto(`${A}/orders`); await o.waitForTimeout(1500);
assert(!/tạm khóa|bị khóa/i.test(await body(o)), 'đã mở khóa mà chủ shop vẫn bị chặn');
for (const r of ['/platform', '/platform/orgs', '/platform/audit']) { await boss.goto(A + r); await boss.waitForTimeout(1000); assert(!(await boss.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), `cuộn ngang ${r}`); }
console.log('LỖI JS/5xx:', errs.length ? errs : 'không'); console.log('V9 OK'); await b.close();
