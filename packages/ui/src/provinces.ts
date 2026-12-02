/**
 * 34 tỉnh/thành sau sáp nhập (Nghị quyết 202/2025/QH15): 28 tỉnh + 6 thành phố trực thuộc trung ương.
 * Số lượng và 6 thành phố đã đối chiếu với nguồn; từng tên gọi CHƯA kiểm với văn bản gốc.
 * Phí ship so khớp theo tên này (không phân biệt dấu và hoa thường), nên admin và storefront phải dùng chung danh sách.
 */
export const VN_PROVINCES = [
  "Hà Nội", "Huế", "Lai Châu", "Điện Biên", "Sơn La", "Lạng Sơn", "Quảng Ninh", "Thanh Hóa", "Nghệ An", "Hà Tĩnh",
  "Cao Bằng", "Tuyên Quang", "Lào Cai", "Thái Nguyên", "Phú Thọ", "Bắc Ninh", "Hưng Yên", "Hải Phòng", "Ninh Bình",
  "Quảng Trị", "Đà Nẵng", "Quảng Ngãi", "Gia Lai", "Khánh Hòa", "Lâm Đồng", "Đắk Lắk", "Hồ Chí Minh", "Đồng Nai",
  "Tây Ninh", "Cần Thơ", "Vĩnh Long", "Đồng Tháp", "Cà Mau", "An Giang",
] as const;
