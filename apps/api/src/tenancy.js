import jwt from 'jsonwebtoken';
import { Store, User, Organization, Membership, Subscription } from './models.js';
import { ROUTE_PERMISSION, isActive } from './plans.js';

const OPEN_SEGMENTS = new Set(['me', 'auth']); // mọi thành viên đều dùng được
const segmentOf = (url) => url.replace(/^\/api\//, '').split(/[/?]/)[0];

export const signToken = (secret, userId, storeId, v = 0) => jwt.sign({ userId: String(userId), storeId: String(storeId), v }, secret, { expiresIn: '7d' });

// Xác thực + phân quyền theo thành viên. Mỗi request đọc lại Membership nên thu hồi quyền có hiệu lực ngay.
export const makeAuth = (secret) => async (req, res, next) => {
  try {
    const t = jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), secret);
    const [store, user] = await Promise.all([Store.findById(t.storeId).select('orgId').lean(), User.findById(t.userId).select('tokenVersion totpEnabled').lean()]);
    if (!user || (user.tokenVersion || 0) !== (t.v || 0)) return res.status(401).json({ error: 'unauthorized' }); // đổi mật khẩu thì mọi phiên cũ hết hiệu lực
    if (!store) return res.status(401).json({ error: 'unauthorized' });
    // Ba truy vấn độc lập chạy song song, dùng lean (không dựng đối tượng Mongoose) để giảm độ trễ mỗi request.
    const [m, sub, org] = await Promise.all([Membership.findOne({ userId: t.userId, orgId: store.orgId }).lean(), Subscription.findOne({ orgId: store.orgId }).lean(), Organization.findById(store.orgId).select('suspendedAt require2fa').lean()]);
    if (!m || (m.storeIds.length && !m.storeIds.some((i) => String(i) === String(store._id)))) return res.status(401).json({ error: 'unauthorized' });
    const seg = segmentOf(req.originalUrl);
    if (m.role === 'staff' && !OPEN_SEGMENTS.has(seg) && !m.permissions.includes(ROUTE_PERMISSION[seg])) return res.status(403).json({ error: 'không đủ quyền' });
    if (org?.suspendedAt && seg !== 'me') return res.status(403).json({ error: 'tài khoản đang bị tạm khóa, vui lòng liên hệ hỗ trợ', suspended: true }); // nền tảng khóa tổ chức vi phạm
    // Hết dùng thử hoặc không thanh toán: chỉ xem được, không sửa (trừ trang thanh toán).
    if (req.method !== 'GET' && seg !== 'billing' && seg !== 'auth' && !isActive(sub)) return res.status(402).json({ error: 'gói đã hết hạn, hãy nâng cấp để tiếp tục' });
    if (org?.require2fa && !user.totpEnabled && !OPEN_SEGMENTS.has(seg)) return res.status(403).json({ error: 'tổ chức yêu cầu bật xác thực 2 lớp để tiếp tục', twoFactorSetupRequired: true });
    Object.assign(req, { storeId: String(store._id), userId: t.userId, member: m, orgId: store.orgId, sub });
    next();
  } catch { res.status(401).json({ error: 'unauthorized' }); }
};

export const requireAdmin = (req, res, next) => (['owner', 'admin'].includes(req.member.role) ? next() : res.status(403).json({ error: 'không đủ quyền' }));
export const requireOwner = (req, res, next) => (req.member.role === 'owner' ? next() : res.status(403).json({ error: 'chỉ chủ sở hữu' }));
