// Upload ảnh qua UI: sản phẩm, bộ sưu tập, hero. Ảnh PNG 2x2 hợp lệ tạo tại chỗ; kiểm file giả (SVG) bị từ chối.
import { chromium } from 'playwright';
import assert from 'node:assert';
import fs from 'node:fs';
const A = 'http://localhost:5173', S = 'http://localhost:5174';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFElEQVR4nGP8z8Dwn4EIwDiqEF8oAC9DAQHF1tZJAAAAAElFTkSuQmCC', 'base64');
fs.writeFileSync('shots/_t.png', PNG); fs.writeFileSync('shots/_bad.svg', '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
const b = await chromium.launch(); const errs = [];
const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
p.on('pageerror', (e) => errs.push(e.message));
let uploaded = [];
p.on('response', async (r) => { if (r.url().endsWith('/api/uploads') && r.request().method() === 'POST') uploaded.push(r.status()); });
await p.goto(`${A}/login`);
await p.locator('input[type=email]').first().fill('demo@shoptify.dev');
await p.locator('input[type=password]').first().fill('demo1234');
await p.locator('button[type=submit]').first().click(); await p.waitForTimeout(1500);

for (const route of ['/products/new', '/collections/new', '/theme']) {
  await p.goto(A + route); await p.waitForTimeout(1000);
  const files = p.locator('input[type=file]');
  assert((await files.count()) > 0, `${route}: không có điều khiển tải ảnh`);
  uploaded = [];
  await files.first().setInputFiles('shots/_t.png'); await p.waitForTimeout(1500);
  assert(uploaded.includes(201), `${route}: tải ảnh không thành công (${uploaded})`);
  const src = await p.locator('img[src*="/api/uploads/"]').first().getAttribute('src').catch(() => null);
  assert(src, `${route}: không thấy ảnh xem trước`);
  const ok = await p.evaluate(async (u) => { const r = await fetch(u); return r.ok && r.headers.get('content-type') === 'image/png'; }, src);
  assert(ok, `${route}: ảnh không tải lại được`);
  uploaded = [];
  await files.first().setInputFiles('shots/_bad.svg'); await p.waitForTimeout(1200);
  assert(!uploaded.includes(201), `${route}: SVG không được nhận`);
  assert(/PNG|JPEG|WEBP|định dạng/i.test(await p.locator('body').innerText()), `${route}: không báo lỗi định dạng`);
  await p.screenshot({ path: `shots/v6-upload-${route.replace(/\//g, '_')}.png`, fullPage: true });
}
console.log('LỖI JS:', errs.length ? errs : 'không'); console.log('V6 OK'); await b.close();
