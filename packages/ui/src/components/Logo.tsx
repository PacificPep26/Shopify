import { cn } from "../utils/cn";

// Dấu hiệu "cổng vòm bậc thềm": vòm cửa hàng có khe cửa, bậc thềm bên trái. Đặc, dày, nhận ra được ở 16px.
// Ý tưởng từ bản nghiên cứu hình ảnh; vẽ lại thành một path duy nhất. Màu lấy từ currentColor nên đổi theo nền sáng/tối.
const MARK_PATH =
  "M0 22.6V15.6Q0 14.8 .8 14.8H5.7V9.3H11.3C13.3 3.8 18 0 24 0C31 0 36 5.5 36 10.8V22.6H29.5V9.9A3.9 3.9 0 0 0 21.7 9.9V22.6Z";

export function LogoMark({ className, title }: { className?: string; title?: string }) {
  return (
    <svg
      viewBox="0 0 36 22.6"
      fill="currentColor"
      className={cn("h-[1em] w-auto shrink-0", className)}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <path d={MARK_PATH} />
    </svg>
  );
}

/** Dấu hiệu + chữ "Shoptify". Chữ là văn bản thật (đọc được bằng trình đọc màn hình, theo font của trang). */
export function Logo({ className, markClassName }: { className?: string; markClassName?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-[var(--space-2)] font-semibold leading-none", className)}>
      <LogoMark className={cn("h-[1.15em]", markClassName)} />
      <span>Shoptify</span>
    </span>
  );
}
