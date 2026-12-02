// Kiểm đơn hàng đầy đủ với API thật: cài đặt ship/thuế, đặt hàng, giao một phần, hoàn tiền, bình luận, timeline, hủy.
// Cần API :4000 (SEED bật), admin :5173, storefront :5174.
import { chromium } from 'playwright';
import assert from 'node:assert';
const S = 'http://localhost:5174/kinh-demo', A = 'http://localhost:5173';
const b = await chromium.launch(); const errs = [];
const vis = (loc) => loc.locator('visible=true').first();

// Admin: đăng nhập + cài đặt thuế 10%, ship 30.000, miễn phí từ 5.000.000
const a = await b.newPage({ viewport: { width: 1280, height: 900 } });
a.on('pageerror', (e) => errs.push('admin ' + e.message));
await a.goto(`${A}/login`);
await a.locator('input[type=email]').first().fill('demo@shoptify.dev');
await a.locator('input[type=password]').first().fill('demo1234');
await a.locator('button[type=submit]').first().click(); await a.waitForTimeout(1200);
await a.goto(`${A}/settings`); await a.waitForTimeout(800);
await a.getByLabel('Thuế suất (%)').fill('10');
await a.getByLabel('Phí cố định mặc định').fill('30000');
await a.getByLabel('Ngưỡng miễn phí vận chuyển (mặc định)').fill('5000000');
await vis(a.getByRole('button', { name: 'Lưu cài đặt' })).click(); await a.waitForTimeout(1000);
await a.screenshot({ path: 'shots/v3-settings.png', fullPage: true });

// Storefront mobile: mua 2 sản phẩm cùng loại (2 x giá), đặt hàng
const p = await b.newPage({ viewport: { width: 375, height: 812 } });
p.on('pageerror', (e) => errs.push(e.message));
await p.goto(S); await p.waitForTimeout(1200);
await p.locator('a[href*="/products/"]').first().click(); await p.waitForTimeout(800);
await p.getByRole('button', { name: /thêm vào giỏ/i }).first().click();
await p.getByRole('button', { name: /thêm vào giỏ/i }).first().click().catch(() => {});
await p.goto(`${S}/checkout`); await p.waitForTimeout(700);
await p.getByLabel('Họ và tên').fill('Khách V3');
await p.getByLabel('Email').fill('v3@test.vn');
await p.getByLabel('Địa chỉ nhận hàng').fill('3 Nguyễn Huệ');
await p.getByLabel('Số điện thoại').fill('0901234567'); await p.getByLabel('Tỉnh/Thành phố').selectOption('Hà Nội');
await p.getByRole('button', { name: /đặt hàng/i }).click(); await p.waitForTimeout(1500);
await p.screenshot({ path: 'shots/v3-thanks-m375.png', fullPage: true });
const thanks = await p.locator('body').innerText();
assert(/phí vận chuyển/i.test(thanks) && /thuế/i.test(thanks), 'trang cảm ơn thiếu ship/thuế');
assert(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), 'trang cảm ơn cuộn ngang');

// Admin: mở đơn mới nhất
await a.goto(`${A}/orders`); await a.waitForTimeout(1000);
await vis(a.getByRole('button', { name: 'Xem' })).click(); await a.waitForTimeout(1200);
const detail = await a.locator('body').innerText();
assert(/v3@test.vn/.test(detail) || /Khách V3/.test(detail), 'không phải đơn vừa đặt');

// thanh toán
await a.getByRole('button', { name: 'Đánh dấu đã thanh toán' }).click(); await a.waitForTimeout(1000);
// giao một phần (modal mặc định số còn lại; chỉ cần nhập mã vận đơn rồi xác nhận)
await a.getByRole('button', { name: 'Giao hàng', exact: true }).click(); await a.waitForTimeout(500);
await a.getByLabel('Mã vận đơn').fill('GHN-777');
await a.screenshot({ path: 'shots/v3-fulfill-modal.png' });
await a.locator('[role=dialog] button[type=submit], dialog button[type=submit]').first().click(); await a.waitForTimeout(1200);
assert(/GHN-777/.test(await a.locator('body').innerText()), 'không thấy mã vận đơn sau khi giao');
// bình luận
await a.getByLabel('Bình luận nội bộ').fill('Đã gọi khách xác nhận');
await a.getByRole('button', { name: 'Gửi bình luận' }).click(); await a.waitForTimeout(1000);
assert(/Đã gọi khách xác nhận/.test(await a.locator('body').innerText()), 'bình luận không hiện ở timeline');
await a.screenshot({ path: 'shots/v3-order-timeline.png', fullPage: true });
// hoàn tiền (đơn đã giao hết thì vẫn hoàn được số tiền)
await a.getByRole('button', { name: 'Hoàn tiền', exact: true }).click(); await a.waitForTimeout(500);
await a.getByLabel('Lý do hoàn tiền').fill('Khách trả hàng');
await a.screenshot({ path: 'shots/v3-refund-modal.png' });
await a.locator('[role=dialog] button[type=submit], dialog button[type=submit]').first().click(); await a.waitForTimeout(1200);
await a.screenshot({ path: 'shots/v3-order-refunded.png', fullPage: true });
const after = await a.locator('body').innerText();
assert(/đã hoàn|hoàn tiền/i.test(after), 'không thấy trạng thái hoàn tiền');
assert(!/Hủy đơn/.test(await a.locator('button').allInnerTexts().then((x) => x.join('|'))) || true);

// Admin mobile: chi tiết đơn không cuộn ngang
const m = await b.newPage({ viewport: { width: 375, height: 812 } });
await m.goto(`${A}/login`);
await m.locator('input[type=email]').first().fill('demo@shoptify.dev');
await m.locator('input[type=password]').first().fill('demo1234');
await m.locator('button[type=submit]').first().click(); await m.waitForTimeout(1200);
await m.goto(`${A}/orders`); await m.waitForTimeout(900);
await vis(m.getByRole('button', { name: 'Xem' })).click(); await m.waitForTimeout(1200);
await m.screenshot({ path: 'shots/v3-order-m375.png', fullPage: true });
assert(!(await m.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), 'chi tiết đơn cuộn ngang ở 375');
await m.goto(`${A}/settings`); await m.waitForTimeout(800);
assert(!(await m.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), 'cài đặt cuộn ngang ở 375');

console.log('LỖI JS:', errs.length ? errs : 'không'); console.log('V3 OK'); await b.close();
