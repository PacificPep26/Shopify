# Kế hoạch Shoptify (cập nhật 2026-12-01)

## Đã xong (đã kiểm)
- Backend đa cửa hàng: auth, sản phẩm + biến thể + tồn kho, bộ sưu tập, khách, đơn (2 trạng thái, số đơn, hủy + hoàn kho), giảm giá, theme, storefront theo slug. 6/6 test, gồm cách ly store và đặt song song.
- UI kit mobile-first, admin, storefront; luồng đặt hàng chạy bằng Playwright ở 375px.

## Đã xong thêm (2026-12-01, đã kiểm)
- Đơn hàng đầy đủ: trạng thái thanh toán/giao hàng chuẩn, giao một phần + mã vận đơn, hoàn tiền (kho chọn lọc), hủy đơn chặt, đóng/mở, timeline + bình luận, ghi chú/thẻ, phí ship, thuế (giá đã gồm hoặc chưa), đơn nháp, giỏ bỏ dở, bán vượt kho, trường sản phẩm kiểu Shopify.
- Cứng hóa: giới hạn tần suất, giới hạn kích thước dữ liệu, header bảo mật, CORS theo cấu hình, health check.
- Vận hành: Docker (API + Mongo thật đã chạy thử), docker-compose, CI, README, `.env.example`.
- 18 test API + 7 test UI xanh; Playwright `e2e/flow.mjs`, `flow2.mjs`, `flow3.mjs` xanh với API thật.

## Đã xong thêm (đợt 2, đã kiểm)
- Tổ chức, nhiều cửa hàng, nhân viên theo vai trò/quyền, gói thuê bao (dùng thử 14 ngày, khóa ghi khi hết hạn), webhook Stripe có kiểm chữ ký, giới hạn theo gói, phí nền tảng ghi trên đơn.
- AI tạo cửa hàng từ một câu (xem trước rồi duyệt mới ghi, đầu ra AI bị kiểm nghiêm ngặt), upload ảnh, email thông báo, quên/đặt lại/đổi mật khẩu (đăng xuất mọi phiên), tra cứu đơn của khách, tìm kiếm, SEO.
- Chỉ mục DB, log có mã yêu cầu, tắt êm, sao lưu và khôi phục đã thử thật trên Mongo trong Docker.
- 39 test API, 7 test UI, 6 kịch bản Playwright (flow2..flow7).

## Lộ trình tới hệ thống hoàn chỉnh (2026-12-02)

### Giai đoạn 0: Rủi ro cần xử lý ngay (vài giờ)
- Dự án CHƯA có git: mất máy là mất hết. `git init`, đẩy lên repo GitHub riêng tư, không đưa `.env`.
- Chạy với khóa thật ở chế độ test: `ANTHROPIC_API_KEY` (chấm chất lượng AI), Resend (email tới hộp thư thật), Stripe test mode (thuê bao + webhook qua `stripe listen`).

### Giai đoạn 1: Đủ để một shop Việt Nam bán thật (MVP ra mắt)
**Trạng thái (2026-12-02): mục 1, 2, 3, 5, 6, 7 ĐÃ XONG và đã kiểm (49 test API, 7 kịch bản Playwright). Mục 4 (subdomain/HTTPS) mới có cấu hình mẫu, chưa thử vì cần tên miền. Còn: cổng thanh toán nội địa (VNPay/MoMo), nối API vận chuyển GHN/GHTK.**
1. Thanh toán của khách mua hàng: hiện đơn chỉ ghi nhận, chưa thu tiền. Tối thiểu COD + chuyển khoản (QR VietQR, chủ shop bấm "đã nhận tiền"); sau đó cổng VNPay/MoMo. Cần bạn chọn cổng.
2. Vận chuyển theo tỉnh/thành và phí theo cân nặng; sau đó nối API GHN/GHTK để tạo vận đơn tự động.
3. Trang nội dung và menu: Giới thiệu, Chính sách đổi trả, Bảo mật, Liên hệ; menu header/footer chỉnh được (Shopify có mục "Nội dung").
4. Tên miền: mỗi cửa hàng một subdomain `<slug>.shoptify.vn` + HTTPS tự động (Caddy); tên miền riêng để sau.
5. Khóa cửa hàng bằng mật khẩu (trang "Mật khẩu" như canvas Shopify) khi chưa ra mắt hoặc hết gói.
6. Phân tích: doanh thu theo ngày, đơn, sản phẩm bán chạy, tỷ lệ giỏ bỏ dở.
7. Email nhắc giỏ bỏ dở tự động (tác vụ định kỳ).

### Giai đoạn 2: Vận hành như doanh nghiệp (Shoptify là công ty)
8. Trang quản trị nền tảng (super admin): danh sách tổ chức, gói, doanh thu, khóa tài khoản vi phạm, hỗ trợ khách.
9. Triển khai thật: VPS, Docker, HTTPS, sao lưu định kỳ ra nơi khác (không cùng máy), giám sát uptime, theo dõi lỗi (Sentry), Redis cho giới hạn tần suất, ảnh lên S3/R2 + CDN.
10. Kiểm tải (k6) và rà bảo mật (`/security-review`), chính sách mật khẩu, 2FA cho chủ shop.
11. Pháp lý: điều khoản, chính sách bảo mật, thủ tục website thương mại điện tử với Bộ Công Thương, hóa đơn điện tử. Chưa kiểm nghĩa vụ cụ thể, cần người am hiểu luật xác nhận.

### Giai đoạn 3: Mở rộng
12. Tài khoản khách hàng (lịch sử đơn), đánh giá sản phẩm, trả hàng/đổi hàng, đa kho.
13. Trình sửa giao diện kéo thả theo section (như Shopify Canvas), nhiều theme.
14. Thu phí giao dịch qua Stripe Connect hoặc cổng nội địa (hiện mới ghi `platformFee`).
15. Ứng dụng mở rộng/API công khai cho bên thứ ba.

### Cần bạn quyết
- Cổng thanh toán cho khách mua: COD + VietQR trước, hay VNPay/MoMo ngay?
- Thu tiền thuê bao của chủ shop: Stripe (thẻ quốc tế) hay cổng nội địa? Giá gói thật?
- Nơi chạy: VPS nào, tên miền gì?

## (Cũ) Còn làm (theo thứ tự)
1. UI admin cho đơn nháp, giỏ bỏ dở, trường sản phẩm mới (barcode, vendor, tags, SEO, bán khi hết hàng), màn Hàng tồn kho (giao Antigravity).
2. Lớp tổ chức/nhân viên/gói thuê bao (mục 3b), AI tạo cửa hàng (mục 4), email thông báo, upload ảnh, Stripe.
3. Chưa chạy `docker compose` đủ 4 dịch vụ (mới thử mongo + api).

## (Lịch sử) Đang chạy
- Antigravity: UI v2 (biến thể, giảm giá, trạng thái đơn) cho admin và storefront.
- Antigravity: tra cứu vòng đời đơn Shopify, kết quả ở `docs/research/ORDERS.md`. Claude đối chiếu nguồn trước khi dùng.

## Thứ tự làm tiếp
1. **Kiểm UI v2**: build, mở rộng `e2e/flow.mjs` (biến thể, mã WELCOME10, hết hàng), xem ảnh admin mobile.
2. **Đơn hàng đầy đủ** theo báo cáo nghiên cứu: giao một phần, hoàn tiền, ghi chú/tag/timeline sự kiện, sửa đơn, đơn nháp, giỏ bỏ dở, phí vận chuyển theo vùng, thuế. Làm từng mục bằng test trước (TDD), mục nào MVP mới làm.
3. **Cứng hóa**: Mongo thật qua `MONGO_URI`, giới hạn tần suất, kiểm đầu vào bằng schema, upload ảnh, log có cấu trúc.
3b. **Lớp quản lý doanh nghiệp (SaaS, nguồn thu của Shoptify)**: mô hình tổ chức -> nhiều cửa hàng -> thành viên có vai trò.
   - Dữ liệu: `Organization`, `Membership {userId, orgId, storeIds|all, role}`, `Plan {key, price, limits}`, `Subscription {orgId, planKey, status: trialing|active|past_due|canceled, trialEndsAt}`. Hiện 1 User gắn cứng 1 Store; cần tách để 1 người sở hữu nhiều cửa hàng và mời nhân viên.
   - Vai trò: Owner (có quyền thanh toán), Admin, Staff (theo quyền: sản phẩm, đơn, khách, giảm giá, theme). Quyền tổ chức tách khỏi quyền từng cửa hàng.
   - Gói: Dùng thử (đếm ngược ngày) -> Basic -> Pro -> Business. Giới hạn theo gói (số cửa hàng, số nhân viên, số sản phẩm), kiểm ở middleware tenant. Hết hạn thì cửa hàng chuyển chế độ khóa mật khẩu, không xóa dữ liệu.
   - Đa tiền tệ: mọi cửa hàng trong một tổ chức dùng chung tiền tệ thanh toán.
   - Thu tiền: (a) phí thuê bao theo tháng/năm qua Stripe Billing, (b) phí giao dịch trên mỗi đơn qua Stripe Connect (application fee), (c) về sau: chợ theme/app chia sẻ doanh thu. Chưa làm (b), (c) trước khi (a) chạy ổn.
   - Màn hình: trang Tổ chức (danh sách cửa hàng, nút Tạo cửa hàng, chuyển cửa hàng), Nhân viên và quyền, Gói và thanh toán, Hóa đơn.
4. **AI tạo cửa hàng từ một câu**: `POST /ai/generate-store` (Claude API, key chỉ ở `.env` server), JSON qua schema nghiêm ngặt, màn hình xem trước, chủ shop duyệt mới ghi DB. Viết bộ SKILL.md riêng (brief, copy, token theme, SEO).
5. **Vận hành**: Docker, CI chạy test + build + e2e, README triển khai, sao lưu DB.
6. **Thanh toán thật** (Stripe) sau cùng, vì cần tài khoản và khóa của bạn.

## Quy tắc làm việc
- Antigravity chỉ làm UI và nghiên cứu, có `timeout` 20 phút. Mọi kết quả của nó, Claude chạy lại typecheck, build, test trước khi nhận.
- Không đưa `.env`, khóa, mật khẩu lên git.
- Mỗi mục xong phải có test chạy xanh hoặc ảnh chụp, không báo "xong" khi chưa kiểm.
