# UI Contract (Claude viết, Antigravity tuân theo)

## Quy tắc
- Chỉ dùng token trong `packages/ui/tokens.json` qua CSS variables `--color-*`, `--radius-*`, `--space-*`. Cấm màu/cỡ chữ gõ tay.
- Theme của store chỉ ghi đè token (JSON `store.theme`), không sửa component.
- Mẫu tham chiếu: sidebar tối, nền xám nhạt, card trắng bo góc, nút chính đen, trạng thái rỗng có nút hành động.
- Mỗi tính năng dùng `ResourceList` (tìm, lọc, phân trang, rỗng/lỗi/đang tải) và `ResourceForm` (lưu nháp).

## Component trong packages/ui
Button(variant: primary|secondary|danger), Input, Select, Card, Badge(tone), Table, Modal, Sidebar, TopBar, EmptyState(title, body, action), ResourceList, ResourceForm.

## API (tiền tố /api, JWT Bearer, tenant lấy từ token)
- POST /auth/register {email,password,storeName} -> {token,store}
- POST /auth/login {email,password} -> {token}
- GET/POST /products, GET/PUT/DELETE /products/:id  {title,description,price,images[],status,collectionIds[]}
- GET/POST /collections, GET/PUT/DELETE /collections/:id {title,imageUrl}
- GET /orders, GET /orders/:id {items[],total,status,customer}
- GET /customers
- GET/PUT /theme  {tokens:{...}, hero:{title,subtitle,image}}
- Storefront công khai: GET /shop/:slug, /shop/:slug/products, /shop/:slug/collections, POST /shop/:slug/orders

## Mobile-first (bắt buộc)
- Thiết kế từ 375px trước, rồi mở rộng bằng breakpoint `sm:640 md:768 lg:1024`. Không viết CSS desktop rồi thu nhỏ.
- Mục chạm (Button, Input, Select, dòng menu) cao tối thiểu 44px trên mobile. Cỡ chữ input tối thiểu 16px để iOS không tự zoom.
- Admin mobile: Sidebar thành ngăn kéo (drawer) mở bằng nút menu ở TopBar; Table thành danh sách thẻ dưới `md`.
- Storefront mobile: lưới sản phẩm 2 cột, nút "Thêm vào giỏ" cố định đáy màn hình ở trang sản phẩm, menu hamburger.
- Không cuộn ngang ở 375px. Hỗ trợ `prefers-reduced-motion`, focus nhìn thấy được.
- Kiểm bằng ảnh chụp ở 375, 768, 1280 trước khi báo xong.

## API v2 (kiểu Shopify, đã có trong apps/api)
- Product có `variants[{_id,title,sku,price,inventoryQty}]`; `inventoryQty=null` nghĩa là không theo dõi kho. `price` phẳng = giá thấp nhất biến thể. Đặt hàng phải gửi `variantId` nếu sản phẩm có biến thể.
- Order: `number` (hiển thị #1001), `subtotal`, `discountCode`, `discountTotal`, `total`, `financialStatus` (pending|paid|refunded), `fulfillmentStatus` (unfulfilled|fulfilled), `cancelledAt`. Admin: `PUT /orders/:id {financialStatus,fulfillmentStatus}`, `POST /orders/:id/cancel` (cộng lại kho).
- Discount (admin CRUD `/discounts`): `{code,type:'percentage'|'fixed',value,minSubtotal,usageLimit,usedCount,active}`.
- Storefront: `POST /shop/:slug/discounts/validate {code,subtotal}` -> `{amount}` hoặc 400 `{error}`; `POST /shop/:slug/orders {items:[{productId,variantId,qty}],customer,discountCode?}`; lỗi 409 = hết hàng, 400 = mã/giỏ không hợp lệ (hiển thị `error` cho khách).

## API v3 (đơn hàng đầy đủ, đã có trong apps/api, 12 test xanh)
Admin (Bearer):
- `POST /orders/:id/mark-paid` (409 nếu không ở trạng thái pending).
- `POST /orders/:id/fulfillments {items:[{itemId,qty}],trackingNumber?,trackingCompany?,trackingUrl?}` -> giao một phần; 409 nếu vượt số còn lại. Mỗi `order.items[]` có `_id`, `fulfilledQty`, `refundedQty`.
- `POST /orders/:id/refunds {items:[{itemId,qty}]?,amount?,restock:boolean,reason?}`; amount mặc định = tổng các dòng chọn; 400 nếu vượt `totalPaid - totalRefunded`; 409 nếu đơn vừa bị đổi (hiện "đơn vừa thay đổi, tải lại").
- `POST /orders/:id/cancel {restock?:boolean(mặc định true),reason?}`; 409 nếu đã giao (khi đó phải dùng hoàn tiền). Đơn đã trả thì tự hoàn toàn bộ.
- `POST /orders/:id/close|open`, `POST /orders/:id/comments {message}`, `PATCH /orders/:id {note,tags[],customer:{name,email,address}}`.
- Order có: `financialStatus` (pending|paid|partially_refunded|refunded), `fulfillmentStatus` (unfulfilled|partially_fulfilled|fulfilled), `totalPaid`, `totalRefunded`, `shippingTotal`, `taxTotal`, `closedAt`, `cancelledAt`, `cancelReason`, `note`, `tags`, `fulfillments[]`, `refunds[]`, `events[{type,message,at}]` (timeline: created, paid, fulfilled, refunded, cancelled, closed, opened, comment).
- `GET/PUT /settings {taxRate:0..1, taxesIncluded:boolean, shipping:{flatRate, freeOver|null}}`.
- `PUT /orders/:id` chỉ còn là đường tắt cũ, UI mới KHÔNG dùng nữa.
Storefront: đơn trả `shippingTotal`, `taxTotal`, `total`; hiển thị Tạm tính, Giảm giá, Phí vận chuyển, Thuế (ghi "đã gồm" nếu taxesIncluded), Tổng cộng. Giỏ ước tính ship/thuế lấy từ `GET /shop/:slug` -> `settings`? (Hiện CHƯA có; storefront chỉ hiển thị khi đơn đã tạo, ở trang cảm ơn.)

## API v4 (đã có, 18 test xanh)
- Đơn nháp (admin): `GET/POST /draft-orders`, `GET/PUT/DELETE /draft-orders/:id` (chỉ khi status=open), `POST /draft-orders/:id/complete {paid?:boolean}` -> trả Order mới (409 hết hàng giữ nguyên nháp). Draft: `{items:[{productId,variantId,qty,price?}],customer:{name,email,address},note,discountCode,status:open|completed,orderId}`. `price` là giá riêng cho dòng.
- Giỏ bỏ dở (admin): `GET /abandoned-checkouts` -> `[{email,items,customer,updatedAt}]` (đã đặt hàng thì biến mất).
- Sản phẩm thêm: `handle, vendor, productType, tags[], seo{title,description}`; biến thể thêm `barcode, weight, allowOversell`. Hàng tồn kho = chỉnh `variants[].inventoryQty` qua `PUT /products/:id` (gửi lại cả mảng variants; null = không theo dõi).
