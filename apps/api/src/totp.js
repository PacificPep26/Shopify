import crypto from 'node:crypto';

// TOTP (RFC 6238) + HOTP (RFC 4226), SHA-1, 6 chữ số, chu kỳ 30 giây: tương thích Google Authenticator, Authy, 1Password...
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const base32Encode = (buf) => {
  let bits = 0, value = 0, out = '';
  for (const b of buf) { value = (value << 8) | b; bits += 8; while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
};
export const base32Decode = (str) => {
  let bits = 0, value = 0; const out = [];
  for (const c of String(str).replace(/=+$/, '').toUpperCase()) {
    const i = B32.indexOf(c); if (i < 0) throw new Error('base32 không hợp lệ');
    value = (value << 5) | i; bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(out);
};

export function hotp(secret, counter, digits = 6) {
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(counter));
  const h = crypto.createHmac('sha1', secret).update(msg).digest();
  const o = h[h.length - 1] & 15;
  const n = ((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 10 ** digits).padStart(digits, '0');
}
export const stepOf = (now = Date.now()) => Math.floor(now / 30000);
export const totp = (secret, now = Date.now()) => hotp(secret, stepOf(now));

// Trả bước thời gian khớp (số nguyên) hoặc null. Cho lệch ±1 bước (30 giây) do đồng hồ điện thoại. So sánh thời gian không đổi.
export function verifyTotp(secretBase32, code, now = Date.now()) {
  if (!/^\d{6}$/.test(String(code))) return null;
  const secret = base32Decode(secretBase32);
  let hit = null;
  for (const d of [-1, 0, 1]) {
    const step = stepOf(now) + d;
    const a = Buffer.from(hotp(secret, step)), b = Buffer.from(String(code));
    if (crypto.timingSafeEqual(a, b)) hit = step;
  }
  return hit;
}
export const newSecret = () => base32Encode(crypto.randomBytes(20));
export const otpauthUrl = (secret, account, issuer = 'Shoptify') => `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(account)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;

// Bí mật TOTP lưu mã hóa AES-256-GCM trong DB (khóa suy ra từ JWT_SECRET, nên lộ DB riêng thì chưa lộ bí mật 2FA).
// shortcut: dùng chung JWT_SECRET làm gốc khóa; đổi JWT_SECRET sẽ làm hỏng 2FA đã bật, khi cần xoay khóa hãy tách DATA_KEY riêng.
const keyOf = (SECRET) => crypto.createHash('sha256').update(`${SECRET}:totp`).digest();
export function encrypt(SECRET, text) {
  const iv = crypto.randomBytes(12); const c = crypto.createCipheriv('aes-256-gcm', keyOf(SECRET), iv);
  const enc = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString('base64')).join('.');
}
export function decrypt(SECRET, payload) {
  const [iv, tag, enc] = String(payload).split('.').map((x) => Buffer.from(x, 'base64'));
  const d = crypto.createDecipheriv('aes-256-gcm', keyOf(SECRET), iv); d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString('utf8');
}
export const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
export const newRecoveryCodes = (n = 8) => Array.from({ length: n }, () => { const h = crypto.randomBytes(5).toString('hex'); return `${h.slice(0, 5)}-${h.slice(5)}`; });
