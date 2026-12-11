import test, { before, after } from 'node:test';
import assert from 'node:assert';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { PasswordReset, User } from '../src/models.js';

let mem, server, base, sent = [];
before(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri());
  server = createApp({ mailer: async (m) => { sent.push(m); } }).listen(0);
  base = `http://localhost:${server.address().port}/api`;
});
after(async () => { server.close(); await mongoose.disconnect(); await mem.stop(); });

const call = async (path, { token, method = 'GET', body } = {}) => {
  const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) }, body: body && JSON.stringify(body) });
  return { status: r.status, json: await r.json().catch(() => null) };
};
const post = (p, body, token) => call(p, { method: 'POST', body, token });
const tick = () => new Promise((r) => setTimeout(r, 40));
const signup = (email) => post('/auth/register', { email, password: 'secret123', storeName: 'S' }).then((r) => r.json);

test('quên mật khẩu: luôn 200 (không lộ email), chỉ gửi mail khi tài khoản có thật', async () => {
  sent.length = 0;
  await signup('pw1@t.com');
  assert.equal((await post('/auth/forgot', { email: 'khong-co@t.com' })).status, 200);
  assert.equal((await post('/auth/forgot', {})).status, 200);
  await tick(); assert.equal(sent.length, 0);
  assert.equal((await post('/auth/forgot', { email: 'PW1@t.com' })).status, 200);
  await tick();
  assert.equal(sent.length, 1); assert.equal(sent[0].to, 'pw1@t.com');
  assert.match(sent[0].html, /reset-password\?token=[0-9a-f]{48}/);
});

test('đặt lại mật khẩu: dùng một lần, mật khẩu cũ hết hiệu lực, mọi phiên cũ bị đăng xuất', async () => {
  sent.length = 0;
  const o = await signup('pw2@t.com');
  assert.equal((await call('/products', { token: o.token })).status, 200);
  await post('/auth/forgot', { email: 'pw2@t.com' }); await tick();
  const tok = sent[0].html.match(/token=([0-9a-f]+)/)[1];
  assert.equal((await post('/auth/reset', { token: tok, password: '123' })).status, 400); // yếu: chưa đốt token
  assert.equal((await post('/auth/reset', { token: 'sai', password: 'newpass1' })).status, 400);
  assert.equal((await post('/auth/reset', { token: tok, password: 'newpass1' })).status, 200);
  assert.equal((await post('/auth/reset', { token: tok, password: 'another1' })).status, 400); // đã dùng
  assert.equal((await call('/products', { token: o.token })).status, 401); // phiên cũ chết
  assert.equal((await post('/auth/login', { email: 'pw2@t.com', password: 'secret123' })).status, 401);
  const nl = await post('/auth/login', { email: 'pw2@t.com', password: 'newpass1' });
  assert.equal(nl.status, 200);
  assert.equal((await call('/products', { token: nl.json.token })).status, 200);
});

test('liên kết hết hạn bị từ chối', async () => {
  const o = await signup('pw3@t.com');
  const u = await User.findOne({ email: 'pw3@t.com' });
  const token = crypto.randomBytes(8).toString('hex');
  await PasswordReset.create({ userId: u._id, tokenHash: crypto.createHash('sha256').update(token).digest('hex'), expiresAt: new Date(Date.now() - 1000) });
  assert.equal((await post('/auth/reset', { token, password: 'newpass1' })).status, 400);
  assert.equal((await call('/products', { token: o.token })).status, 200); // không ảnh hưởng phiên
});

test('đổi mật khẩu: cần mật khẩu cũ đúng; phiên này nhận token mới, phiên khác bị đăng xuất', async () => {
  const o = await signup('pw4@t.com');
  const other = (await post('/auth/login', { email: 'pw4@t.com', password: 'secret123' })).json; // một phiên khác
  assert.equal((await post('/auth/change-password', { oldPassword: 'sai', newPassword: 'newpass1' }, o.token)).status, 400);
  assert.equal((await post('/auth/change-password', { oldPassword: 'secret123', newPassword: '1' }, o.token)).status, 400);
  assert.equal((await post('/auth/change-password', { oldPassword: 'secret123', newPassword: 'newpass1' })).status, 401); // phải đăng nhập
  const r = await post('/auth/change-password', { oldPassword: 'secret123', newPassword: 'newpass1' }, o.token);
  assert.equal(r.status, 200);
  assert.equal((await call('/products', { token: r.json.token })).status, 200);
  assert.equal((await call('/products', { token: o.token })).status, 401);
  assert.equal((await call('/products', { token: other.token })).status, 401);
});
