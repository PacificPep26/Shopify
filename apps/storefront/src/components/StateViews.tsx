import { useNavigate } from "react-router";
import { Button, Card, EmptyState } from "@shoptify/ui";

export function LoadingGrid({ count = 4 }: { count?: number }) {
  return (
    <div
      role="status"
      aria-label="Đang tải dữ liệu"
      className="grid grid-cols-2 gap-[var(--space-3)] sm:grid-cols-3 sm:gap-[var(--space-4)] lg:grid-cols-4 lg:gap-[var(--space-6)]"
    >
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="flex flex-col gap-[var(--space-2)] animate-pulse motion-reduce:animate-none"
        >
          <div className="aspect-[4/5] w-full rounded-[var(--radius-md)] bg-[var(--color-bg)]" />
          <div className="h-[var(--space-4)] w-3/4 rounded-[var(--radius-sm)] bg-[var(--color-bg)]" />
          <div className="h-[var(--space-4)] w-1/2 rounded-[var(--radius-sm)] bg-[var(--color-bg)]" />
        </div>
      ))}
    </div>
  );
}

export function LoadingPage({ label = "Đang tải cửa hàng..." }: { label?: string }) {
  return (
    <div
      role="status"
      className="mx-auto flex min-h-[60vh] max-w-6xl flex-col items-center justify-center gap-[var(--space-3)] px-[var(--space-4)] py-[var(--space-8)] text-center"
    >
      <div
        aria-hidden="true"
        className="h-[var(--space-8)] w-[var(--space-8)] animate-spin motion-reduce:animate-none rounded-[var(--radius-pill)] border-2 border-[var(--color-border)] border-t-[var(--color-primary)]"
      />
      <p className="text-[length:var(--font-base)] text-[var(--color-muted)]">
        {label}
      </p>
    </div>
  );
}

export function ErrorState({
  title = "Không thể tải dữ liệu",
  body = "Đã xảy ra lỗi khi kết nối đến cửa hàng. Vui lòng thử lại.",
  onRetry,
}: {
  title?: string;
  body?: string;
  onRetry?: () => void;
}) {
  return (
    <Card className="mx-auto max-w-xl">
      <EmptyState
        title={title}
        body={body}
        action={
          onRetry
            ? { label: "Thử lại", onClick: onRetry, variant: "primary" }
            : undefined
        }
      />
    </Card>
  );
}

export function NotFoundState({
  title = "404 — Không tìm thấy trang",
  body = "Đường dẫn hoặc cửa hàng bạn tìm kiếm không tồn tại hoặc đã bị thay đổi.",
  actionLabel = "Về cửa hàng mẫu",
  actionTo = "/kinh-demo",
}: {
  title?: string;
  body?: string;
  actionLabel?: string;
  actionTo?: string;
}) {
  const navigate = useNavigate();

  return (
    <div className="mx-auto flex min-h-[65vh] max-w-xl items-center justify-center px-[var(--space-4)] py-[var(--space-8)]">
      <Card className="w-full">
        <EmptyState
          title={title}
          body={body}
          action={
            <Button onClick={() => navigate(actionTo)}>{actionLabel}</Button>
          }
        />
      </Card>
    </div>
  );
}
