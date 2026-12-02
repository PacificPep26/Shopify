// Duyệt toàn bộ trang admin ở 1280 và 375 (bắt lỗi trang vỡ/mất route) + tạo đơn nháp + sửa tồn kho.
// Cần API :4000 (SEED bật), admin :5173.
import { chromium } from 'playwright';
import assert from 'node:assert';
const A = 'http://localhost:5173';
const b = await chromium.launch(); const errs = [];
const ROUTES = ['/', '/orders', '/draft-orders', '/draft-orders/new', '/abandoned-checkouts', '/products', '/products/new', '/inventory', '/collections', '/collections/new', '/discounts', '/discounts/new', '/customers', '/theme', '/settings'];
const BAD = /không thể tải|không tìm thấy trang|404|đã xảy ra lỗi|something went wrong/i;

async function login(page) {
  await page.goto(`${A}/login`);
  await page.locator('input[type=email]').first().fill('demo@shoptify.dev');
  await page.locator('input[type=password]').first().fill('demo1234');
  await page.locator('button[type=submit]').first().click(); await page.waitForTimeout(1200);
}
const sweep = async (name, vp) => {
  const p = await b.newPage({ viewport: vp });
  p.on('pageerror', (e) => errs.push(`${name} ${e.message}`));
  p.on('response', (r) => { if (r.url().includes('/api/') && r.status() >= 400 && ![401, 402, 409].includes(r.status())) errs.push(`${name} ${r.status()} ${r.url()}`); });
  await login(p);
  for (const r of ROUTES) {
    await p.goto(A + r); await p.waitForTimeout(700);
    const text = await p.locator('body').innerText();
    assert(text.trim().length > 40, `${name}: trang ${r} trống`);
    assert(!BAD.test(text), `${name}: trang ${r} báo lỗi: ${text.match(BAD)?.[0]}`);
    assert(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), `${name}: ${r} cuộn ngang`);
    if (['/draft-orders/new', '/inventory', '/products/new'].includes(r)) await p.screenshot({ path: `shots/v4-${name}-${r.replace(/\//g, '_')}.png`, fullPage: true });
  }
  return p;
};
const desk = await sweep('d1280', { width: 1280, height: 900 });
await sweep('m375', { width: 375, height: 812 });

// Tồn kho: sửa tại chỗ rồi tải lại phải còn nguyên
await desk.goto(`${A}/inventory`); await desk.waitForTimeout(900);
const box = desk.getByLabel(/Tồn kho Aviator Classic Đen/).locator('visible=true').first();
const want = String(((Number(await box.inputValue()) || 0) % 90) + 3); // luôn khác giá trị cũ để chạy lại được
await box.fill(want); await box.blur(); await desk.waitForTimeout(400);
const save = box.locator('xpath=ancestor::*[.//button[normalize-space()="Lưu"]][1]').getByRole('button', { name: 'Lưu' }); // nút Lưu của chính dòng này
await save.click();
await desk.waitForTimeout(1200); await desk.reload(); await desk.waitForTimeout(1000);
assert.equal(await desk.getByLabel(/Tồn kho Aviator Classic Đen/).locator('visible=true').first().inputValue(), want, 'tồn kho không được lưu');

// Đơn nháp: tạo qua UI, hoàn tất, thấy đơn
await desk.goto(`${A}/draft-orders/new`); await desk.waitForTimeout(900);
await desk.getByRole('button', { name: 'Thêm sản phẩm' }).locator('visible=true').first().click(); await desk.waitForTimeout(500);
await desk.getByLabel('Tên khách hàng').locator('visible=true').fill('Khách Zalo');
await desk.getByLabel('Email khách hàng').locator('visible=true').fill('zalo@test.vn');
const sel = desk.getByLabel('Sản phẩm').locator('visible=true').first();
await sel.selectOption({ index: 1 }).catch(async () => { await sel.click(); await desk.keyboard.press('ArrowDown'); await desk.keyboard.press('Enter'); });
await desk.waitForTimeout(400);
const vsel = desk.getByLabel('Biến thể').locator('visible=true').first();
if (await vsel.count()) await vsel.selectOption({ index: 1 }).catch(() => {});
await desk.getByLabel('Giá riêng (tùy chọn)').locator('visible=true').first().fill('500000');
await desk.screenshot({ path: 'shots/v4-draft-filled.png', fullPage: true });
await desk.getByRole('button', { name: 'Tạo đơn (đã thanh toán)' }).click(); await desk.waitForTimeout(2000);
const after = await desk.locator('body').innerText();
assert(/Khách Zalo|zalo@test.vn/.test(after) && /Đơn hàng #\d+/.test(after), 'không chuyển tới chi tiết đơn vừa tạo');
assert(/Đã thanh toán/.test(after), 'đơn nháp đã thanh toán nhưng không hiện trạng thái');
assert(/500\.000/.test(after), 'giá riêng không được áp');
await desk.screenshot({ path: 'shots/v4-draft-completed.png', fullPage: true });

console.log('LỖI JS/API:', errs.length ? errs : 'không'); console.log('V4 OK'); await b.close();
