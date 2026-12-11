import type { CSSProperties, ReactNode } from "react";
import { cn } from "../utils/cn";

// Bộ hình minh họa trang trống: cùng một phong cách (hình khối phẳng, góc bo, viền xám mảnh, một điểm nhấn xanh lá và một chấm xanh dương).
// Màu đều lấy từ token nên đổi theo giao diện; không có chữ trong hình (chữ nằm ở EmptyState).
const S = {
  fillSoft: { fill: "var(--color-bg)" } as CSSProperties,
  fillMid: { fill: "var(--color-border)" } as CSSProperties,
  fillWhite: { fill: "var(--color-surface)" } as CSSProperties,
  line: { stroke: "var(--color-muted)", strokeWidth: 2.5, strokeLinejoin: "round", strokeLinecap: "round" } as CSSProperties,
  ground: { fill: "var(--color-success)" } as CSSProperties,
  dot: { fill: "var(--color-accent)" } as CSSProperties,
};

function Frame({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 160 160" className={cn("h-32 w-32", className)} aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

/** Chưa có đơn hàng: khay hồ sơ và một hóa đơn trống. */
export function IllustrationOrders({ className }: { className?: string }) {
  return (
    <Frame className={className}>
      <rect x="42" y="140" width="76" height="8" rx="4" style={S.ground} />
      <path d="M26 96 L38 76Q40 72 45 72H115Q120 72 122 76L134 96Z" style={{ ...S.fillMid, ...S.line }} />
      <path d="M52 32Q52 24 60 24H100Q108 24 108 32V100Q104 106 100 100Q96 94 92 100Q88 106 84 100Q80 94 76 100Q72 106 68 100Q64 94 60 100Q56 106 52 100Z" style={{ ...S.fillSoft, ...S.line }} />
      <rect x="64" y="40" width="32" height="4" rx="2" style={S.fillMid} />
      <rect x="64" y="52" width="22" height="4" rx="2" style={S.fillMid} />
      <path d="M26 96H58Q62 96 64 100Q67 106 72 106H88Q93 106 96 100Q98 96 102 96H134V124Q134 132 126 132H34Q26 132 26 124Z" style={{ ...S.fillWhite, ...S.line }} />
      <circle cx="126" cy="34" r="5" style={S.dot} />
    </Frame>
  );
}

/** Chưa có sản phẩm: thùng carton mở nắp, trống. */
export function IllustrationProducts({ className }: { className?: string }) {
  return (
    <Frame className={className}>
      <rect x="36" y="140" width="88" height="8" rx="4" style={S.ground} />
      <path d="M46 52H114L122 76H38Z" style={{ ...S.fillMid, ...S.line }} />
      <path d="M42 76V120Q42 132 54 132H106Q118 132 118 120V76Z" style={{ ...S.fillWhite, ...S.line }} />
      <path d="M42 78L20 74L27 55L58 62Z" style={{ ...S.fillSoft, ...S.line }} />
      <path d="M118 78L140 74L133 55L102 62Z" style={{ ...S.fillSoft, ...S.line }} />
      <circle cx="128" cy="38" r="5" style={S.dot} />
    </Frame>
  );
}

/** Chưa có mã giảm giá: nhãn giá trống. */
export function IllustrationDiscounts({ className }: { className?: string }) {
  return (
    <Frame className={className}>
      <rect x="44" y="140" width="72" height="8" rx="4" style={S.ground} />
      <path d="M80 62Q80 40 98 34" fill="none" style={S.line} />
      <path d="M80 56L119 94Q124 99 124 106V118Q124 128 114 128H46Q36 128 36 118V106Q36 99 41 94Z" style={{ ...S.fillWhite, ...S.line }} />
      <circle cx="80" cy="76" r="7" style={{ ...S.fillSoft, ...S.line }} />
      <rect x="60" y="102" width="40" height="4" rx="2" style={S.fillMid} />
      <rect x="68" y="112" width="24" height="4" rx="2" style={S.fillMid} />
      <circle cx="126" cy="38" r="5" style={S.dot} />
    </Frame>
  );
}

/** Ảnh thay thế khi sản phẩm chưa có ảnh. Không gắn với ngành hàng nào, rất nhạt để ảnh thật luôn nổi bật hơn. */
export function ImagePlaceholder({ className }: { className?: string }) {
  const quiet: CSSProperties = { stroke: "color-mix(in srgb, var(--color-muted) 32%, var(--color-bg))", strokeWidth: 2.5, fill: "none", strokeLinecap: "round", strokeLinejoin: "round" };
  return (
    <svg viewBox="0 0 64 64" className={cn("h-[var(--space-8)] w-[var(--space-8)]", className)} aria-hidden="true" focusable="false">
      <rect x="19" y="19" width="26" height="26" rx="6" style={quiet} />
      <circle cx="36.5" cy="27.5" r="2.4" style={{ fill: "color-mix(in srgb, var(--color-muted) 32%, var(--color-bg))" }} />
      <path d="M21 41L29 33Q31 31 33 33L45 43" style={quiet} />
    </svg>
  );
}
