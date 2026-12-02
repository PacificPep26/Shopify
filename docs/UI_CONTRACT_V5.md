# API v5 (đã có trong apps/api, 34 test xanh). Bổ sung cho UI_CONTRACT.md

## Đăng nhập và phiên
- `POST /auth/login {email,password}` -> `{token, stores:[{_id,name,slug}]}`. `POST /auth/register {email,password(>=6),storeName,name?}` -> `{token, store}`.
- `GET /me` (mọi thành viên) -> `{user:{email,name}, org, role:'owner'|'admin'|'staff', permissions:[...], storeId, stores:[{_id,name,slug}], subscription:{planKey,status,trialEndsAt,currentPeriodEnd}, plan:{name,priceMonthlyUsd,limits:{stores,staff,products},transactionFeePct}, active:boolean}`.
- `POST /auth/switch-store {storeId}` -> `{token}` (lưu token mới rồi tải lại). `POST /stores {name}` (admin/owner) -> `{store, token}`; 402 nếu vượt giới hạn gói.
- Mọi lỗi có dạng `{error:"thông báo tiếng Việt"}`; hiển thị thẳng cho người dùng. Mã đặc biệt: **401** hết phiên -> về /login; **402** gói hết hạn/vượt giới hạn -> hiện thông báo kèm nút "Nâng cấp" tới /billing; **403** không đủ quyền; **409** dữ liệu vừa đổi.

## Vai trò và quyền (ẩn mục không có quyền; API vẫn chặn thật)
- `owner`: mọi thứ, kể cả /billing. `admin`: mọi thứ trừ /billing và đổi chủ. `staff`: chỉ các quyền trong `permissions` (products, orders, customers, discounts, theme, settings). Mục menu: Sản phẩm/Hàng tồn kho/Bộ sưu tập/Upload = `products`; Đơn hàng/Bản nháp/Giỏ bỏ dở = `orders`; Khách hàng = `customers`; Giảm giá = `discounts`; Giao diện = `theme`; Cài đặt = `settings`; Nhân viên, AI = admin/owner; Thanh toán gói = owner.

## Gói và thanh toán (owner)
- `GET /billing` -> `{subscription, plan, plans:{trial,basic,pro,business}, active, usage:{stores,staff,products}}`. Gói có `name, priceMonthlyUsd, limits, transactionFeePct`. Giá là giá tạm.
- `POST /billing/subscribe {planKey:'basic'|'pro'|'business'}` -> `{url}` (chuyển hướng tới Stripe Checkout) hoặc `{activated:true}` (chế độ thử, tải lại trang) hoặc 501 `{error}` nếu chưa cấu hình thanh toán (hiện thông báo thân thiện, không phải lỗi hệ thống).
- Khi `active=false` (hết dùng thử/trả tiền lỗi): hiện banner đỏ cố định "Gói đã hết hạn, chỉ xem được" kèm nút Nâng cấp; mọi nút ghi có thể vẫn bấm được nhưng API trả 402, hãy hiển thị thông báo đó. Khi đang dùng thử (`subscription.status==='trialing'`): banner nhẹ "Còn N ngày dùng thử".

## Nhân viên (admin/owner)
- `GET /staff` -> `{members:[{_id,role,storeIds,permissions,email,name}], invites:[{_id,email,role,storeIds,permissions,expiresAt}]}`.
- `POST /staff/invite {email,role:'admin'|'staff',storeIds:[] (rỗng=mọi cửa hàng),permissions:[...]}` -> `{inviteToken,expiresInDays}`. Token chỉ trả MỘT lần: hiện liên kết `${location.origin}/accept-invite?token=...` kèm nút sao chép (email cũng được gửi). 402 nếu vượt số nhân viên của gói.
- `PUT /staff/:id {role,storeIds,permissions}`, `DELETE /staff/:id` (không thao tác được với owner).
- Trang công khai `/accept-invite?token=`: form tên + mật khẩu (>=6) -> `POST /auth/accept-invite {token,password,name}` -> `{token, stores}`; đăng nhập luôn. Nếu email đã có tài khoản thì mật khẩu để trống vẫn được.

## AI tạo cửa hàng (admin/owner)
- `POST /ai/generate-store {brief (5-500 ký tự)}` -> 201 bản nháp `{_id, brief, spec:{theme:{colors:{primary,accent,bg,surface,text},hero:{title,subtitle}}, collections:[{title}], products:[{title,description,collection,tags,variants:[{title,sku,price,inventoryQty}]}]}, status:'preview'}`. Có thể mất tới 60 giây (hiện đang tải). Lỗi: 501 (chưa cấu hình khóa AI, nói rõ là tính năng chưa bật), 429 (hết lượt hôm nay), 502 (AI lỗi, cho thử lại).
- `GET /ai/drafts/:id`. `POST /ai/drafts/:id/apply {publish?:boolean}` -> `{applied,collections,products,published}`; chỉ ghi vào cửa hàng sau lệnh này. Mặc định sản phẩm ở trạng thái nháp; `publish:true` thì xuất bản. 402 nếu vượt giới hạn sản phẩm của gói.
- UI: trang /ai có ô mô tả (gợi ý "tạo cho tôi 1 store bán mắt kính"), nút "Tạo bản xem trước", rồi khung xem trước (màu là ô vuông, tiêu đề hero, bộ sưu tập, danh sách sản phẩm kèm biến thể và giá VND), nút "Áp dụng (để nháp)" và "Áp dụng và xuất bản" có hộp xác nhận nêu rõ sẽ tạo bao nhiêu sản phẩm. Ghi rõ "AI chỉ đề xuất, bạn duyệt mới lưu; ảnh bạn tải lên sau".

## Upload ảnh (cần quyền products)
- `POST /uploads` thân là NHỊ PHÂN của file, header `Content-Type` = `file.type` (image/png|jpeg|webp), `Authorization: Bearer`. Không dùng JSON hay multipart. -> `{id,url:'/api/uploads/<id>',contentType,size}`. Lỗi: 415 sai định dạng (không nhận SVG), 413 quá 2MB, 402 hết hạn mức.
- Dùng url trả về (đường dẫn tương đối `/api/uploads/...`) làm giá trị ảnh. Chèn điều khiển tải ảnh (chọn file, xem trước, xóa) vào: ảnh sản phẩm (`images[]`), ảnh bộ sưu tập (`imageUrl`), ảnh hero ở trang Giao diện (`hero.image`). Kiểm kích thước và loại ở phía client trước khi gửi, nhưng vẫn hiện lỗi từ server.
