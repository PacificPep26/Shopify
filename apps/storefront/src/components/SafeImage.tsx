import { useEffect, useState } from "react";
import { cn } from "@shoptify/ui";
import { normalizeImageSrc } from "../lib/seo";

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  wrapperClassName?: string;
  loading?: "lazy" | "eager";
}

export function EyewearPlaceholder({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex h-full w-full items-center justify-center bg-[var(--color-bg)] text-[var(--color-muted)]",
        className
      )}
    >
      <svg
        viewBox="0 0 64 32"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className="h-[var(--space-8)] w-[var(--space-8)] opacity-60"
      >
        <circle cx="17" cy="18" r="10" />
        <circle cx="47" cy="18" r="10" />
        <path d="M27 17c2-3 8-3 10 0" />
        <path d="M7 16L2 12" />
        <path d="M57 16l5-4" />
      </svg>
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
    return <EyewearPlaceholder className={wrapperClassName} />;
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
