import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Card, Input, ResourceForm, Select } from "@shoptify/ui";
import { ConfirmModal } from "../components/ConfirmModal";
import { api } from "../lib/api";
import { formatVnd, getErrorMessage } from "../lib/format";
import { viResourceFormLabels } from "../lib/ui-labels";
import type { DiscountPayload, DiscountType } from "../types";

interface DiscountDraft {
  code: string;
  type: DiscountType;
  valueText: string;
  minSubtotalText: string;
  usageLimitText: string;
  active: boolean;
}

const EMPTY_DRAFT: DiscountDraft = {
  code: "",
  type: "percentage",
  valueText: "",
  minSubtotalText: "0",
  usageLimitText: "",
  active: true,
};

export function DiscountFormPage() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [form, setForm] = useState<DiscountDraft>(EMPTY_DRAFT);
  const [initialized, setInitialized] = useState(!isEditing);
  const [dirty, setDirty] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const discountQuery = useQuery({
    queryKey: ["discount", id],
    queryFn: () => api.getDiscount(id!),
    enabled: isEditing,
  });

  useEffect(() => {
    if (isEditing && discountQuery.data && !initialized) {
      const d = discountQuery.data;
      setForm({
        code: d.code ?? "",
        type: d.type === "fixed" ? "fixed" : "percentage",
        valueText: d.value != null ? String(d.value) : "",
        minSubtotalText: d.minSubtotal != null ? String(d.minSubtotal) : "0",
        usageLimitText:
          d.usageLimit != null && Number.isFinite(d.usageLimit)
            ? String(d.usageLimit)
            : "",
        active: d.active !== false,
      });
      setInitialized(true);
    }
  }, [isEditing, discountQuery.data, initialized]);

  const saveMutation = useMutation({
    mutationFn: (payload: DiscountPayload) =>
      isEditing
        ? api.updateDiscount(id!, payload)
        : api.createDiscount(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["discounts"] });
      if (id) {
        queryClient.invalidateQueries({ queryKey: ["discount", id] });
      }
      navigate("/discounts", { replace: true });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => api.deleteDiscount(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["discounts"] });
      navigate("/discounts", { replace: true });
    },
  });

  const updateField = <K extends keyof DiscountDraft>(
    key: K,
    value: DiscountDraft[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };

  const buildPayload = (): DiscountPayload => {
    const value = Number(form.valueText || 0);
    const minSubtotal = Number(form.minSubtotalText || 0);
    const trimmedLimit = form.usageLimitText.trim();
    const usageLimit =
      trimmedLimit === "" ? null : Math.floor(Number(trimmedLimit));

    return {
      code: form.code.trim().toUpperCase(),
      type: form.type,
      value: Number.isFinite(value) ? value : 0,
      minSubtotal:
        Number.isFinite(minSubtotal) && minSubtotal >= 0 ? minSubtotal : 0,
      usageLimit:
        usageLimit !== null && Number.isFinite(usageLimit) && usageLimit > 0
          ? usageLimit
          : null,
      active: form.active,
    };
  };

  const validateForm = (): string | null => {
    const code = form.code.trim().toUpperCase();
    if (!code) {
      return "Vui lòng nhập mã giảm giá.";
    }
    if (/\s/.test(code)) {
      return "Mã giảm giá không được chứa khoảng trắng.";
    }

    const value = Number(form.valueText);
    if (!form.valueText.trim() || !Number.isFinite(value) || value <= 0) {
      return "Vui lòng nhập giá trị giảm hợp lệ (> 0).";
    }
    if (form.type === "percentage" && value > 100) {
      return "Giá trị giảm theo phần trăm không được vượt quá 100%.";
    }

    if (form.minSubtotalText.trim() !== "") {
      const minSub = Number(form.minSubtotalText);
      if (!Number.isFinite(minSub) || minSub < 0) {
        return "Đơn tối thiểu phải là số >= 0.";
      }
    }

    if (form.usageLimitText.trim() !== "") {
      const limit = Number(form.usageLimitText.trim());
      if (!Number.isInteger(limit) || limit < 1) {
        return "Giới hạn lượt dùng phải là số nguyên >= 1 (hoặc để trống nếu không giới hạn).";
      }
    }

    return null;
  };

  const handleSubmit = async () => {
    setValidationError(null);
    const err = validateForm();
    if (err) {
      setValidationError(err);
      throw new Error(err);
    }
    await saveMutation.mutateAsync(buildPayload());
  };

  if (isEditing && discountQuery.isPending) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col gap-[var(--space-4)]"
      >
        <span className="sr-only">Đang tải thông tin mã giảm giá...</span>
        <div className="h-12 animate-pulse motion-reduce:animate-none rounded-[var(--radius-md)] bg-[var(--color-surface)]" />
        <div className="h-64 animate-pulse motion-reduce:animate-none rounded-[var(--radius-md)] bg-[var(--color-surface)]" />
      </div>
    );
  }

  if (isEditing && discountQuery.isError) {
    return (
      <Card title="Không thể tải mã giảm giá">
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-[var(--space-3)] rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_8%,var(--color-surface))] p-[var(--space-4)] text-[length:var(--font-base)] text-[var(--color-danger)]"
        >
          <span>{getErrorMessage(discountQuery.error)}</span>
          <div className="flex gap-[var(--space-2)]">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate("/discounts")}
            >
              Quay lại
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => discountQuery.refetch()}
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

  const usedCount = discountQuery.data?.usedCount ?? 0;

  return (
    <>
      <ResourceForm<DiscountDraft>
        title={
          isEditing
            ? form.code || "Chỉnh sửa mã giảm giá"
            : "Tạo mã giảm giá mới"
        }
        subtitle="Thiết lập mã khuyến mãi, mức giảm và giới hạn áp dụng"
        statusBadge={{
          label: form.active ? "Đang bật" : "Đã tắt",
          tone: form.active ? "success" : "neutral",
        }}
        dirty={dirty}
        error={formError}
        submitting={saveMutation.isPending}
        submitLabel={isEditing ? "Lưu thay đổi" : "Tạo mã giảm giá"}
        draftLabel="Lưu nháp cục bộ"
        cancelLabel="Hủy"
        deleteLabel="Xóa mã"
        draftKey={
          isEditing
            ? `shoptify_draft_discount_${id}`
            : "shoptify_draft_discount_new"
        }
        draftValue={form}
        onRestoreDraft={(draft) => {
          setForm({ ...EMPTY_DRAFT, ...draft });
          setDirty(true);
        }}
        onSubmit={handleSubmit}
        onCancel={() => navigate("/discounts")}
        onDelete={isEditing ? () => setConfirmDeleteOpen(true) : undefined}
        labels={viResourceFormLabels}
        aside={
          <>
            <Card title="Trạng thái" padding="md">
              <label className="flex min-h-11 cursor-pointer items-center justify-between gap-[var(--space-3)] rounded-[var(--radius-sm)] border border-[var(--color-border)] px-[var(--space-3)] py-[var(--space-2)] hover:bg-[var(--color-bg)] md:min-h-0">
                <div className="min-w-0">
                  <div className="font-medium text-[length:var(--font-base)] text-[var(--color-text)]">
                    Kích hoạt mã
                  </div>
                  <div className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                    {form.active
                      ? "Khách hàng có thể áp dụng mã khi thanh toán"
                      : "Mã đang tạm ngưng"}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) => updateField("active", e.target.checked)}
                  className="h-5 w-5 shrink-0 accent-[var(--color-primary)]"
                />
              </label>
            </Card>

            <Card title="Thống kê sử dụng" padding="md">
              <dl className="flex flex-col gap-[var(--space-3)] text-[length:var(--font-base)]">
                <div className="flex items-center justify-between gap-[var(--space-2)]">
                  <dt className="text-[var(--color-muted)]">Số lượt đã dùng</dt>
                  <dd className="font-semibold text-[var(--color-text)]">
                    {usedCount} lượt
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-[var(--space-2)]">
                  <dt className="text-[var(--color-muted)]">Giới hạn lượt</dt>
                  <dd className="font-medium text-[var(--color-text)]">
                    {form.usageLimitText.trim()
                      ? `${form.usageLimitText.trim()} lượt`
                      : "Không giới hạn"}
                  </dd>
                </div>
              </dl>
            </Card>
          </>
        }
      >
        <Card title="Thông tin mã giảm giá" padding="md">
          <div className="flex flex-col gap-[var(--space-4)]">
            <Input
              label="Mã giảm giá"
              placeholder="Ví dụ: SALE20"
              value={form.code}
              onChange={(e) =>
                updateField("code", e.target.value.toUpperCase())
              }
              hint="Tự động viết hoa, không chứa khoảng trắng"
              required
            />

            <div className="grid grid-cols-1 gap-[var(--space-4)] sm:grid-cols-2">
              <Select
                label="Loại giảm giá"
                value={form.type}
                onChange={(e) =>
                  updateField(
                    "type",
                    e.target.value === "fixed" ? "fixed" : "percentage"
                  )
                }
                options={[
                  { label: "Phần trăm (%)", value: "percentage" },
                  { label: "Số tiền cố định (VND)", value: "fixed" },
                ]}
              />

              <Input
                label={
                  form.type === "percentage"
                    ? "Giá trị giảm (%)"
                    : "Giá trị giảm (VND)"
                }
                type="number"
                min={1}
                max={form.type === "percentage" ? 100 : undefined}
                step={form.type === "percentage" ? 1 : 1000}
                placeholder={form.type === "percentage" ? "15" : "50000"}
                suffix={form.type === "percentage" ? "%" : "₫"}
                value={form.valueText}
                onChange={(e) => updateField("valueText", e.target.value)}
                hint={
                  form.type === "fixed" && form.valueText.trim()
                    ? `Giảm ${formatVnd(Number(form.valueText) || 0)}`
                    : form.type === "percentage"
                      ? "Từ 1% đến 100%"
                      : undefined
                }
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-[var(--space-4)] sm:grid-cols-2">
              <Input
                label="Đơn tối thiểu (VND)"
                type="number"
                min={0}
                step={1000}
                placeholder="0"
                suffix="₫"
                value={form.minSubtotalText}
                onChange={(e) => updateField("minSubtotalText", e.target.value)}
                hint={
                  Number(form.minSubtotalText || 0) > 0
                    ? `Áp dụng cho đơn từ ${formatVnd(Number(form.minSubtotalText) || 0)}`
                    : "Để 0 nếu áp dụng cho mọi đơn hàng"
                }
              />

              <Input
                label="Giới hạn lượt dùng"
                type="number"
                min={1}
                step={1}
                placeholder="Không giới hạn"
                value={form.usageLimitText}
                onChange={(e) => updateField("usageLimitText", e.target.value)}
                hint="Để trống nếu không giới hạn số lượt"
              />
            </div>
          </div>
        </Card>
      </ResourceForm>

      <ConfirmModal
        open={confirmDeleteOpen}
        title="Xóa mã giảm giá"
        description={`Bạn có chắc muốn xóa mã giảm giá "${form.code}"?`}
        loading={deleteMutation.isPending}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={() => deleteMutation.mutate()}
      />
    </>
  );
}
