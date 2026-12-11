import test, { before, after } from 'node:test';
import assert from 'node:assert';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
process.env.AUTH_RATE = '1000';
process.env.PLATFORM_REQUIRE_2FA = '1';
import { createApp } from '../src/app.js';
import { User } from '../src/models.js';
import { hotp, totp, verifyTotp, base32Encode, base32Decode, stepOf, encrypt, decrypt } from '../src/totp.js';

let mem, server, base;
before(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri());
  server = createApp().listen(0);
  base = `http://localhost:${server.address().port}/api`;
});
after(async () => { server.close(); await mongoose.disconnect(); await mem.stop(); });

const call = async (path, { token, method = 'GET', body } = {}) => {
  const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) }, body: body && JSON.stringify(body) });
  return { status: r.status, json: await r.json().catch(() => null) };
};
const post = (p, body, token) => call(p, { method: 'POST', body, token });
const signup = (email) => post('/auth/register', { email, password: 'matkhau-123', storeName: 'S' }).then((r) => r.json);
// Mã ở bước thời gian hiện tại + offset. Mỗi lần dùng một mã khác nhau vì máy chủ chặn dùng lại cùng một bước.
// Bước gốc ghi nhớ một lần cho mỗi bí mật, để kết quả không phụ thuộc việc test chạy qua ranh giới 30 giây của đồng hồ thật.
const baseStep = new Map();
const codeAt = (secret, offset = 0) => { if (!baseStep.has(secret)) baseStep.set(secret, stepOf()); return hotp(base32Decode(secret), baseStep.get(secret) + offset); };
async function enable(o) {
  const setup = (await post('/auth/2fa/setup', {}, o.token)).json;
  const en = await post('/auth/2fa/enable', { code: codeAt(setup.secret) }, o.token);
  return { secret: setup.secret, recovery: en.json.recoveryCodes, lastOffset: 0, status: en.status };
}

test('TOTP/HOTP đúng vectơ chuẩn RFC 4226 và RFC 6238; base32; mã hóa bí mật', () => {
  const key = Buffer.from('12345678901234567890');
  assert.deepEqual([0, 1, 2, 3, 4].map((c) => hotp(key, c)), ['755224', '287082', '359152', '969429', '338314']); // RFC 4226 phụ lục D
  assert.equal(hotp(key, 59 / 30 | 0, 8), '94287082'); // RFC 6238, T=59s, SHA-1, 8 chữ số
  assert.equal(hotp(key, Math.floor(1111111109 / 30), 8), '07081804');
  assert.equal(base32Encode(Buffer.from('foobar')), 'MZXW6YTBOI'); assert.equal(base32Decode('MZXW6YTBOI').toString(), 'foobar');
  assert.throws(() => base32Decode('không-phải-base32!'));
  const secret = base32Encode(key); const now = 1_700_000_000_000;
  assert.equal(verifyTotp(secret, totp(key, now), now), stepOf(now));
  assert.equal(verifyTotp(secret, totp(key, now - 30000), now), stepOf(now) - 1); // lệch 30 giây vẫn nhận
  assert.equal(verifyTotp(secret, totp(key, now - 120000), now), null); // lệch 2 phút thì không
  assert.equal(verifyTotp(secret, '12345', now), null); assert.equal(verifyTotp(secret, 'abcdef', now), null);
  const enc = encrypt('khoa', 'BI-MAT'); assert.notEqual(enc, 'BI-MAT'); assert.equal(decrypt('khoa', enc), 'BI-MAT');
  assert.throws(() => decrypt('khoa-sai', enc)); // sai khóa hoặc bị sửa thì không giải được
});

test('bật 2FA: cần chứng minh đã cài app; đăng nhập hai bước; mã dùng lại, sai mã, thử thách hết hạn đều bị từ chối', async () => {
  const o = await signup('a2fa@t.vn');
  const setup = (await post('/auth/2fa/setup', {}, o.token)).json;
  assert.match(setup.otpauthUrl, /^otpauth:\/\/totp\/Shoptify:a2fa%40t\.vn\?secret=[A-Z2-7]+&issuer=Shoptify/);
  assert.equal((await post('/auth/2fa/enable', { code: '000000' }, o.token)).status, 400); // sai mã thì chưa bật
  assert.equal((await post('/auth/login', { email: 'a2fa@t.vn', password: 'matkhau-123' })).json.twoFactorRequired, undefined);
  const en = await post('/auth/2fa/enable', { code: codeAt(setup.secret) }, o.token);
  assert.equal(en.status, 200); assert.equal(en.json.recoveryCodes.length, 8); assert.match(en.json.recoveryCodes[0], /^[0-9a-f]{5}-[0-9a-f]{5}$/);
  assert.equal((await post('/auth/2fa/setup', {}, o.token)).status, 409); // đã bật
  assert.equal((await call('/me', { token: o.token })).json.twoFactorEnabled, true);
  const raw = await User.findOne({ email: 'a2fa@t.vn' });
  assert.ok(!raw.totpSecretEnc.includes(setup.secret), 'bí mật 2FA phải lưu mã hóa'); assert.ok(raw.recoveryCodes.every((h) => /^[0-9a-f]{64}$/.test(h)), 'mã khôi phục phải lưu dạng băm');

  const step1 = await post('/auth/login', { email: 'a2fa@t.vn', password: 'matkhau-123' });
  assert.equal(step1.json.twoFactorRequired, true); assert.equal(step1.json.token, undefined); assert.ok(step1.json.challenge);
  assert.equal((await call('/products', { token: step1.json.challenge })).status, 401); // thử thách không phải phiên
  assert.equal((await post('/auth/2fa/verify', { challenge: step1.json.challenge, code: '123456' })).status, 401);
  assert.equal((await post('/auth/2fa/verify', { challenge: 'rac', code: '123456' })).status, 401);
  assert.equal((await post('/auth/2fa/verify', { challenge: step1.json.challenge })).status, 400);
  assert.equal((await post('/auth/2fa/verify', { challenge: step1.json.challenge, code: { $ne: 1 } })).status, 400);
  // mã vừa dùng để bật (bước hiện tại) không dùng lại được; dùng mã của bước kế tiếp
  assert.equal((await post('/auth/2fa/verify', { challenge: step1.json.challenge, code: codeAt(setup.secret) })).status, 401);
  const ok = await post('/auth/2fa/verify', { challenge: step1.json.challenge, code: codeAt(setup.secret, 1) });
  assert.equal(ok.status, 200); assert.ok(ok.json.token);
  assert.equal((await call('/products', { token: ok.json.token })).status, 200);
  assert.equal((await post('/auth/2fa/verify', { challenge: step1.json.challenge, code: codeAt(setup.secret, 1) })).status, 401); // replay cùng mã
  // Thử thách bị vô hiệu khi mật khẩu đổi (tokenVersion tăng)
  const s2 = await post('/auth/login', { email: 'a2fa@t.vn', password: 'matkhau-123' });
  await post('/auth/change-password', { oldPassword: 'matkhau-123', newPassword: 'matkhau-456' }, ok.json.token);
  assert.equal((await post('/auth/2fa/verify', { challenge: s2.json.challenge, code: codeAt(setup.secret, -1) })).status, 401);
});

test('khóa tạm khi đoán mã sai nhiều lần; mã khôi phục dùng được đúng một lần', async () => {
  const o = await signup('rec@t.vn'); const f = await enable(o);
  const challenge = async () => (await post('/auth/login', { email: 'rec@t.vn', password: 'matkhau-123' })).json.challenge;
  const ch = await challenge();
  const good = await post('/auth/2fa/verify', { challenge: ch, recoveryCode: f.recovery[0].toUpperCase() }); // không phân biệt hoa thường
  assert.equal(good.status, 200);
  assert.equal((await post('/auth/2fa/verify', { challenge: await challenge(), recoveryCode: f.recovery[0] })).status, 401); // đã dùng
  assert.equal((await post('/auth/2fa/verify', { challenge: await challenge(), recoveryCode: f.recovery[1] })).status, 200); // mã khác vẫn dùng được
  for (let i = 0; i < 5; i++) assert.equal((await post('/auth/2fa/verify', { challenge: await challenge(), code: '000000' })).status, 401);
  const locked = await post('/auth/2fa/verify', { challenge: await challenge(), code: codeAt(f.secret, 1) }); // kể cả mã đúng
  assert.equal(locked.status, 429); assert.match(locked.json.error, /thử lại sau/);
  await User.updateOne({ email: 'rec@t.vn' }, { locked2faUntil: new Date(Date.now() - 1000) });
  assert.equal((await post('/auth/2fa/verify', { challenge: await challenge(), code: codeAt(f.secret, 1) })).status, 200);
});

test('tắt 2FA và tạo lại mã khôi phục cần mật khẩu + mã; tắt thì đăng xuất mọi thiết bị', async () => {
  const o = await signup('off@t.vn'); const f = await enable(o);
  assert.equal((await post('/auth/2fa/disable', { password: 'sai', code: codeAt(f.secret, 1) }, o.token)).status, 400);
  assert.equal((await post('/auth/2fa/disable', { password: 'matkhau-123' }, o.token)).status, 401); // thiếu mã
  const regen = await post('/auth/2fa/recovery-codes', { password: 'matkhau-123', code: codeAt(f.secret, 1) }, o.token);
  assert.equal(regen.status, 200); assert.notDeepEqual(regen.json.recoveryCodes, f.recovery);
  const ch = (await post('/auth/login', { email: 'off@t.vn', password: 'matkhau-123' })).json.challenge;
  assert.equal((await post('/auth/2fa/verify', { challenge: ch, recoveryCode: f.recovery[0] })).status, 401); // bộ mã cũ vô hiệu
  assert.equal((await post('/auth/2fa/disable', { password: 'matkhau-123', recoveryCode: regen.json.recoveryCodes[0] }, o.token)).status, 200);
  assert.equal((await call('/me', { token: o.token })).status, 401); // đăng xuất mọi thiết bị
  const again = await post('/auth/login', { email: 'off@t.vn', password: 'matkhau-123' });
  assert.ok(again.json.token); assert.equal(again.json.twoFactorRequired, undefined);
  assert.equal((await post('/auth/2fa/disable', { password: 'matkhau-123', code: '123456' }, again.json.token)).status, 409); // chưa bật
});

test('tổ chức bắt buộc 2FA: thành viên chưa bật chỉ vào được trang cài đặt 2FA; chủ phải bật trước', async () => {
  const o = await signup('org2fa@t.vn');
  assert.equal((await call('/org/2fa-policy', { token: o.token, method: 'PUT', body: { required: true } })).status, 409); // chủ chưa bật
  const f = await enable(o);
  const invite = (await post('/staff/invite', { email: 'nv@t.vn', role: 'staff' }, o.token)).json;
  const staff = (await post('/auth/accept-invite', { token: invite.inviteToken, password: 'matkhau-123', name: 'NV' })).json;
  assert.equal((await call('/products', { token: staff.token })).status, 200);
  assert.equal((await call('/org/2fa-policy', { token: staff.token, method: 'PUT', body: { required: true } })).status, 403); // nhân viên không đặt được
  assert.equal((await call('/org/2fa-policy', { token: o.token, method: 'PUT', body: { required: true } })).status, 200);
  const blocked = await call('/products', { token: staff.token });
  assert.equal(blocked.status, 403); assert.equal(blocked.json.twoFactorSetupRequired, true);
  assert.equal((await call('/me', { token: staff.token })).status, 200);
  const setup = (await post('/auth/2fa/setup', {}, staff.token)).json;
  assert.equal((await post('/auth/2fa/enable', { code: codeAt(setup.secret) }, staff.token)).status, 200);
  assert.equal((await call('/products', { token: staff.token })).status, 200);
  assert.equal((await post('/auth/2fa/disable', { password: 'matkhau-123', code: codeAt(setup.secret, 1) }, staff.token)).status, 409); // đang bắt buộc
  assert.equal((await call('/me', { token: o.token })).json.require2fa, true);
  void f;
});

test('quản trị nền tảng bắt buộc bật 2FA (khi PLATFORM_REQUIRE_2FA=1 hoặc production)', async () => {
  const o = await signup('plat@t.vn');
  await User.updateOne({ email: 'plat@t.vn' }, { isPlatformAdmin: true });
  const no = await call('/platform/stats', { token: o.token });
  assert.equal(no.status, 403); assert.equal(no.json.twoFactorSetupRequired, true);
  await enable(o);
  assert.equal((await call('/platform/stats', { token: o.token })).status, 200);
});
