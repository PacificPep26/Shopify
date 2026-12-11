import { useEffect, useState } from "react";
import { cn, ImagePlaceholder } from "@shoptify/ui";
import { normalizeImageSrc } from "../lib/seo";

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  wrapperClassName?: string;
  loading?: "lazy" | "eager";
}

/** Ảnh thay thế khi sản phẩm chưa có ảnh: trung tính, không gắn với ngành hàng nào. */
export function ProductPlaceholder({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("flex h-full w-full items-center justify-center bg-[var(--color-bg)]", className)}
    >
      <ImagePlaceholder />
    </div>
  );
}

export function SafeImage({
  src,
  alt,
  className,
  wrapperClassName,
  loading = "lazy",
}: SafeImageProps) {
  const resolvedSrc = normalizeImageSrc(src);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [resolvedSrc]);

  if (!resolvedSrc || failed) {
    return <ProductPlaceholder className={wrapperClassName} />;
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      loading={loading}
      onError={() => setFailed(true)}
      className={cn("h-full w-full object-cover", className)}
    />
  );
}
