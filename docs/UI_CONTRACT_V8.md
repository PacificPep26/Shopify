# API v8: bảo mật tài khoản (đã có trong apps/api, 68 test xanh). Bổ sung cho V5/V6/V7

## Chính sách mật khẩu (thay đổi so với trước)
Mật khẩu **8 đến 200 ký tự** (trước là 6). Cập nhật MỌI nơi trong apps/admin: gợi ý ("Tối thiểu 8 ký tự"), kiểm tra phía client, và thông báo ở Đăng ký, Chấp nhận lời mời, Đặt lại mật khẩu, Đổi mật khẩu (Tài khoản). Lỗi từ server luôn có `{error}` tiếng Việt, hiển thị thẳng.

## Đăng nhập hai bước
`POST /auth/login {email,password}` có thể trả:
- `{token, stores}` (không bật 2FA): đăng nhập như cũ.
- `{twoFactorRequired:true, challenge}`: CHƯA có phiên. Hiện bước 2 trên trang đăng nhập: ô "Mã 6 số từ ứng dụng xác thực" (inputMode numeric, autoComplete one-time-code, 6 ô hoặc một ô) và liên kết "Dùng mã khôi phục" (đổi sang ô nhập mã khôi phục dạng `xxxxx-xxxxx`). Gửi `POST /auth/2fa/verify {challenge, code}` hoặc `{challenge, recoveryCode}` -> `{token, stores}` như đăng nhập thường. Giữ `challenge` trong bộ nhớ trang (KHÔNG lưu localStorage), có nút "Quay lại". Lỗi: 401 mã sai hoặc thử thách hết hạn (5 phút, bảo đăng nhập lại), 429 khóa tạm 15 phút sau 5 lần sai.
- 429 ở bước 1: tài khoản khóa tạm vì nhập sai mật khẩu nhiều lần (hiện thông báo của server).

## Quản lý 2FA ở trang Tài khoản (/account, mọi vai trò)
Thêm khối "Xác thực 2 lớp" (trạng thái từ `GET /me`: `twoFactorEnabled`, `require2fa`):
- Chưa bật: nút "Bật xác thực 2 lớp" -> `POST /auth/2fa/setup` -> `{secret, otpauthUrl}`. Hiện mã QR vẽ từ `otpauthUrl` bằng thư viện `qrcode` (đã cài trong apps/admin: `import QRCode from "qrcode"`, `QRCode.toDataURL(url)` hoặc `toCanvas`, vẽ ở trình duyệt, TUYỆT ĐỐI không gửi secret/URL tới dịch vụ ngoài) kèm khóa bí mật dạng chữ có nút Sao chép (cho ai không quét được), hướng dẫn 3 bước (cài ứng dụng như Google Authenticator hoặc Authy, quét mã, nhập mã 6 số). Ô nhập mã -> `POST /auth/2fa/enable {code}` -> `{enabled, recoveryCodes:[8 mã]}`.
- Sau khi bật: hiện 8 mã khôi phục MỘT LẦN trong Modal bắt buộc xác nhận "Tôi đã lưu các mã này" mới đóng được, có nút Sao chép tất cả và Tải về .txt. Nhấn mạnh: mỗi mã dùng một lần, mất cả điện thoại và mã thì không vào được.
- Đã bật: hiện "Đã bật"; nút "Tạo lại mã khôi phục" (`POST /auth/2fa/recovery-codes {password, code}`), nút "Tắt xác thực 2 lớp" (`POST /auth/2fa/disable {password, code|recoveryCode}`; tắt xong server đăng xuất mọi thiết bị nên chuyển về /login). Cả hai mở Modal xin mật khẩu + mã. 409 `tổ chức đang bắt buộc` thì giải thích.
- Nút "Đăng xuất mọi thiết bị" (`POST /auth/logout-all` -> 204, rồi về /login).

## Bắt buộc 2FA theo tổ chức (chủ sở hữu)
`PUT /org/2fa-policy {required:boolean}` (owner; 409 nếu chủ chưa bật 2FA cho chính mình). Công tắc "Bắt buộc mọi thành viên dùng xác thực 2 lớp" ở trang Nhân viên (chỉ hiện cho owner), có giải thích hậu quả. Khi một thành viên chưa bật 2FA mà tổ chức bắt buộc, mọi API (trừ /me và /auth/*) trả **403 `{twoFactorSetupRequired:true}`**: khi nhận lỗi này ở bất kỳ đâu, chuyển tới /account và hiện banner "Tổ chức yêu cầu bật xác thực 2 lớp để tiếp tục" cùng khối cài đặt 2FA.
Quản trị nền tảng (V7) cũng nhận 403 `twoFactorSetupRequired:true` ở production nếu chưa bật 2FA: hiện cùng hướng dẫn.

## Khóa/bị tạm khóa (V7) và tài khoản
403 `{suspended:true}`: trang toàn màn hình "Tài khoản đang bị tạm khóa" như V7.

## Phân trang danh sách (hiệu năng)
Mọi danh sách admin (`/products`, `/collections`, `/orders`, `/draft-orders`, `/abandoned-checkouts`, `/customers`, `/discounts`, `/pages`) và `GET /shop/:slug/products` nhận `?page=1&limit=N` (mặc định limit 200, storefront 500, tối đa 500), vẫn trả MẢNG, kèm header `X-Total-Count`, `X-Page`, `X-Limit` (đã bật CORS expose). Danh sách đơn KHÔNG còn kèm `events`, `fulfillments`, `refunds` (nặng): trang danh sách chỉ dùng các trường tóm tắt; chi tiết đơn (`GET /orders/:id`) vẫn đủ.
- apps/admin: hàm gọi API cần trả được cả mảng và `total` (đọc header `X-Total-Count`). Các trang danh sách (Đơn hàng, Sản phẩm, Khách hàng, Bản nháp, Giỏ bỏ dở, Bộ sưu tập, Giảm giá, Trang) chuyển sang phân trang phía server: 25 dòng mỗi trang, nút Trước/Sau và "Trang X/Y", hiện tổng số. Ô tìm kiếm và bộ lọc hiện đang lọc phía client trên toàn bộ danh sách: nếu `total` lớn hơn số đã tải thì ghi rõ "Đang lọc trong N dòng đã tải" (chưa có tìm kiếm phía server), không được giả vờ đã lọc toàn bộ.
- Trang Hàng tồn kho dùng danh sách sản phẩm: tải theo trang như trên (50 sản phẩm mỗi trang).
- apps/storefront: danh sách sản phẩm đọc `X-Total-Count`; nếu tổng lớn hơn số đã tải, hiện nút "Xem thêm" tải trang kế tiếp (limit 48). Trang tìm kiếm ghi rõ khi chỉ tìm trong phần đã tải.
