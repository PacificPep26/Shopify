export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 200;
export const PASSWORD_HINT = "Tối thiểu 8 ký tự";

/** Kiểm tra chính sách mật khẩu 8–200 ký tự phía client. */
export function validatePassword(
  password: string,
  label = "Mật khẩu"
): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `${label} phải có ít nhất ${PASSWORD_MIN_LENGTH} ký tự.`;
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    return `${label} tối đa ${PASSWORD_MAX_LENGTH} ký tự.`;
  }
  return null;
}
