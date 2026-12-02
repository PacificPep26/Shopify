import express from 'express';
import { Upload } from './models.js';

// Chỉ nhận PNG/JPEG/WEBP (không SVG vì có thể chứa script). Kiểm chữ ký byte thật, không tin Content-Type.
const sniff = (b) => (b.length > 12 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ? 'image/png'
  : b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? 'image/jpeg'
  : b.length > 12 && b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP' ? 'image/webp' : null);
const MAX_PER_STORE = 500;

// shortcut: ảnh lưu trong MongoDB (tối đa 2MB mỗi ảnh); khi nhiều ảnh/lưu lượng lớn thì chuyển sang S3 hoặc R2 giữ nguyên URL /api/uploads/:id.
export function mountUploads(api, auth, wrap) {
  api.post('/uploads', auth, express.raw({ type: () => true, limit: '2mb' }), wrap(async (q, s) => {
    if (!Buffer.isBuffer(q.body) || !q.body.length) return s.status(400).json({ error: 'không có dữ liệu ảnh' });
    const type = sniff(q.body);
    if (!type) return s.status(415).json({ error: 'chỉ nhận ảnh PNG, JPEG hoặc WEBP' });
    if ((await Upload.countDocuments({ storeId: q.storeId })) >= MAX_PER_STORE) return s.status(402).json({ error: 'đã đạt số ảnh tối đa' });
    const u = await Upload.create({ storeId: q.storeId, contentType: type, data: q.body });
    s.status(201).json({ id: u._id, url: `/api/uploads/${u._id}`, contentType: type, size: q.body.length });
  }));
  // Công khai: ảnh sản phẩm hiển thị cho khách. Id ngẫu nhiên, trả đúng loại đã kiểm khi tải lên.
  api.get('/uploads/:id', wrap(async (q, s) => {
    const u = /^[0-9a-f]{24}$/.test(q.params.id) ? await Upload.findById(q.params.id) : null;
    if (!u) return s.sendStatus(404);
    s.set({ 'Content-Type': u.contentType, 'Cache-Control': 'public, max-age=31536000, immutable', 'Content-Security-Policy': "default-src 'none'", 'Cross-Origin-Resource-Policy': 'cross-origin' }).send(u.data);
  }));
}
