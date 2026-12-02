# API v6 (giai đoạn 1, đã có trong apps/api, 49 test xanh). Bổ sung cho UI_CONTRACT.md và V5

Quy tắc chung không đổi: lỗi `{error}` tiếng Việt hiển thị thẳng; 401/402/403/409 xử lý như V5.

## Cài đặt cửa hàng (admin, quyền settings): `GET/PUT /settings`
Thân PUT (gửi đủ):
```
{ taxRate: 0..1, taxesIncluded: boolean,
  shipping: { flatRate, perKg, includedKg, freeOver|null,          // mặc định khi không khai báo khu vực
    zones: [{ name, provinces: ["Hà Nội", ...] (rỗng = khu vực mặc định cho mọi nơi còn lại), flatRate, perKg, includedKg, freeOver|null }] },
  payments: { cod: { enabled }, bankTransfer: { enabled, bankCode, accountNumber, accountName, note } } }
```
- Phí ship = `flatRate + perKg * ceil(max(0, cânNặngKg - includedKg))`, miễn phí nếu tạm tính sau giảm giá >= `freeOver`. Tối đa 20 khu vực. Nếu có khu vực mà không khu vực nào khớp tỉnh và không có khu vực mặc định thì KHÔNG giao được tới tỉnh đó. Tỉnh so khớp không phân biệt dấu và hoa thường.
- Chuyển khoản: `bankCode` 2-12 chữ/số (mã/tên ngân hàng theo VietQR, ví dụ VCB, TCB, MB), `accountNumber` 6-20 số, `accountName` bắt buộc. Phải bật ít nhất một phương thức. 400 kèm `{error}`.
- Cân nặng nằm ở biến thể (`variants[].weight`, đơn vị kg).

## Trang nội dung (admin, quyền theme)
- `GET/POST /pages`, `GET/PUT/DELETE /pages/:id`. Trang: `{_id,title,handle,body,published}`. `handle` tự sinh từ tiêu đề (không dấu, gạch nối), 409 nếu trùng. `body` là VĂN BẢN THUẦN (xuống dòng giữ nguyên), KHÔNG HTML: ở storefront hiển thị bằng React như chữ, tuyệt đối không dùng `dangerouslySetInnerHTML`.
## Menu (admin, quyền theme)
- `GET/PUT /menus` -> `{header:[{label,url}], footer:[...]}`; tối đa 12 mục mỗi menu; `url` là đường dẫn nội bộ bắt đầu bằng `/` (ví dụ `/collections`, `/pages/chinh-sach-doi-tra`, `/track`, `/cart`) hoặc `https://...`. Trang quản lý cho thêm/sửa/xóa/sắp xếp mục, gợi ý liên kết có sẵn (bộ sưu tập, trang nội dung).
## Mật khẩu cửa hàng (admin, quyền settings)
- `GET /store-password` -> `{enabled}`; `PUT /store-password {enabled, password?}` (mật khẩu >= 4 ký tự; bật lần đầu bắt buộc có). Đặt chung trang "Cài đặt" hoặc "Giao diện" kèm giải thích "Khách phải nhập mật khẩu mới xem được cửa hàng, dùng khi chưa ra mắt".
## Phân tích (admin, quyền orders)
- `GET /analytics?days=30` (1-365) -> `{days, totals:{orders,cancelled,revenue,collected,refunded,averageOrder}, byDay:[{date:'YYYY-MM-DD',orders,revenue}], topProducts:[{productId,title,qty,revenue}], abandonedCheckouts:{total,recovered,open,recoveryRate}}`. Doanh thu không gồm đơn hủy. Trang Phân tích (mục menu mới) và khối tóm tắt ở Trang chủ: thẻ số liệu, biểu đồ cột doanh thu theo ngày (tự vẽ bằng div/SVG, không thêm thư viện, mobile 375px không cuộn ngang, có bảng thay thế cho người dùng trình đọc màn hình), bảng sản phẩm bán chạy, chọn 7/30/90 ngày.
## Đơn
- `order.customer` có thêm `phone`, `province`; `order.payment: {method:'cod'|'bank_transfer', reference}`. Hiển thị trong chi tiết đơn ở admin (điện thoại, tỉnh, cách thanh toán, mã chuyển khoản). Đơn chuyển khoản chưa thanh toán nổi bật "Chờ nhận tiền" để chủ shop bấm "Đánh dấu đã thanh toán" khi thấy tiền về.

## Storefront công khai (`/api/shop/:slug/...`)
- `GET /` -> `{name,slug,theme,passwordProtected, menus?, settings?}`. Nếu `passwordProtected:true` thì CHỈ có `name,slug,theme`: hiện trang Mật khẩu (giữ phong cách thương hiệu), `POST /unlock {password}` -> `{token}` (401 `sai mật khẩu`); lưu token trong `sessionStorage` và gửi header `x-store-token` ở MỌI request sau; nhận 401 `passwordProtected:true` ở bất kỳ request nào thì quay lại trang Mật khẩu.
- `settings` công khai: `{taxRate,taxesIncluded,payments:{cod,bankTransfer},shipping:{freeOver,zones:[{name,provinces,freeOver}]}}`.
- `menus` -> header và footer của storefront lấy từ đây (mặc định nếu rỗng: Trang chủ, Bộ sưu tập, Tra cứu đơn hàng).
- `GET /pages` -> `[{title,handle}]`, `GET /pages/:handle` -> `{title,handle,body,updatedAt}` (404 nếu không có). Route `/:slug/pages/:handle` hiển thị tiêu đề và nội dung (văn bản, giữ xuống dòng).
- `POST /quote {items:[{productId,variantId,qty}], province, discountCode?}` -> `{subtotal,discountTotal,shippingTotal,taxTotal,total,zone}` hoặc 400 `{error}` (ví dụ "Chưa hỗ trợ giao hàng tới Huế", "Hãy chọn tỉnh/thành để tính phí giao hàng"). Giỏ và thanh toán dùng để hiện phí ship ngay khi khách chọn tỉnh; số cuối cùng do server tính khi đặt hàng và trùng với báo giá.
- `POST /orders {items, customer:{name,email,phone,address,province}, discountCode?, paymentMethod:'cod'|'bank_transfer', checkoutToken?}`. Trả đơn; nếu chuyển khoản có thêm `paymentInstructions:{bankCode,accountNumber,accountName,amount,reference,note,qrUrl}`. Lỗi 400 `{error}` hiển thị cho khách (hết hàng 409).
- `POST /checkouts {token?,email,items,customer}` -> `{token}`: gọi khi khách đã nhập email hợp lệ ở trang thanh toán (debounce 1.5 giây, im lặng nếu lỗi), lưu `token` trong localStorage và gửi lại `checkoutToken` khi đặt hàng. `GET /checkouts/:token` -> `{items,customer}`: trang giỏ đọc `?checkout=<token>` để dựng lại giỏ từ email nhắc.
- `POST /order-lookup` trả thêm `payment` và `paymentInstructions` (hiện lại mã QR và hướng dẫn chuyển khoản cho đơn chưa thanh toán).

## Danh sách tỉnh/thành dùng chung
`import { VN_PROVINCES } from "@shoptify/ui"` (34 tỉnh/thành). Storefront: ô chọn "Tỉnh/Thành phố" ở thanh toán dùng đúng danh sách này (bắt buộc chọn, không cho gõ tự do). Admin: trình sửa khu vực giao hàng cho chọn nhiều tỉnh từ danh sách, có nút "Chọn tất cả", và cho thêm tên tùy ý (chủ shop có thể muốn tên cũ); hiện cảnh báo nhỏ nếu một tỉnh nằm ở nhiều khu vực (khu vực đầu tiên khớp sẽ thắng).
