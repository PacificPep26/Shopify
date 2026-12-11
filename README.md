# Shoptify

Nền tảng thương mại điện tử đa cửa hàng kiểu Shopify: admin cho chủ shop, storefront cho khách, API chung.

## Cấu trúc
- `apps/api`: Node + Express + Mongoose. Mọi dữ liệu có `storeId` lấy từ token, không bao giờ từ client.
- `apps/admin`: React + Vite, quản lý sản phẩm, đơn, giảm giá, cài đặt, giao diện.
- `apps/storefront`: React + Vite, cửa hàng cho khách theo `/<slug>`.
- `packages/ui`: design system dùng chung (token trong `tokens.json`, mobile-first).
- `docs/DESIGN.md`: bảng màu, độ tương phản, hình và nhận diện.
- `docs/`: hợp đồng UI (`UI_CONTRACT.md`), kế hoạch (`PLAN.md`), nghiên cứu Shopify (`research/`).

## Chạy khi phát triển
```
npm install
npm run dev:api                     # API :4000, tự dùng Mongo trong bộ nhớ + dữ liệu mẫu
npm -w apps/admin run dev           # :5173   (demo@shoptify.dev / demo1234)
npm -w apps/storefront run dev      # :5174   http://localhost:5174/kinh-demo
```
Dữ liệu mẫu (cửa hàng `kinh-demo`, mã `WELCOME10`) chỉ có khi `SEED` khác `0` và mất khi tắt API nếu không đặt `MONGO_URI`.

## Kiểm thử
```
npm test                            # API: cách ly cửa hàng, kho, đơn, hoàn tiền, đơn nháp...
npm -w packages/ui test             # token, mobile, không màu gõ tay
# Playwright (cần: node apps/api/scripts/e2e-server.mjs, admin :5173, storefront :5174)
node e2e/flow2.mjs   # biến thể, mã giảm giá, đặt hàng, hủy đơn
node e2e/flow3.mjs   # ship/thuế, giao một phần, hoàn tiền, timeline
node e2e/flow4.mjs   # duyệt mọi trang admin (1280 và 375), đơn nháp, tồn kho
node e2e/flow5.mjs   # gói, nhân viên, AI, tra cứu đơn
node e2e/flow6.mjs   # upload ảnh
node e2e/flow7.mjs   # quên/đặt lại/đổi mật khẩu
node e2e/flow9.mjs   # 2FA (bật, đăng nhập hai bước, mã khôi phục), quản trị nền tảng (khóa/mở khóa)
node e2e/design.mjs  # thẩm mỹ: logo, favicon, trang trống có hình, ảnh thay thế, viền ô nhập, tên dài không đè nút
node e2e/flow8.mjs   # giai đoạn 1: khu vực ship, chuyển khoản + QR, trang nội dung, menu, mật khẩu cửa hàng, giỏ bỏ dở, phân tích
```

## Triển khai (Docker)
```
cp .env.example .env                # sửa JWT_SECRET (bắt buộc), CORS_ORIGIN
docker compose up --build -d
```
Admin `:8081`, storefront `:8082/<slug>`. Mongo lưu ở volume `mongo-data`, hãy sao lưu định kỳ (`mongodump`).
Ở `NODE_ENV=production` API từ chối chạy nếu thiếu `JWT_SECRET`. Đặt `SEED=0`.

## Chế độ miễn phí (mặc định)
Chưa thu phí: mọi tổ chức dùng gói Miễn phí (3 cửa hàng, 5 nhân viên, 5000 sản phẩm/cửa hàng), không dùng thử, không khóa, ẩn trang thanh toán. Bật thu phí sau bằng `BILLING_ENABLED=1` (dùng thử 14 ngày + gói trả phí + Stripe).

## Cấu hình ngoài (cần khóa của bạn, chưa thử với khóa thật)
`ANTHROPIC_API_KEY` (AI tạo cửa hàng), `RESEND_API_KEY` + `MAIL_FROM` (email), `STRIPE_SECRET_KEY` + `STRIPE_WEBHOOK_SECRET` + `STRIPE_PRICE_BASIC|PRO|BUSINESS` (thuê bao). Thiếu khóa thì tính năng tương ứng báo 501 hoặc chỉ ghi log, không làm hỏng phần còn lại.
Sao lưu: `scripts/backup.sh`, khôi phục: `scripts/restore.sh <file>`.

## Đã có thêm (giai đoạn 1)
Thanh toán COD và chuyển khoản VietQR, phí ship theo khu vực/tỉnh và cân nặng (báo giá trước khi đặt), trang nội dung, menu, mật khẩu khóa cửa hàng, phân tích, email nhắc giỏ bỏ dở (`PUBLIC_STORE_URL` đặt địa chỉ storefront trong email). Danh sách 34 tỉnh/thành ở `packages/ui/src/provinces.ts` (từng tên chưa đối chiếu văn bản gốc). Subdomain/HTTPS: mẫu `deploy/Caddyfile.example` (chưa thử, cần tên miền).

## Chưa có
Thu phí giao dịch qua Stripe Connect (mới ghi `platformFee` trên đơn), thuế và vận chuyển theo vùng/tỉnh, trả hàng/đổi hàng, mật khẩu cửa hàng (khóa storefront), tài khoản khách hàng, giới hạn tần suất dùng Redis khi chạy nhiều bản, ảnh lưu S3 khi lưu lượng lớn.
