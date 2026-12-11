// Phân trang cho danh sách: ?page=1&limit=200 (mặc định 200, tối đa 500). Tổng số nằm ở header X-Total-Count.
// Giữ nguyên kiểu trả về là mảng để giao diện cũ vẫn chạy; giao diện mới đọc X-Total-Count để phân trang.
export async function sendPage(q, s, Model, filter, { sort = { _id: 1 }, select, defaultLimit = 200 } = {}) {
  const limit = Math.min(500, Math.max(1, parseInt(q.query.limit, 10) || defaultLimit));
  const page = Math.max(1, parseInt(q.query.page, 10) || 1);
  const [total, items] = await Promise.all([Model.countDocuments(filter), Model.find(filter).select(select).sort(sort).skip((page - 1) * limit).limit(limit).lean()]);
  s.set({ 'X-Total-Count': String(total), 'X-Page': String(page), 'X-Limit': String(limit) });
  s.json(items);
}
