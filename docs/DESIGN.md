# Thiết kế: màu, hình, quy tắc (cập nhật 2026-12-11)

Nguồn duy nhất của màu, chữ, bo góc, khoảng cách là `packages/ui/tokens.json`. Đổi ở đó rồi chạy `npm -w packages/ui run generate:tokens`. Cấm gõ tay mã màu trong component (test `ui.test.mjs` kiểm).

## Bảng màu và độ tương phản (WCAG 2.2, đo bằng `test/contrast.test.mjs`)
| Vai trò | Token | Giá trị | Dùng cho |
|---|---|---|---|
| Nền trang / thẻ | `bg` / `surface` | #f1f1f1 / #ffffff | Nền |
| Chữ / chữ phụ | `text` / `muted` | #303030 / #616161 | 13,2:1 và 6,2:1 trên thẻ |
| Nút chính | `primary` + `primaryText` | #303030 + #ffffff | 13,2:1 |
| Liên kết, tiêu điểm | `accent` | #005bd3 | 6,1:1 trên thẻ |
| Viền ô nhập | `inputBorder` | #898989 | 3,5:1 trên thẻ (chuẩn 3:1). `border` #e3e3e3 CHỈ cho đường phân cách |
| Thanh bên | `sidebar` / `sidebarText` | #1a1a1a / #e3e3e3 | 13,6:1 |
| Thông tin | `infoText` / `infoBg` | #004aab / #e8f1ff | 7,2:1 |
| Thành công | `successText` / `successBg` | #006b50 / #e5f5ef | 5,8:1 |
| Cảnh báo | `warningText` / `warningBg` | #765200 / #fff4d6 | 6,4:1 |
| Nghiêm trọng | `criticalText` / `criticalBg` | #a5240e / #fdece8 | 6,4:1 |

Quy tắc: `success`, `warning`, `danger` gốc (#008060, #b98900, #d72c0d) chỉ là điểm nhấn (chấm, biểu tượng, nền nút). **Chữ trạng thái luôn dùng cặp `*Text` trên `*Bg`**, vì `warning` gốc chỉ đạt 3,2:1. Nhãn (`Badge`) đã chuyển sang cặp này. Màu trạng thái không bao giờ đứng một mình: luôn kèm chữ.

Màu cửa hàng do AI tạo: máy chủ tự làm đậm màu chữ, nút chính, màu nhấn cho đạt 4,5:1 và ghi vào `spec.theme.adjusted` (`apps/api/src/theme.js`).

## Hình và nhận diện
- Logo: `Logo`, `LogoMark` (`packages/ui/src/components/Logo.tsx`), dấu hiệu "cổng vòm bậc thềm", một path, dùng `currentColor`. Favicon: `apps/admin/public/favicon.svg`, `apps/storefront/public/favicon.svg`.
- Hình minh họa trang trống: `IllustrationOrders`, `IllustrationProducts`, `IllustrationDiscounts`; truyền qua `emptyState.illustration`. Cùng phong cách, màu lấy từ token, không có chữ. Đã gắn ở Đơn hàng, Sản phẩm, Giảm giá.
- Ảnh thay thế sản phẩm: `ImagePlaceholder` (trung tính, không gắn ngành hàng).
- Ý tưởng gốc do Codex tạo (`docs/design/CODEX_CONCEPTS.md`), được vẽ lại thành SVG riêng.

## Chưa làm
- Chế độ tối. Bộ token tối đã tính sẵn và kiểm tương phản (nền #1a1a1a, thẻ #252525, chữ #f5f5f5, chữ phụ #bdbdbd, nhấn #86b7ff, viền ô nhập #828282, cặp chữ/nền trạng thái xem `CODEX_CONCEPTS.md`), chưa nối vào giao diện.
- Hình bên cạnh form đăng nhập (ý tưởng "mặt tiền cửa hàng" trong `CODEX_CONCEPTS.md`).
- Favicon riêng cho từng cửa hàng (hiện dùng chung biểu tượng Shoptify).
- Hình minh họa cho các trang trống còn lại (Khách hàng, Bộ sưu tập, Bản nháp...).
