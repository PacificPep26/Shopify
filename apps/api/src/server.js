import mongoose from 'mongoose';
import { createApp } from './app.js';

let uri = process.env.MONGO_URI;
if (!uri) { // dev không có mongod: dùng bộ nhớ (mất dữ liệu khi tắt)
  const { MongoMemoryServer } = await import('mongodb-memory-server');
  uri = (await MongoMemoryServer.create()).getUri();
}
await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
await Promise.all(Object.values(mongoose.models).map((m) => m.createIndexes())); // bảo đảm chỉ mục có trước khi nhận request
if (process.env.SEED !== '0') (await import('./seed.js')).seed();
const { sendAbandonedReminders } = await import('./extras.js');
setInterval(() => sendAbandonedReminders().catch((e) => console.error(JSON.stringify({ reminders: String(e) }))), 10 * 60_000).unref(); // nhắc giỏ bỏ dở mỗi 10 phút
const port = process.env.PORT || 4000;
const server = createApp({ log: true }).listen(port, () => console.log(`api :${port}`));

// Tắt êm khi Docker/hệ điều hành gửi SIGTERM: ngừng nhận kết nối mới, chờ request đang chạy xong rồi đóng DB.
const stop = (sig) => { console.log(`${sig}: đang tắt`); server.close(async () => { await mongoose.disconnect(); process.exit(0); }); setTimeout(() => process.exit(1), 10_000).unref(); };
['SIGTERM', 'SIGINT'].forEach((s) => process.on(s, () => stop(s)));
process.on('unhandledRejection', (e) => console.error(JSON.stringify({ unhandledRejection: String(e) })));
