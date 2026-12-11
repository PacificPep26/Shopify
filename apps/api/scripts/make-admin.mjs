// Cấp hoặc thu hồi quyền quản trị nền tảng cho một tài khoản ĐÃ có. Chỉ chạy được trên máy chủ (cần MONGO_URI).
//   Cấp:      node scripts/make-admin.mjs email@congty.vn
//   Thu hồi:  node scripts/make-admin.mjs email@congty.vn --revoke
//   Docker:   docker compose exec api node scripts/make-admin.mjs email@congty.vn
import mongoose from 'mongoose';
const [email, flag] = process.argv.slice(2);
if (!email || !process.env.MONGO_URI) { console.error('Dùng: MONGO_URI=... node scripts/make-admin.mjs <email> [--revoke]'); process.exit(1); }
await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10_000 });
const r = await mongoose.connection.collection('users').updateOne({ email: email.toLowerCase() }, { $set: { isPlatformAdmin: flag !== '--revoke' }, $inc: { tokenVersion: 0 } });
console.log(r.matchedCount ? `${email}: ${flag === '--revoke' ? 'đã thu hồi' : 'đã cấp'} quyền quản trị nền tảng` : `Không tìm thấy tài khoản ${email} (hãy đăng ký trước)`);
await mongoose.disconnect(); process.exit(r.matchedCount ? 0 : 2);
