# Quan sát trực tiếp admin Shopify (cửa hàng dùng thử, chỉ xem, 2026-12-01)

Cửa hàng mới, chưa có dữ liệu và chưa đăng ký gói, nên chưa xem được màn hình đơn có dữ liệu, chi tiết đơn, hoàn tiền, timeline. Những phần đó vẫn phải dựa vào tài liệu (docs/research/ORDERS.md) hoặc ảnh người dùng gửi.

## Cấu trúc điều hướng (sidebar)
- Trang chủ
- Đơn hàng -> Bản nháp (đơn nháp). Chưa thấy mục Giỏ bỏ dở trong menu con ở cửa hàng mới (chưa kiểm).
- Sản phẩm -> Bộ sưu tập, Hàng tồn kho, Đơn đặt hàng (nhập hàng từ nhà cung cấp), Chuyển hàng (giữa các kho), Thẻ quà tặng
- Khách hàng, Tăng trưởng, Giảm giá, Nội dung, Thị trường, Phân tích
- Kênh bán hàng: Cửa hàng trực tuyến, Agentic. Ứng dụng. Cài đặt.
- Thanh tìm kiếm Ctrl K, ô Sidekick (AI) cố định đáy màn hình.
- Chưa đăng ký gói: đơn hàng và thanh toán bị khóa, có nút "Đăng ký với giá 1 $" và đếm ngược dùng thử ở chân sidebar.

## Trạng thái rỗng
Mỗi mục (Đơn hàng, Bản nháp, Giảm giá) có hình minh họa, một câu giải thích và một nút hành động chính. Giảm giá có nút "Xuất" và "Tạo giảm giá" ở thanh trên.

## Form thêm sản phẩm
Cột chính: Tiêu đề, Mô tả (trình soạn thảo rich text), Phương tiện (tải ảnh/video/3D), Danh mục (để tính thuế), Giá, Mã SKU, Mã vạch, Bán khi hết hàng (mặc định tắt), Tồn kho theo địa điểm, Vận chuyển (công tắc sản phẩm vật lý, bao bì, kích thước, trọng lượng, quốc gia xuất xứ, mã HS), Mẫu mã (thêm tùy chọn kích thước/màu để sinh biến thể), Trường siêu dữ liệu, Hiển thị trên công cụ tìm kiếm (SEO).
Cột phải: Trạng thái (Hoạt động/Nháp), Tình trạng đăng (kênh bán), Tổ chức (Loại, Nhà cung cấp, Bộ sưu tập, Thẻ), Mẫu chủ đề (template theme).

## Việc rút ra cho Shoptify (chưa làm)
1. Sản phẩm: thêm SKU/mã vạch trên biến thể, cờ "bán khi hết hàng", trọng lượng và kích thước (cần cho phí vận chuyển), loại/nhà cung cấp/thẻ, SEO (tiêu đề, mô tả, handle), tùy chọn (Option) sinh biến thể tự động.
2. Menu: Bản nháp (đơn nháp), Hàng tồn kho (xem và chỉnh tồn theo địa điểm), Thẻ quà tặng, Chuyển hàng/Đơn đặt hàng để sau.
3. Trạng thái rỗng có nút hành động ở mọi trang, ô tìm kiếm Ctrl K, Sidekick cố định đáy (khớp tính năng AI sắp làm).
4. Khóa bán hàng cho tới khi có gói (khớp mục 3b trong PLAN.md): cửa hàng dùng thử xem được nhưng chưa nhận đơn.
