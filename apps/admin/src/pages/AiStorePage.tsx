import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Badge, Button, Card, EmptyState, Modal } from "@shoptify/ui";
import { ErrorAlert, isForbiddenError } from "../components/ErrorAlert";
import { Textarea } from "../components/Textarea";
import { ApiError, api } from "../lib/api";
import { formatVnd } from "../lib/format";
import type { AiApplyResponse, AiColorPalette, AiDraft } from "../types";
import { ForbiddenPage } from "./ForbiddenPage";

const COLOR_LABELS: Array<{ key: keyof AiColorPalette; label: string }> = [
  { key: "primary", label: "Màu chính" },
  { key: "accent", label: "Màu nhấn" },
  { key: "bg", label: "Màu nền" },
  { key: "surface", label: "Màu thẻ" },
  { key: "text", label: "Màu chữ" },
];

const SUGGESTION_BRIEF = "tạo cho tôi 1 store bán mắt kính";

export function AiStorePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [brief, setBrief] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [draft, setDraft] = useState<AiDraft | null>(null);
  const [confirmMode, setConfirmMode] = useState<"draft" | "publish" | null>(
    null
  );
  const [applyResult, setApplyResult] = useState<AiApplyResponse | null>(null);

  const generateMutation = useMutation({
    mutationFn: (text: string) => api.generateAiStore(text),
    onMutate: () => {
      setValidationError(null);
      setApplyResult(null);
    },
    onSuccess: (created) => {
      setDraft(created);
    },
  });

  const applyMutation = useMutation({
    mutationFn: ({ id, publish }: { id: string; publish: boolean }) =>
      api.applyAiDraft(id, { publish }),
    onSuccess: (result) => {
      setApplyResult(result);
      setDraft((prev) => (prev ? { ...prev, status: "applied" } : prev));
      setConfirmMode(null);
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["collections"] });
      queryClient.invalidateQueries({ queryKey: ["theme"] });
    },
  });

  if (
    isForbiddenError(generateMutation.error) ||
    isForbiddenError(applyMutation.error)
  ) {
    return <ForbiddenPage />;
  }

  const handleGenerate = (event?: FormEvent) => {
    event?.preventDefault();
    const trimmed = brief.trim();
    if (trimmed.length < 5 || trimmed.length > 500) {
      setValidationError("Vui lòng nhập mô tả cửa hàng từ 5 đến 500 ký tự.");
      return;
    }
    setValidationError(null);
    generateMutation.mutate(trimmed);
  };

  const renderGenerateError = () => {
    if (validationError) {
      return <ErrorAlert error={validationError} />;
    }
    const err = generateMutation.error;
    if (!err) return null;

    if (err instanceof ApiError && err.status === 501) {
      return (
        <div
          role="status"
          className="rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-warning)_35%,transparent)] bg-[color-mix(in_srgb,var(--color-warning)_12%,var(--color-surface))] px-[var(--space-4)] py-[var(--space-3)] text-[length:var(--font-base)] text-[var(--color-text)]"
        >
          <p className="font-semibold">Tính năng tạo cửa hàng AI chưa được bật</p>
          <p className="mt-[var(--space-1)] text-[var(--color-muted)]">
            Máy chủ chưa cấu hình khóa AI ({err.message}). Vui lòng liên hệ quản
            trị viên để kích hoạt.
          </p>
        </div>
      );
    }

    if (err instanceof ApiError && err.status === 502) {
      return <ErrorAlert error={err} onRetry={() => handleGenerate()} />;
    }

    return <ErrorAlert error={err} />;
  };

  const spec = draft?.spec;

  return (
    <>
      <div className="flex flex-col gap-[var(--space-6)]">
        <Card
          title="Mô tả cửa hàng bạn muốn tạo"
          subtitle="AI chỉ đề xuất, bạn duyệt mới lưu; ảnh bạn tải lên sau"
        >
          <form
            onSubmit={handleGenerate}
            className="flex flex-col gap-[var(--space-4)]"
          >
            {renderGenerateError()}

            <Textarea
              label="Mô tả ngành hàng, phong cách và sản phẩm"
              placeholder={SUGGESTION_BRIEF}
              rows={3}
              maxLength={500}
              value={brief}
              disabled={generateMutation.isPending}
              onChange={(e) => {
                setBrief(e.target.value);
                setValidationError(null);
              }}
              hint={`Từ 5 đến 500 ký tự (${brief.trim().length}/500).`}
            />

            <div className="flex flex-wrap items-center justify-between gap-[var(--space-3)]">
              <Button
                variant="secondary"
                size="sm"
                disabled={generateMutation.isPending}
                onClick={() => {
                  setBrief(SUGGESTION_BRIEF);
                  setValidationError(null);
                }}
              >
                Dùng gợi ý: &ldquo;{SUGGESTION_BRIEF}&rdquo;
              </Button>

              <Button
                type="submit"
                variant="primary"
                loading={generateMutation.isPending}
              >
                Tạo bản xem trước
              </Button>
            </div>
          </form>
        </Card>

        {generateMutation.isPending && (
          <Card>
            <div
              role="status"
              aria-live="polite"
              className="flex flex-col items-center gap-[var(--space-3)] py-[var(--space-6)] text-center"
            >
              <span
                aria-hidden="true"
                className="inline-block h-[var(--space-6)] w-[var(--space-6)] animate-spin motion-reduce:animate-none rounded-[var(--radius-pill)] border-2 border-[var(--color-primary)] border-t-transparent"
              />
              <p className="font-medium text-[length:var(--font-base)] text-[var(--color-text)]">
                AI đang thiết kế giao diện, bộ sưu tập và sản phẩm mẫu...
              </p>
              <p className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                Quá trình này có thể mất tới 60 giây, vui lòng không đóng trang.
              </p>
            </div>
          </Card>
        )}

        {applyResult && (
          <Card
            title="Đã áp dụng thiết kế AI vào cửa hàng"
            actions={
              <Badge tone="success">
                {applyResult.published ? "Đã xuất bản" : "Lưu dạng nháp"}
              </Badge>
            }
          >
            <div className="flex flex-col gap-[var(--space-4)]">
              <p className="text-[length:var(--font-base)] text-[var(--color-text)]">
                Hệ thống đã tạo thành công{" "}
                <strong>{applyResult.collections}</strong> bộ sưu tập,{" "}
                <strong>{applyResult.products}</strong> sản phẩm (
                {applyResult.published ? "đang bán" : "bản nháp"}) và cập nhật
                giao diện cửa hàng. Bạn có thể tải ảnh lên sau cho từng sản
                phẩm và ảnh bìa giao diện.
              </p>
              <div className="flex flex-wrap gap-[var(--space-2)]">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => navigate("/products")}
                >
                  Xem sản phẩm
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => navigate("/collections")}
                >
                  Xem bộ sưu tập
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => navigate("/theme")}
                >
                  Chỉnh giao diện & Ảnh bìa
                </Button>
              </div>
            </div>
          </Card>
        )}

        {!generateMutation.isPending && !spec && !applyResult && (
          <Card>
            <EmptyState
              title="Chưa có bản xem trước"
              body="Nhập mô tả cửa hàng ở trên rồi bấm Tạo bản xem trước. Dữ liệu chỉ được lưu vào cửa hàng sau khi bạn xác nhận áp dụng."
            />
          </Card>
        )}

        {!generateMutation.isPending && spec && (
          <div className="flex flex-col gap-[var(--space-4)]">
            <Card
              title="Bản xem trước cửa hàng từ AI"
              subtitle="AI chỉ đề xuất, bạn duyệt mới lưu; ảnh bạn tải lên sau"
              actions={
                <Badge
                  tone={draft.status === "applied" ? "success" : "info"}
                >
                  {draft.status === "applied" ? "Đã áp dụng" : "Xem trước"}
                </Badge>
              }
              footer={
                draft.status === "preview" ? (
                  <div className="flex flex-wrap items-center justify-end gap-[var(--space-2)]">
                    <Button
                      variant="secondary"
                      disabled={applyMutation.isPending}
                      onClick={() => {
                        applyMutation.reset();
                        setConfirmMode("draft");
                      }}
                    >
                      Áp dụng (để nháp)
                    </Button>
                    <Button
                      variant="primary"
                      disabled={applyMutation.isPending}
                      onClick={() => {
                        applyMutation.reset();
                        setConfirmMode("publish");
                      }}
                    >
                      Áp dụng và xuất bản
                    </Button>
                  </div>
                ) : undefined
              }
            >
              <div className="flex flex-col gap-[var(--space-6)]">
                <div className="grid grid-cols-1 gap-[var(--space-4)] lg:grid-cols-2">
                  <div className="flex flex-col gap-[var(--space-3)] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] p-[var(--space-4)]">
                    <h3 className="font-semibold text-[length:var(--font-base)] text-[var(--color-text)]">
                      Bảng màu đề xuất
                    </h3>
                    <div className="grid grid-cols-2 gap-[var(--space-3)] sm:grid-cols-3">
                      {COLOR_LABELS.map(({ key, label }) => {
                        const hex = spec.theme?.colors?.[key];
                        if (!hex) return null;
                        return (
                          <div
                            key={key}
                            className="flex items-center gap-[var(--space-2)] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] p-[var(--space-2)]"
                          >
                            <span
                              aria-label={`${label}: ${hex}`}
                              style={{ backgroundColor: hex }}
                              className="h-7 w-7 shrink-0 rounded-[var(--radius-sm)] border border-[var(--color-border)]"
                            />
                            <div className="min-w-0">
                              <div className="truncate text-[length:calc(var(--font-base)*0.857)] font-medium text-[var(--color-text)]">
                                {label}
                              </div>
                              <div className="truncate text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                                {hex}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-col gap-[var(--space-2)] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] p-[var(--space-4)]">
                    <h3 className="font-semibold text-[length:var(--font-base)] text-[var(--color-text)]">
                      Phần mở đầu (Hero)
                    </h3>
                    <p className="font-semibold text-[length:var(--font-title)] text-[var(--color-text)]">
                      {spec.theme?.hero?.title || "—"}
                    </p>
                    <p className="text-[length:var(--font-base)] text-[var(--color-muted)]">
                      {spec.theme?.hero?.subtitle || "Không có mô tả phụ"}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-[var(--space-2)]">
                  <h3 className="font-semibold text-[length:var(--font-base)] text-[var(--color-text)]">
                    Bộ sưu tập ({spec.collections.length})
                  </h3>
                  <div className="flex flex-wrap gap-[var(--space-2)]">
                    {spec.collections.map((c, idx) => (
                      <Badge key={`${c.title}-${idx}`} tone="info">
                        {c.title}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-[var(--space-3)]">
                  <h3 className="font-semibold text-[length:var(--font-base)] text-[var(--color-text)]">
                    Sản phẩm đề xuất ({spec.products.length})
                  </h3>
                  <div className="grid grid-cols-1 gap-[var(--space-3)] md:grid-cols-2">
                    {spec.products.map((product, idx) => (
                      <div
                        key={`${product.title}-${idx}`}
                        className="flex flex-col gap-[var(--space-3)] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] p-[var(--space-4)]"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-[var(--space-2)]">
                          <div className="min-w-0 flex-1">
                            <h4 className="font-semibold text-[length:var(--font-base)] text-[var(--color-text)] break-words">
                              {product.title}
                            </h4>
                            <p className="mt-[var(--space-1)] text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)] break-words">
                              {product.description || "Chưa có mô tả"}
                            </p>
                          </div>
                          <Badge tone="neutral">{product.collection}</Badge>
                        </div>

                        {product.tags && product.tags.length > 0 && (
                          <div className="flex flex-wrap gap-[var(--space-1)]">
                            {product.tags.map((tag) => (
                              <Badge key={tag} tone="info">
                                {tag}
                              </Badge>
                            ))}
                          </div>
                        )}

                        <ul className="divide-y divide-[var(--color-border)] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] text-[length:var(--font-base)]">
                          {product.variants.map((v, vIdx) => (
                            <li
                              key={`${v.title}-${vIdx}`}
                              className="flex flex-wrap items-center justify-between gap-[var(--space-2)] px-[var(--space-3)] py-[var(--space-2)]"
                            >
                              <div className="min-w-0">
                                <span className="font-medium text-[var(--color-text)]">
                                  {v.title}
                                </span>
                                {v.sku && (
                                  <span className="ml-[var(--space-2)] text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                                    SKU: {v.sku}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-[var(--space-3)]">
                                <span className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                                  {v.inventoryQty == null
                                    ? "Không theo dõi kho"
                                    : `Tồn: ${v.inventoryQty}`}
                                </span>
                                <span className="whitespace-nowrap font-semibold text-[var(--color-text)]">
                                  {formatVnd(v.price)}
                                </span>
                              </div>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </Card>
          </div>
        )}
      </div>

      <Modal
        open={confirmMode !== null && Boolean(draft && spec)}
        onClose={() => !applyMutation.isPending && setConfirmMode(null)}
        title={
          confirmMode === "publish"
            ? "Xác nhận áp dụng và xuất bản"
            : "Xác nhận áp dụng (để nháp)"
        }
        closeLabel="Đóng"
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              disabled={applyMutation.isPending}
              onClick={() => setConfirmMode(null)}
            >
              Hủy
            </Button>
            <Button
              variant="primary"
              loading={applyMutation.isPending}
              onClick={() => {
                if (draft) {
                  applyMutation.mutate({
                    id: draft._id,
                    publish: confirmMode === "publish",
                  });
                }
              }}
            >
              Xác nhận áp dụng
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-[var(--space-3)]">
          {applyMutation.error && <ErrorAlert error={applyMutation.error} />}
          <p className="text-[length:var(--font-base)] text-[var(--color-text)]">
            Thao tác này sẽ ghi vào cửa hàng hiện tại:
          </p>
          <ul className="list-disc space-y-1 pl-[var(--space-4)] text-[length:var(--font-base)] text-[var(--color-muted)]">
            <li>
              Tạo <strong>{spec?.collections.length ?? 0}</strong> bộ sưu tập mới
            </li>
            <li>
              Tạo <strong>{spec?.products.length ?? 0}</strong> sản phẩm mới (
              {confirmMode === "publish"
                ? "trạng thái Đang bán - hiển thị ngay"
                : "trạng thái Bản nháp - ẩn để bạn kiểm tra trước"}
              )
            </li>
            <li>Cập nhật bảng màu và nội dung Hero của giao diện</li>
          </ul>
          <p className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
            Lưu ý: AI chỉ đề xuất nội dung, ảnh sản phẩm và ảnh bìa bạn sẽ tải
            lên sau.
          </p>
        </div>
      </Modal>
    </>
  );
}
