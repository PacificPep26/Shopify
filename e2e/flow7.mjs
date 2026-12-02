// Quên mật khẩu -> email -> đặt lại -> đăng nhập; đổi mật khẩu làm phiên cũ chết. Cần e2e-server (ghi email vào e2e/mails.json).
import { chromium } from 'playwright';
import assert from 'node:assert';
import fs from 'node:fs';
const A = 'http://localhost:5173';
const b = await chromium.launch(); const errs = [];
const email = `pw${Date.now()}@test.vn`;
const reg = await fetch('http://localhost:4000/api/auth/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password: 'oldpass1', storeName: 'PW Shop' }) }).then((r) => r.json());
const oldToken = reg.token;
const me = (t) => fetch('http://localhost:4000/api/me', { headers: { authorization: `Bearer ${t}` } }).then((r) => r.status);

const p = await b.newPage({ viewport: { width: 375, height: 812 } }); p.on('pageerror', (e) => errs.push(e.message));
await p.goto(`${A}/login`); await p.getByRole('link', { name: /quên mật khẩu/i }).click(); await p.waitForTimeout(600);
await p.getByLabel('Email').fill(email); await p.locator('main button[type=submit], form button[type=submit]').first().click(); await p.waitForTimeout(1500);
assert(/nếu email tồn tại|đã gửi/i.test(await p.locator('body').innerText()), 'không hiện thông báo gửi liên kết');
await p.screenshot({ path: 'shots/v7-forgot.png' });
const mails = JSON.parse(fs.readFileSync('e2e/mails.json', 'utf8')).filter((m) => m.to === email);
assert(mails.length === 1, `phải có đúng 1 email, có ${mails.length}`);
const link = mails[0].html.match(/href="([^"]+reset-password[^"]+)"/)[1].replace(/&amp;/g, '&').replace(/^https?:\/\/[^/]+/, A);

await p.goto(link); await p.waitForTimeout(700);
await p.getByLabel('Mật khẩu mới', { exact: true }).fill('newpass99');
await p.getByLabel('Nhập lại mật khẩu mới').fill('khac-nhau');
await p.locator('form button[type=submit]').first().click(); await p.waitForTimeout(600);
assert(/khớp|không giống/i.test(await p.locator('body').innerText()), 'không báo mật khẩu nhập lại không khớp');
await p.getByLabel('Nhập lại mật khẩu mới').fill('newpass99');
await p.locator('form button[type=submit]').first().click(); await p.waitForTimeout(1800);
assert(p.url().includes('/login'), `không chuyển về đăng nhập: ${p.url()}`);
assert.equal(await me(oldToken), 401, 'phiên cũ vẫn sống sau khi đặt lại mật khẩu');
await p.goto(link); await p.waitForTimeout(700);
await p.getByLabel('Mật khẩu mới', { exact: true }).fill('another99'); await p.getByLabel('Nhập lại mật khẩu mới').fill('another99');
await p.locator('form button[type=submit]').first().click(); await p.waitForTimeout(1200);
assert(/hết hạn|đã dùng|không hợp lệ/i.test(await p.locator('body').innerText()), 'liên kết dùng lại không bị từ chối');

await p.goto(`${A}/login`);
await p.locator('input[type=email]').first().fill(email); await p.locator('input[type=password]').first().fill('oldpass1');
await p.locator('button[type=submit]').first().click(); await p.waitForTimeout(1200);
assert(p.url().includes('/login'), 'mật khẩu cũ vẫn đăng nhập được');
await p.locator('input[type=password]').first().fill('newpass99'); await p.locator('button[type=submit]').first().click(); await p.waitForTimeout(1800);
assert(!p.url().includes('/login'), 'mật khẩu mới không đăng nhập được');

// Đổi mật khẩu ở /account: phiên khác bị đăng xuất, phiên này vẫn dùng được
const other = (await fetch('http://localhost:4000/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password: 'newpass99' }) }).then((r) => r.json())).token;
await p.goto(`${A}/account`); await p.waitForTimeout(900);
await p.getByLabel('Mật khẩu hiện tại').fill('newpass99');
await p.getByLabel('Mật khẩu mới', { exact: true }).fill('final-pass1'); await p.getByLabel('Nhập lại mật khẩu mới').fill('final-pass1');
await p.screenshot({ path: 'shots/v7-account.png', fullPage: true });
await p.locator('form button[type=submit]').first().click(); await p.waitForTimeout(1500);
assert.equal(await me(other), 401, 'phiên khác vẫn sống sau khi đổi mật khẩu');
await p.goto(`${A}/orders`); await p.waitForTimeout(1000);
assert(!p.url().includes('/login'), 'phiên hiện tại bị đăng xuất sai');
console.log('LỖI JS:', errs.length ? errs : 'không'); console.log('V7 OK'); await b.close();
