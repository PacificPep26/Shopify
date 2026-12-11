import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { User, Organization } from './models.js';
import { verifyTotp, newSecret, otpauthUrl, encrypt, decrypt, sha, newRecoveryCodes } from './totp.js';
import { requireOwner } from './tenancy.js';
import { loginResult } from './org.js';

const MAX_FAILED = 5, LOCK_MIN = 15;
const fmtCode = (c) => String(c || '').trim().toLowerCase();

// Đăng nhập bước 1 đã đúng mật khẩu và tài khoản bật 2FA: trả "thử thách" ngắn hạn, CHƯA có phiên.
export const twoFactorChallenge = (SECRET, user) => ({ twoFactorRequired: true, challenge: jwt.sign({ kind: '2fa', userId: String(user._id), v: user.tokenVersion || 0 }, SECRET, { expiresIn: '5m' }) });

export function mountTwoFactor(api, auth, wrap, SECRET) {
  // Kiểm một mã (TOTP hoặc mã khôi phục) cho user. Trả { ok } hoặc { error, status }. Có khóa chống dò và chống dùng lại mã.
  async function checkSecondFactor(user, { code, recoveryCode }) {
    if (user.locked2faUntil > new Date()) return { status: 429, error: `nhập sai mã quá nhiều lần, thử lại sau ${Math.ceil((user.locked2faUntil - Date.now()) / 60000)} phút` };
    let ok = false;
    if (recoveryCode) {
      const hash = sha(fmtCode(recoveryCode));
      const r = await User.updateOne({ _id: user._id, recoveryCodes: hash }, { $pull: { recoveryCodes: hash } }); // nguyên tử: mỗi mã khôi phục dùng đúng một lần
      ok = r.modifiedCount === 1;
    } else if (code) {
      const step = verifyTotp(decrypt(SECRET, user.totpSecretEnc), String(code).trim());
      if (step != null) { // chỉ nhận bước mới hơn bước đã dùng: một mã không dùng được hai lần
        const r = await User.updateOne({ _id: user._id, lastTotpStep: { $lt: step } }, { lastTotpStep: step });
        ok = r.modifiedCount === 1;
      }
    }
    if (!ok) {
      const f = await User.findByIdAndUpdate(user._id, { $inc: { failed2fa: 1 } }, { new: true });
      if (f.failed2fa >= MAX_FAILED) await User.updateOne({ _id: user._id }, { failed2fa: 0, locked2faUntil: new Date(Date.now() + LOCK_MIN * 60_000) });
      return { status: 401, error: 'mã xác thực không đúng' };
    }
    await User.updateOne({ _id: user._id }, { failed2fa: 0, locked2faUntil: null });
    return { ok: true };
  }

  api.post('/auth/2fa/verify', wrap(async (q, s) => {
    let t;
    try { t = jwt.verify(String(q.body.challenge || ''), SECRET); } catch { return s.status(401).json({ error: 'phiên xác thực hết hạn, hãy đăng nhập lại' }); }
    const u = t.kind === '2fa' && (await User.findById(t.userId));
    if (!u || !u.totpEnabled || (u.tokenVersion || 0) !== (t.v || 0)) return s.status(401).json({ error: 'phiên xác thực không hợp lệ' });
    if (typeof q.body.code !== 'string' && typeof q.body.recoveryCode !== 'string') return s.status(400).json({ error: 'nhập mã 6 số hoặc mã khôi phục' });
    const r = await checkSecondFactor(u, { code: q.body.code, recoveryCode: q.body.recoveryCode });
    if (!r.ok) return s.status(r.status).json({ error: r.error });
    const res = await loginResult(u, SECRET);
    res ? s.json(res) : s.status(403).json({ error: 'tài khoản chưa có cửa hàng nào' });
  }));

  // Bật 2FA: setup (sinh bí mật, chưa có hiệu lực) -> enable (nhập mã đầu tiên để chứng minh đã cài app) -> nhận mã khôi phục một lần.
  api.post('/auth/2fa/setup', auth, wrap(async (q, s) => {
    const u = await User.findById(q.userId);
    if (u.totpEnabled) return s.status(409).json({ error: 'xác thực 2 lớp đã được bật' });
    const secret = newSecret();
    await User.updateOne({ _id: u._id }, { totpPendingEnc: encrypt(SECRET, secret) });
    s.json({ secret, otpauthUrl: otpauthUrl(secret, u.email) });
  }));
  api.post('/auth/2fa/enable', auth, wrap(async (q, s) => {
    const u = await User.findById(q.userId);
    if (u.totpEnabled) return s.status(409).json({ error: 'xác thực 2 lớp đã được bật' });
    if (!u.totpPendingEnc) return s.status(400).json({ error: 'hãy bắt đầu cài đặt trước' });
    const step = verifyTotp(decrypt(SECRET, u.totpPendingEnc), String(q.body.code || '').trim());
    if (step == null) return s.status(400).json({ error: 'mã không đúng, hãy kiểm tra giờ trên điện thoại' });
    const codes = newRecoveryCodes();
    await User.updateOne({ _id: u._id }, { totpSecretEnc: u.totpPendingEnc, totpPendingEnc: null, totpEnabled: true, lastTotpStep: step, recoveryCodes: codes.map(sha), failed2fa: 0 });
    s.json({ enabled: true, recoveryCodes: codes }); // chỉ hiện một lần; DB chỉ giữ băm
  }));
  const reauth = async (q, s) => { // thao tác nhạy cảm cần mật khẩu và một mã 2FA hợp lệ
    const u = await User.findById(q.userId);
    if (!u.totpEnabled) { s.status(409).json({ error: 'xác thực 2 lớp chưa được bật' }); return null; }
    if (typeof q.body.password !== 'string' || !(await bcrypt.compare(q.body.password, u.passwordHash))) { s.status(400).json({ error: 'mật khẩu không đúng' }); return null; }
    const r = await checkSecondFactor(u, { code: q.body.code, recoveryCode: q.body.recoveryCode });
    if (!r.ok) { s.status(r.status).json({ error: r.error }); return null; }
    return u;
  };
  api.post('/auth/2fa/disable', auth, wrap(async (q, s) => {
    const org = await Organization.findById(q.orgId).select('require2fa');
    if (org?.require2fa) return s.status(409).json({ error: 'tổ chức đang bắt buộc xác thực 2 lớp, không thể tắt' });
    const u = await reauth(q, s); if (!u) return;
    await User.updateOne({ _id: u._id }, { totpEnabled: false, totpSecretEnc: null, totpPendingEnc: null, recoveryCodes: [], lastTotpStep: 0, $inc: { tokenVersion: 1 } }); // tắt 2FA đăng xuất mọi thiết bị
    s.json({ enabled: false });
  }));
  api.post('/auth/2fa/recovery-codes', auth, wrap(async (q, s) => {
    const u = await reauth(q, s); if (!u) return;
    const codes = newRecoveryCodes();
    await User.updateOne({ _id: u._id }, { recoveryCodes: codes.map(sha) });
    s.json({ recoveryCodes: codes });
  }));

  // Chủ sở hữu bắt buộc mọi thành viên phải bật 2FA mới dùng được quản trị.
  api.put('/org/2fa-policy', auth, requireOwner, wrap(async (q, s) => {
    const required = q.body.required === true;
    if (required && !(await User.findById(q.userId)).totpEnabled) return s.status(409).json({ error: 'hãy bật xác thực 2 lớp cho tài khoản của bạn trước' });
    await Organization.updateOne({ _id: q.orgId }, { require2fa: required });
    s.json({ require2fa: required });
  }));
}
