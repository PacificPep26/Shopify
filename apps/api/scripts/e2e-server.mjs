// Máy chủ API dành riêng cho e2e: Mongo trong bộ nhớ, dữ liệu mẫu, AI giả, email giả (ghi vào e2e/mails.json), thanh toán chế độ thử.
// Chạy: node apps/api/scripts/e2e-server.mjs   (cổng 4000, thay cho API thường). KHÔNG dùng ngoài kiểm thử.
import fs from 'node:fs';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
process.env.BILLING_MODE = 'dev';
process.env.AI_DAILY = '1000'; process.env.AI_RATE = '1000'; process.env.AUTH_RATE = '1000';
const { createApp } = await import('../src/app.js');
const { seed } = await import('../src/seed.js');

await mongoose.connect((await MongoMemoryServer.create()).getUri());
await seed();
const mails = [];
const ai = async (brief) => ({
  theme: { colors: { primary: '#1d3557', accent: '#e63946', bg: '#f1faee', surface: '#ffffff', text: '#1d3557' }, hero: { title: `Cửa hàng: ${brief.slice(0, 30)}`, subtitle: 'Do AI đề xuất' } },
  collections: [{ title: 'Bộ sưu tập A' }, { title: 'Bộ sưu tập B' }],
  products: [
    { title: 'Sản phẩm AI 1', description: 'Mô tả ngắn.', collection: 'Bộ sưu tập A', variants: [{ title: 'Đen', price: 450000 }, { title: 'Nâu', price: 470000 }] },
    { title: 'Sản phẩm AI 2', description: 'Mô tả ngắn.', collection: 'Bộ sưu tập B', variants: [{ title: 'Mặc định', price: 890000 }] },
  ],
});
createApp({ ai, mailer: async (m) => { mails.push(m); fs.writeFileSync(new URL('../../../e2e/mails.json', import.meta.url), JSON.stringify(mails)); } }).listen(4000, () => console.log('e2e api :4000'));
