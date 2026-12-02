// Kiểm UI v2 với API thật: biến thể, mã giảm giá, hết hàng, trạng thái đơn ở admin. Cần API :4000, admin :5173, storefront :5174.
import { chromium } from 'playwright';
import assert from 'node:assert';
const S = 'http://localhost:5174/kinh-demo', A = 'http://localhost:5173';
const b = await chromium.launch(); const errs = [];
const p = await b.newPage({ viewport: { width: 375, height: 812 } });
p.on('pageerror', (e) => errs.push(e.message));

// 1) chọn biến thể Nâu, thêm giỏ, áp mã, đặt hàng
await p.goto(S); await p.waitForTimeout(1200);
await p.locator('a[href*="/products/"]').first().click(); await p.waitForTimeout(800);
await p.getByRole('radio', { name: /nâu/i }).click();
await p.getByRole('button', { name: /thêm vào giỏ/i }).first().click();
await p.goto(`${S}/cart`); await p.waitForTimeout(600);
assert(await p.getByText(/nâu/i).first().isVisible(), 'giỏ không ghi biến thể');
await p.getByLabel('Mã giảm giá').fill('welcome10');
await p.getByRole('button', { name: /áp dụng/i }).click(); await p.waitForTimeout(800);
await p.screenshot({ path: 'shots/v2-cart-m375.png', fullPage: true });
assert(await p.getByText(/giảm giá/i).first().isVisible(), 'không thấy dòng giảm giá');
await p.goto(`${S}/checkout`); await p.waitForTimeout(600);
await p.getByLabel('Họ và tên').fill('Khách V2');
await p.getByLabel('Email').fill('v2@test.vn');
await p.getByLabel('Địa chỉ nhận hàng').fill('2 Hai Bà Trưng');
await p.getByLabel('Số điện thoại').fill('0901234567'); await p.getByLabel('Tỉnh/Thành phố').selectOption('Hà Nội');
await p.getByRole('button', { name: /đặt hàng/i }).click(); await p.waitForTimeout(1500);
await p.screenshot({ path: 'shots/v2-thanks-m375.png', fullPage: true });
assert(await p.getByText(/#\d{4}/).first().isVisible(), 'trang cảm ơn thiếu số đơn');

// 2) admin: đơn hiện, đánh dấu đã thanh toán, hủy
const a = await b.newPage({ viewport: { width: 1280, height: 800 } });
a.on('pageerror', (e) => errs.push('admin ' + e.message));
await a.goto(`${A}/login`);
await a.locator('input[type=email]').first().fill('demo@shoptify.dev');
await a.locator('input[type=password]').first().fill('demo1234');
await a.locator('button[type=submit]').first().click(); await a.waitForTimeout(1200);
await a.goto(`${A}/orders`); await a.waitForTimeout(1000);
await a.getByRole('button', { name: 'Xem' }).locator('visible=true').first().click(); await a.waitForTimeout(1000);
await a.getByRole('button', { name: /đã thanh toán/i }).click(); await a.waitForTimeout(800);
await a.screenshot({ path: 'shots/v2-admin-order.png', fullPage: true });
await a.getByRole('button', { name: /hủy đơn/i }).click(); await a.waitForTimeout(500);
await a.getByRole('button', { name: /xác nhận|hủy đơn/i }).last().click(); await a.waitForTimeout(1000);
assert(await a.getByText(/đã hủy/i).first().isVisible(), 'đơn chưa hiện Đã hủy');
await a.screenshot({ path: 'shots/v2-admin-cancelled.png', fullPage: true });

// 3) admin mobile: drawer + không cuộn ngang
const m = await b.newPage({ viewport: { width: 375, height: 812 } });
await m.goto(`${A}/login`);
await m.locator('input[type=email]').first().fill('demo@shoptify.dev');
await m.locator('input[type=password]').first().fill('demo1234');
await m.locator('button[type=submit]').first().click(); await m.waitForTimeout(1200);
for (const path of ['', '/orders', '/products', '/discounts']) {
  await m.goto(A + path); await m.waitForTimeout(900);
  assert(!(await m.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), `cuộn ngang admin ${path}`);
  await m.screenshot({ path: `shots/v2-admin-m375${path.replace('/', '-') || '-home'}.png` });
}
console.log('LỖI JS:', errs.length ? errs : 'không'); console.log('V2 OK'); await b.close();
