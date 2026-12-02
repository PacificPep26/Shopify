import { Link, useParams } from "react-router";
import { Card } from "@shoptify/ui";
import { ErrorState, LoadingPage, NotFoundState } from "../components/StateViews";
import { ApiError } from "../lib/api";
import { formatDateTime } from "../lib/format";
import { usePageQuery } from "../lib/queries";
import { usePageSeo } from "../lib/seo";
import { useStore } from "./StoreLayout";

export function ContentPage() {
  const store = useStore();
  const { handle = "" } = useParams<{ handle: string }>();
  const pageQuery = usePageQuery(store.slug, handle);
  const page = pageQuery.data;

  usePageSeo({
    title: page ? `${page.title} | ${store.name}` : store.name,
    description: page
      ? page.body.slice(0, 140).replace(/\s+/g, " ").trim()
      : undefined,
    image: store.theme?.hero?.image,
  });

  if (pageQuery.isLoading) {
    return <LoadingPage label="Đang tải nội dung trang..." />;
  }

  if (pageQuery.isError) {
    if (pageQuery.error instanceof ApiError && pageQuery.error.status === 404) {
      return (
        <NotFoundState
          title="404 — Không tìm thấy trang"
          body="Trang nội dung bạn tìm kiếm không tồn tại hoặc chưa được xuất bản."
          actionLabel="Về trang chủ"
          actionTo={`/${store.slug}`}
        />
      );
    }

    return (
      <div className="mx-auto max-w-4xl px-[var(--space-4)] py-[var(--space-8)] sm:px-[var(--space-6)]">
        <ErrorState
          title="Không thể tải nội dung trang"
          body={
            pageQuery.error instanceof Error
              ? pageQuery.error.message
              : undefined
          }
          onRetry={() => void pageQuery.refetch()}
        />
      </div>
    );
  }

  if (!page) {
    return (
      <NotFoundState
        title="404 — Không tìm thấy trang"
        body="Trang nội dung bạn tìm kiếm không tồn tại."
        actionLabel="Về trang chủ"
        actionTo={`/${store.slug}`}
      />
    );
  }

  const updatedLabel = formatDateTime(page.updatedAt);

  return (
    <div className="mx-auto w-full max-w-4xl px-[var(--space-4)] py-[var(--space-6)] sm:px-[var(--space-6)]">
      <nav
        aria-label="Đường dẫn trang"
        className="mb-[var(--space-4)] flex flex-wrap items-center gap-[var(--space-2)] text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]"
      >
        <Link
          to={`/${store.slug}`}
          className="hover:text-[var(--color-text)] hover:underline"
        >
          Trang chủ
        </Link>
        <span aria-hidden="true">/</span>
        <span className="truncate text-[var(--color-text)]">{page.title}</span>
      </nav>

      <Card>
        <article className="flex flex-col gap-[var(--space-4)]">
          <header className="border-b border-[var(--color-border)] pb-[var(--space-4)]">
            <h1 className="font-semibold text-[length:var(--font-title)] text-[var(--color-text)] sm:text-[length:calc(var(--font-title)*1.3)]">
              {page.title}
            </h1>
            {updatedLabel && (
              <p className="mt-[var(--space-1)] text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                Cập nhật: {updatedLabel}
              </p>
            )}
          </header>

          <div className="whitespace-pre-wrap break-words text-[length:var(--font-base)] leading-relaxed text-[var(--color-text)]">
            {page.body}
          </div>
        </article>
      </Card>
    </div>
  );
}
