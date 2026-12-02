import jwt from 'jsonwebtoken';
import { Store, User, Membership, Subscription } from './models.js';
import { ROUTE_PERMISSION, isActive } from './plans.js';

const OPEN_SEGMENTS = new Set(['me', 'auth']); // mọi thành viên đều dùng được
const segmentOf = (url) => url.replace(/^\/api\//, '').split(/[/?]/)[0];

export const signToken = (secret, userId, storeId, v = 0) => jwt.sign({ userId: String(userId), storeId: String(storeId), v }, secret, { expiresIn: '7d' });

// Xác thực + phân quyền theo thành viên. Mỗi request đọc lại Membership nên thu hồi quyền có hiệu lực ngay.
export const makeAuth = (secret) => async (req, res, next) => {
  try {
    const t = jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), secret);
    const [store, user] = await Promise.all([Store.findById(t.storeId), User.findById(t.userId).select('tokenVersion')]);
    if (!user || (user.tokenVersion || 0) !== (t.v || 0)) return res.status(401).json({ error: 'unauthorized' }); // đổi mật khẩu thì mọi phiên cũ hết hiệu lực
    const m = store && (await Membership.findOne({ userId: t.userId, orgId: store.orgId }));
    if (!m || (m.storeIds.length && !m.storeIds.some((i) => String(i) === String(store._id)))) return res.status(401).json({ error: 'unauthorized' });
    const seg = segmentOf(req.originalUrl);
    if (m.role === 'staff' && !OPEN_SEGMENTS.has(seg) && !m.permissions.includes(ROUTE_PERMISSION[seg])) return res.status(403).json({ error: 'không đủ quyền' });
    const sub = await Subscription.findOne({ orgId: store.orgId });
    // Hết dùng thử hoặc không thanh toán: chỉ xem được, không sửa (trừ trang thanh toán).
    if (req.method !== 'GET' && seg !== 'billing' && seg !== 'auth' && !isActive(sub)) return res.status(402).json({ error: 'gói đã hết hạn, hãy nâng cấp để tiếp tục' });
    Object.assign(req, { storeId: String(store._id), userId: t.userId, member: m, orgId: store.orgId, sub });
    next();
  } catch { res.status(401).json({ error: 'unauthorized' }); }
};

export const requireAdmin = (req, res, next) => (['owner', 'admin'].includes(req.member.role) ? next() : res.status(403).json({ error: 'không đủ quyền' }));
export const requireOwner = (req, res, next) => (req.member.role === 'owner' ? next() : res.status(403).json({ error: 'chỉ chủ sở hữu' }));
