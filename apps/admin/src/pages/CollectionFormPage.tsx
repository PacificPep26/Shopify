import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Card, Input, ResourceForm } from "@shoptify/ui";
import { ConfirmModal } from "../components/ConfirmModal";
import { SingleImageUpload } from "../components/ImageUpload";
import { api } from "../lib/api";
import { getErrorMessage } from "../lib/format";
import { viResourceFormLabels } from "../lib/ui-labels";
import type { CollectionPayload } from "../types";

const EMPTY_COLLECTION: CollectionPayload = {
  title: "",
  imageUrl: "",
};

export function CollectionFormPage() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [form, setForm] = useState<CollectionPayload>(EMPTY_COLLECTION);
  const [initialized, setInitialized] = useState(!isEditing);
  const [dirty, setDirty] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const collectionQuery = useQuery({
    queryKey: ["collection", id],
    queryFn: () => api.getCollection(id!),
    enabled: isEditing,
  });

  useEffect(() => {
    if (isEditing && collectionQuery.data && !initialized) {
      setForm({
        title: collectionQuery.data.title ?? "",
        imageUrl: collectionQuery.data.imageUrl ?? "",
      });
      setInitialized(true);
    }
  }, [isEditing, collectionQuery.data, initialized]);

  const saveMutation = useMutation({
    mutationFn: (payload: CollectionPayload) =>
      isEditing
        ? api.updateCollection(id!, payload)
        : api.createCollection(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["collections"] });
      if (id) {
        queryClient.invalidateQueries({ queryKey: ["collection", id] });
      }
      navigate("/collections", { replace: true });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => api.deleteCollection(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["collections"] });
      navigate("/collections", { replace: true });
    },
  });

  const updateField = (key: keyof CollectionPayload, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };

  const handleSubmit = async () => {
    setValidationError(null);
    if (!form.title.trim()) {
      const msg = "Vui lòng nhập tên bộ sưu tập.";
      setValidationError(msg);
      throw new Error(msg);
    }

    await saveMutation.mutateAsync({
      title: form.title.trim(),
      imageUrl: form.imageUrl.trim(),
    });
  };

  if (isEditing && collectionQuery.isPending) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col gap-[var(--space-4)]"
      >
        <span className="sr-only">Đang tải bộ sưu tập...</span>
        <div className="h-12 animate-pulse motion-reduce:animate-none rounded-[var(--radius-md)] bg-[var(--color-surface)]" />
        <div className="h-56 animate-pulse motion-reduce:animate-none rounded-[var(--radius-md)] bg-[var(--color-surface)]" />
      </div>
    );
  }

  if (isEditing && collectionQuery.isError) {
    return (
      <Card title="Không thể tải bộ sưu tập">
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-[var(--space-3)] rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_8%,var(--color-surface))] p-[var(--space-4)] text-[length:var(--font-base)] text-[var(--color-danger)]"
        >
          <span>{getErrorMessage(collectionQuery.error)}</span>
          <div className="flex gap-[var(--space-2)]">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate("/collections")}
            >
              Quay lại
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => collectionQuery.refetch()}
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
      <ResourceForm<CollectionPayload>
        title={isEditing ? form.title || "Chỉnh sửa bộ sưu tập" : "Thêm bộ sưu tập mới"}
        subtitle="Nhập tên hiển thị và ảnh đại diện của bộ sưu tập"
        dirty={dirty}
        error={formError}
        submitting={saveMutation.isPending}
        submitLabel={isEditing ? "Lưu thay đổi" : "Tạo bộ sưu tập"}
        draftLabel="Lưu nháp cục bộ"
        cancelLabel="Hủy"
        deleteLabel="Xóa bộ sưu tập"
        draftKey={
          isEditing
            ? `shoptify_draft_collection_${id}`
            : "shoptify_draft_collection_new"
        }
        draftValue={form}
        onRestoreDraft={(draft) => {
          setForm(draft);
          setDirty(true);
        }}
        onSubmit={handleSubmit}
        onCancel={() => navigate("/collections")}
        onDelete={isEditing ? () => setConfirmDeleteOpen(true) : undefined}
        labels={viResourceFormLabels}
      >
        <Card title="Thông tin bộ sưu tập" padding="md">
          <div className="flex flex-col gap-[var(--space-4)]">
            <Input
              label="Tên bộ sưu tập"
              placeholder="Ví dụ: Bộ sưu tập mùa hè"
              value={form.title}
              onChange={(e) => updateField("title", e.target.value)}
              required
            />

            <SingleImageUpload
              label="Ảnh bộ sưu tập"
              url={form.imageUrl}
              onChange={(nextUrl) => updateField("imageUrl", nextUrl)}
              urlPlaceholder="https://example.com/collection.jpg"
              previewAlt={form.title || "Ảnh bộ sưu tập"}
              disabled={saveMutation.isPending}
            />
          </div>
        </Card>
      </ResourceForm>

      <ConfirmModal
        open={confirmDeleteOpen}
        title="Xóa bộ sưu tập"
        description={`Bạn có chắc muốn xóa bộ sưu tập "${form.title}"?`}
        loading={deleteMutation.isPending}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={() => deleteMutation.mutate()}
      />
    </>
  );
}
