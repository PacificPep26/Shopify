// Kiểm dữ liệu giao diện cửa hàng. Token được đặt thành CSS custom property trên trang khách, nên chỉ cho giá trị "an toàn":
// không url(), không dấu ngoặc nhọn/chấm phẩy/@import/dấu gạch chéo ngược, giới hạn độ dài và số lượng.
const KEY = /^(--)?[a-z][a-z0-9.-]{0,40}$/;
const VALUE = /^[#A-Za-z0-9(),.%\s'"/_-]{1,80}$/;
const BAD = /url\s*\(|expression|@import|javascript:|\/\*|\/\//i;
const safe = (v) => typeof v === 'string' && VALUE.test(v) && !BAD.test(v);
const IMAGE = /^(\/api\/uploads\/[0-9a-f]{24}|https:\/\/[^\s"'<>\\]{1,480})$/;

export function validateTheme(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'giao diện không hợp lệ' };
  const out = { tokens: {}, hero: {} };
  let count = 0;
  const put = (key, v, target) => {
    if (!KEY.test(key) || !safe(v) || ++count > 60) return false;
    target[key] = v; return true;
  };
  const tokens = body.tokens ?? {};
  if (typeof tokens !== 'object' || Array.isArray(tokens)) return { error: 'token giao diện không hợp lệ' };
  for (const [k, v] of Object.entries(tokens)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) { // nhóm: { color: { primary: '#000' } }
      if (!KEY.test(k)) return { error: `nhóm token "${k}" không hợp lệ` };
      out.tokens[k] = {};
      for (const [k2, v2] of Object.entries(v)) if (!put(k2, v2, out.tokens[k])) return { error: `giá trị token "${k}.${k2}" không hợp lệ` };
    } else if (!put(k, v, out.tokens)) return { error: `giá trị token "${k}" không hợp lệ` };
  }
  const h = body.hero ?? {};
  if (typeof h !== 'object' || Array.isArray(h)) return { error: 'phần hero không hợp lệ' };
  out.hero = { title: String(h.title ?? '').slice(0, 120), subtitle: String(h.subtitle ?? '').slice(0, 240), image: String(h.image ?? '') };
  if (out.hero.image && !IMAGE.test(out.hero.image)) return { error: 'ảnh hero phải là ảnh đã tải lên hoặc liên kết https' };
  return { theme: out };
}

// Tương phản WCAG 2.2 giữa hai màu #rrggbb. Dùng để chặn bảng màu AI sinh ra mà chữ không đọc được.
const lum = (h) => { const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const mix = (hex, to, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + parseInt(to.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');

// Giữ nguyên màu nếu đã đủ tương phản với MỌI nền; nếu không, pha dần về đen hoặc trắng (hướng nào cần ít bước hơn) đến khi đạt.
function adjustFor(color, backgrounds, min = 4.5) {
  const ok = (c) => backgrounds.every((b) => contrast(c, b) >= min);
  if (ok(color)) return color;
  let best = null;
  for (const to of ['#000000', '#ffffff']) for (let k = 0.05; k <= 1.0001; k += 0.05) if (ok(mix(color, to, k))) { if (!best || k < best.k) best = { k, c: mix(color, to, k) }; break; }
  return best ? best.c : null;
}

// Màu cửa hàng thực sự dùng: chữ trên nền trang và nền thẻ, chữ trắng trên nút chính (primaryText mặc định là trắng), liên kết/điểm nhấn trên nền thẻ.
// Màu AI sinh ra hơi nhạt thì TỰ làm đậm cho đạt 4,5:1 (đỡ mất một lượt AI) và báo đã chỉnh màu nào; chỉ từ chối khi không thể chỉnh.
export function fixPalette(colors) {
  const c = { ...(colors || {}) }; const adjusted = [], problems = [];
  const fix = (key, backgrounds) => {
    if (!c[key]) return;
    const bgs = backgrounds.filter(Boolean); if (!bgs.length) return;
    const next = adjustFor(c[key], bgs);
    if (!next) problems.push(`không chỉnh được màu ${key} cho đủ tương phản 4.5:1`);
    else if (next !== c[key]) { c[key] = next; adjusted.push(key); }
  };
  fix('text', [c.bg, c.surface]); fix('primary', ['#ffffff']); fix('accent', [c.surface]);
  return { colors: c, adjusted, problems };
}
