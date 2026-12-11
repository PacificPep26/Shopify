# Header bảo mật cho trang web (admin và storefront). add_header trong location sẽ ghi đè cấp server, nên include file này ở MỖI location.
# CSP: chỉ chạy mã từ chính trang (không script nội tuyến), ảnh từ chính trang hoặc https (ảnh sản phẩm, mã QR VietQR), gọi API cùng nguồn.
# style 'unsafe-inline' vì giao diện dùng thuộc tính style cho ô màu xem trước; script thì KHÔNG cho nội tuyến.
add_header X-Content-Type-Options "nosniff" always;
add_header X-Frame-Options "DENY" always;
add_header Referrer-Policy "no-referrer" always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=()" always;
add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'" always;
