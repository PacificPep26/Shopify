import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge, Button, Card, Input, ResourceForm } from "@shoptify/ui";
import { ConfirmModal } from "../components/ConfirmModal";
import { Textarea } from "../components/Textarea";
import { api } from "../lib/api";
import { getErrorMessage } from "../lib/format";
import { viResourceFormLabels } from "../lib/ui-labels";
import type { ContentPagePayload } from "../types";

function slugifyHandle(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

const EMPTY_PAGE: ContentPagePayload = {
  title: "",
  handle: "",
  body: "",
  published: true,
};

export function PageFormPage() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [form, setForm] = useState<ContentPagePayload>(EMPTY_PAGE);
  const [handleTouched, setHandleTouched] = useState(isEditing);
  const [initialized, setInitialized] = useState(!isEditing);
  const [dirty, setDirty] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const pageQuery = useQuery({
    queryKey: ["page", id],
    queryFn: () => api.getPage(id!),
    enabled: isEditing,
  });

  useEffect(() => {
    if (isEditing && pageQuery.data && !initialized) {
      setForm({
        title: pageQuery.data.title ?? "",
        handle: pageQuery.data.handle ?? "",
        body: pageQuery.data.body ?? "",
        published: pageQuery.data.published !== false,
      });
      setHandleTouched(true);
      setInitialized(true);
    }
  }, [isEditing, pageQuery.data, initialized]);

  const saveMutation = useMutation({
    mutationFn: (payload: ContentPagePayload) =>
      isEditing ? api.updatePage(id!, payload) : api.createPage(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pages"] });
      if (id) {
        queryClient.invalidateQueries({ queryKey: ["page", id] });
      }
      navigate("/pages", { replace: true });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => api.deletePage(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pages"] });
      navigate("/pages", { replace: true });
    },
  });

  const handleTitleChange = (nextTitle: string) => {
    setForm((prev) => ({
      ...prev,
      title: nextTitle,
      handle: !handleTouched ? slugifyHandle(nextTitle) : prev.handle,
    }));
    setDirty(true);
    setValidationError(null);
  };

  const handleHandleChange = (nextHandle: string) => {
    setHandleTouched(true);
    setForm((prev) => ({ ...prev, handle: nextHandle }));
    setDirty(true);
    setValidationError(null);
  };

  const handleSubmit = async () => {
    setValidationError(null);
    const trimmedTitle = form.title.trim();
    if (!trimmedTitle) {
      const msg = "Vui lòng nhập tiêu đề trang.";
      setValidationError(msg);
      throw new Error(msg);
    }

    const finalHandle = slugifyHandle(form.handle.trim() || trimmedTitle);
    await saveMutation.mutateAsync({
      title: trimmedTitle,
      handle: finalHandle,
      body: form.body,
      published: form.published,
    });
  };

  if (isEditing && pageQuery.isPending) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col gap-[var(--space-4)]"
      >
        <span className="sr-only">Đang tải trang nội dung...</span>
        <div className="h-12 animate-pulse motion-reduce:animate-none rounded-[var(--radius-md)] bg-[var(--color-surface)]" />
        <div className="h-64 animate-pulse motion-reduce:animate-none rounded-[var(--radius-md)] bg-[var(--color-surface)]" />
      </div>
    );
  }

  if (isEditing && pageQuery.isError) {
    return (
      <Card title="Không thể tải trang nội dung">
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-[var(--space-3)] rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_8%,var(--color-surface))] p-[var(--space-4)] text-[length:var(--font-base)] text-[var(--color-danger)]"
        >
          <span>{getErrorMessage(pageQuery.error)}</span>
          <div className="flex gap-[var(--space-2)]">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate("/pages")}
            >
              Quay lại
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => pageQuery.refetch()}
            >
              Thử lại
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  const formError =
    validationError ??
    (saveMutation.error
      ? getErrorMessage(saveMutation.error)
      : deleteMutation.error
        ? getErrorMessage(deleteMutation.error)
        : null);

  return (
    <>
      <ResourceForm<ContentPagePayload>
        title={
          isEditing ? form.title || "Chỉnh sửa trang" : "Tạo trang nội dung"
        }
        subtitle="Nội dung trang được hiển thị dạng văn bản thuần an toàn trên cửa hàng"
        statusBadge={{
          label: form.published ? "Đang hiển thị" : "Đang ẩn",
          tone: form.published ? "success" : "neutral",
        }}
        dirty={dirty}
        error={formError}
        submitting={saveMutation.isPending}
        submitLabel={isEditing ? "Lưu thay đổi" : "Tạo trang"}
        draftLabel="Lưu nháp cục bộ"
        cancelLabel="Hủy"
        deleteLabel="Xóa trang"
        draftKey={
          isEditing ? `shoptify_draft_page_${id}` : "shoptify_draft_page_new"
        }
        draftValue={form}
        onRestoreDraft={(draft) => {
          setForm({ ...EMPTY_PAGE, ...draft });
          setHandleTouched(true);
          setDirty(true);
        }}
        onSubmit={handleSubmit}
        onCancel={() => navigate("/pages")}
        onDelete={isEditing ? () => setConfirmDeleteOpen(true) : undefined}
        labels={viResourceFormLabels}
        aside={
          <Card title="Trạng thái hiển thị" padding="md">
            <div className="flex flex-col gap-[var(--space-3)]">
              <div className="flex min-h-11 items-center justify-between gap-[var(--space-3)] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-[var(--space-3)] py-[var(--space-2)]">
                <div className="min-w-0">
                  <div className="font-medium text-[length:var(--font-base)] text-[var(--color-text)]">
                    Hiển thị
                  </div>
                  <div className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                    Cho phép khách xem trang này trên storefront
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={form.published}
                  aria-label="Hiển thị trang"
                  onClick={() => {
                    setForm((prev) => ({
                      ...prev,
                      published: !prev.published,
                    }));
                    setDirty(true);
                  }}
                  className={`relative inline-flex min-h-11 min-w-14 shrink-0 cursor-pointer items-center rounded-[var(--radius-pill)] p-[var(--space-1)] transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] md:min-h-7 md:min-w-12 ${
                    form.published
                      ? "bg-[var(--color-primary)]"
                      : "border border-[var(--color-border)] bg-[var(--color-bg)]"
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 rounded-[var(--radius-pill)] transition-transform motion-reduce:transition-none ${
                      form.published
                        ? "translate-x-6 bg-[var(--color-primary-text)] md:translate-x-5"
                        : "translate-x-0 bg-[var(--color-muted)]"
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center gap-[var(--space-2)] text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                <span>Trạng thái:</span>
                <Badge tone={form.published ? "success" : "neutral"}>
                  {form.published ? "Công khai" : "Đang ẩn"}
                </Badge>
              </div>
            </div>
          </Card>
        }
      >
        <Card title="Nội dung trang" padding="md">
          <div className="flex flex-col gap-[var(--space-4)]">
            <Input
              label="Tiêu đề"
              placeholder="Ví dụ: Chính sách đổi trả"
              value={form.title}
              maxLength={120}
              onChange={(e) => handleTitleChange(e.target.value)}
              required
            />

            <div className="flex flex-col gap-[var(--space-2)] sm:flex-row sm:items-end">
              <div className="min-w-0 flex-1">
                <Input
                  label="Đường dẫn (handle)"
                  prefix="/pages/"
                  placeholder="chinh-sach-doi-tra"
                  value={form.handle}
                  maxLength={60}
                  onChange={(e) => handleHandleChange(e.target.value)}
                  hint="Tự sinh từ tiêu đề và có thể sửa lại (chữ thường không dấu, số, gạch nối)."
                />
              </div>
              <Button
                variant="secondary"
                disabled={!form.title.trim()}
                onClick={() => {
                  setHandleTouched(false);
                  setForm((prev) => ({
                    ...prev,
                    handle: slugifyHandle(prev.title),
                  }));
                  setDirty(true);
                }}
              >
                Tạo từ tiêu đề
              </Button>
            </div>

            <Textarea
              label="Nội dung (văn bản thuần)"
              placeholder="Nhập nội dung trang (giữ nguyên xuống dòng, không dùng mã HTML)..."
              rows={10}
              value={form.body}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, body: e.target.value }));
                setDirty(true);
              }}
              hint="Nội dung chỉ dùng văn bản thuần; các ký tự xuống dòng được giữ nguyên khi hiển thị."
            />
          </div>
        </Card>
      </ResourceForm>

      <ConfirmModal
        open={confirmDeleteOpen}
        title="Xóa trang nội dung"
        description={`Bạn có chắc muốn xóa trang "${form.title}"?`}
        loading={deleteMutation.isPending}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={() => deleteMutation.mutate()}
      />
    </>
  );
}
