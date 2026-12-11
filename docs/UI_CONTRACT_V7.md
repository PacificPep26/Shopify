# API v7: trang quản trị nền tảng (đã có trong apps/api, 54 test xanh)

Chỉ dành cho **quản trị nền tảng** (chủ Shoptify), KHÁC chủ cửa hàng. `GET /me` có thêm `platformAdmin: boolean`. Chỉ khi `true` mới hiện mục "Nền tảng" ở Sidebar và cho vào các route `/platform/*` của admin (trang khác hiện "Bạn không có quyền"). API vẫn là chốt chặn thật (403). Quyền chỉ cấp bằng lệnh trên máy chủ, không có màn hình cấp quyền.

## Endpoint (Bearer như thường; 403 nếu không phải quản trị nền tảng)
- `GET /platform/stats` -> `{totals:{organizations,stores,users,orders,gmv}, last30d:{orders,gmv}, subscriptions:[{plan,status,count}], signupsByDay:[{date:'YYYY-MM-DD',organizations}], topStores:[{storeId,name,slug,revenue,orders}]}` (gmv = tổng tiền đơn không hủy, VND).
- `GET /platform/orgs?q=&page=&limit=&suspended=1` -> `{items:[{_id,name,createdAt,suspendedAt,suspendReason,owner:{email,name},memberCount,stores:[{_id,name,slug}],subscription:{planKey,status,trialEndsAt,currentPeriodEnd}}], total, page, limit}`. `q` tìm theo tên tổ chức hoặc email chủ. limit tối đa 100.
- `GET /platform/orgs/:id` -> như một item cộng `members:[{role,email}]`, `last30d:{revenue,orders}`.
- `POST /platform/orgs/:id/suspend {reason}` (bắt buộc lý do) -> `{suspendedAt}`; 409 nếu đã khóa. `POST /platform/orgs/:id/unsuspend` -> `{suspendedAt:null}`. Khi bị khóa, chủ shop và nhân viên của tổ chức đó nhận 403 `{error, suspended:true}` ở mọi trang (trừ `/me`), storefront của họ ngừng hoạt động.
- `PUT /platform/orgs/:id/subscription {planKey:'free'|'trial'|'basic'|'pro'|'business', status:'active'|'trialing'|'past_due'|'canceled', trialEndsAt?, currentPeriodEnd?}` (ngày dạng ISO).
- `GET /platform/audit?orgId=&limit=` -> `[{action:'suspend'|'unsuspend'|'set-subscription', adminEmail, orgId, detail, at}]` mới nhất trước.

## Giao diện cần làm (apps/admin, tiếng Việt, mobile-first, cấm màu gõ tay)
1. Sidebar nhóm "Nền tảng" (chỉ khi platformAdmin): Tổng quan, Tổ chức, Nhật ký.
2. `/platform`: thẻ số liệu (tổ chức, cửa hàng, người dùng, đơn, GMV tổng và 30 ngày), biểu đồ cột đăng ký mới theo ngày (tự vẽ như RevenueChart hiện có, có nút xem dạng bảng), bảng gói thuê bao theo trạng thái, bảng cửa hàng doanh thu cao nhất 30 ngày.
3. `/platform/orgs`: ô tìm (debounce), lọc "Chỉ tổ chức bị khóa", bảng (mobile thành thẻ) gồm tên, chủ shop, số cửa hàng, gói, trạng thái (nhãn "Đã khóa" đỏ), ngày tạo, phân trang. Bấm vào mở chi tiết.
4. `/platform/orgs/:id`: thông tin, danh sách cửa hàng kèm liên kết mở storefront `/<slug>` (mở tab mới), thành viên và vai trò, doanh thu 30 ngày, gói hiện tại. Nút "Khóa tổ chức" mở Modal bắt buộc nhập lý do và nêu rõ hậu quả ("chủ shop và nhân viên không đăng nhập được, cửa hàng ngừng hoạt động"); nút "Mở khóa"; khối "Cấp gói thủ công" (chọn gói, trạng thái, ngày hết hạn) có hộp xác nhận. Hiện lỗi từ server.
5. `/platform/audit`: bảng nhật ký, lọc theo tổ chức (nhận ?orgId= từ trang chi tiết), hiện giờ Việt Nam.
6. Trang bị khóa: nếu API trả 403 có `suspended:true` ở bất kỳ nơi nào, hiện trang toàn màn hình "Tài khoản đang bị tạm khóa" kèm lý do chung và liên hệ hỗ trợ, chỉ cho Đăng xuất.
