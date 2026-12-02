import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Card, Input, ResourceForm } from "@shoptify/ui";
import { api } from "../lib/api";
import { formatVnd, getErrorMessage } from "../lib/format";
import { viResourceFormLabels } from "../lib/ui-labels";
import type { StoreSettings } from "../types";

interface SettingsDraft {
  taxRatePercentText: string;
  taxesIncluded: boolean;
  flatRateText: string;
  freeOverText: string;
}

const DEFAULT_DRAFT: SettingsDraft = {
  taxRatePercentText: "0",
  taxesIncluded: false,
  flatRateText: "0",
  freeOverText: "",
};

function toPercentText(rate: number | undefined): string {
  const safe = typeof rate === "number" && Number.isFinite(rate) ? rate : 0;
  return String(Math.round(safe * 10000) / 100);
}

export function SettingsPage() {
  const queryClient = useQueryClient();

  const [form, setForm] = useState<SettingsDraft>(DEFAULT_DRAFT);
  const [initialized, setInitialized] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const settingsQuery = useQuery({
    queryKey: ["settings"],
    queryFn: api.getSettings,
  });

  useEffect(() => {
    if (settingsQuery.data && !initialized) {
      const s = settingsQuery.data;
      setForm({
        taxRatePercentText: toPercentText(s.taxRate),
        taxesIncluded: Boolean(s.taxesIncluded),
        flatRateText: String(
          typeof s.shipping?.flatRate === "number" &&
            Number.isFinite(s.shipping.flatRate)
            ? s.shipping.flatRate
            : 0
        ),
        freeOverText:
          s.shipping?.freeOver != null && Number.isFinite(s.shipping.freeOver)
            ? String(s.shipping.freeOver)
            : "",
      });
      setInitialized(true);
    }
  }, [settingsQuery.data, initialized]);

  const updateMutation = useMutation({
    mutationFn: (payload: StoreSettings) => api.updateSettings(payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(["settings"], updated);
      setDirty(false);
      setValidationError(null);
      setSavedNotice("Đã lưu cài đặt thuế và vận chuyển.");
    },
  });

  const updateField = <K extends keyof SettingsDraft>(
    key: K,
    value: SettingsDraft[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
    setValidationError(null);
    setSavedNotice(null);
  };

  const validateAndBuild = ():
    | { payload: StoreSettings; error: null }
    | { payload: null; error: string } => {
    const taxPercent = Number(form.taxRatePercentText.trim());
    if (
      form.taxRatePercentText.trim() === "" ||
      !Number.isFinite(taxPercent) ||
      taxPercent < 0 ||
      taxPercent > 100
    ) {
      return {
        payload: null,
        error: "Thuế suất phải nằm trong khoảng từ 0% đến 100%.",
      };
    }

    const flatRate = Number(form.flatRateText.trim());
    if (
      form.flatRateText.trim() === "" ||
      !Number.isFinite(flatRate) ||
      flatRate < 0
    ) {
      return {
        payload: null,
        error: "Phí vận chuyển cố định phải là số không âm.",
      };
    }

    const freeOverTrimmed = form.freeOverText.trim();
    let freeOver: number | null = null;
    if (freeOverTrimmed !== "") {
      const parsedFreeOver = Number(freeOverTrimmed);
      if (!Number.isFinite(parsedFreeOver) || parsedFreeOver < 0) {
        return {
          payload: null,
          error: "Ngưỡng miễn phí vận chuyển phải là số không âm.",
        };
      }
      freeOver = parsedFreeOver;
    }

    return {
      payload: {
        taxRate: taxPercent / 100,
        taxesIncluded: form.taxesIncluded,
        shipping: {
          flatRate,
          freeOver,
        },
      },
      error: null,
    };
  };

  const handleSubmit = async () => {
    setSavedNotice(null);
    const result = validateAndBuild();
    if (result.payload == null) {
      setValidationError(result.error);
      return;
    }
    setValidationError(null);
    await updateMutation.mutateAsync(result.payload);
  };

  if (settingsQuery.isPending) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col gap-[var(--space-4)]"
      >
        <span className="sr-only">Đang tải cài đặt cửa hàng...</span>
        <div className="h-12 animate-pulse motion-reduce:animate-none rounded-[var(--radius-md)] bg-[var(--color-surface)]" />
        <div className="h-72 animate-pulse motion-reduce:animate-none rounded-[var(--radius-md)] bg-[var(--color-surface)]" />
      </div>
    );
  }

  if (settingsQuery.isError) {
    return (
      <Card title="Cài đặt cửa hàng">
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-[var(--space-3)] rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_8%,var(--color-surface))] p-[var(--space-4)] text-[length:var(--font-base)] text-[var(--color-danger)]"
        >
          <span>{getErrorMessage(settingsQuery.error)}</span>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => settingsQuery.refetch()}
          >
            Thử lại
          </Button>
        </div>
      </Card>
    );
  }

  const previewBase = 500000;
  const parsedRate = Number(form.taxRatePercentText);
  const safeRate =
    Number.isFinite(parsedRate) && parsedRate >= 0 && parsedRate <= 100
      ? parsedRate / 100
      : 0;
  const parsedFlat = Number(form.flatRateText);
  const safeFlat =
    Number.isFinite(parsedFlat) && parsedFlat >= 0 ? parsedFlat : 0;
  const parsedFreeOver =
    form.freeOverText.trim() !== "" ? Number(form.freeOverText) : null;
  const safeFreeOver =
    parsedFreeOver != null && Number.isFinite(parsedFreeOver) && parsedFreeOver >= 0
      ? parsedFreeOver
      : null;

  const previewShipping =
    safeFreeOver != null && previewBase >= safeFreeOver ? 0 : safeFlat;
  const previewTax = Math.round(
    form.taxesIncluded
      ? previewBase - previewBase / (1 + safeRate)
      : previewBase * safeRate
  );
  const previewTotal =
    previewBase + previewShipping + (form.taxesIncluded ? 0 : previewTax);

  const errorBanner =
    validationError ||
    (updateMutation.error ? getErrorMessage(updateMutation.error) : null);

  return (
    <ResourceForm<SettingsDraft>
      title="Cài đặt cửa hàng"
      subtitle="Thiết lập thuế giá trị gia tăng và biểu phí vận chuyển mặc định"
      dirty={dirty}
      error={errorBanner}
      submitting={updateMutation.isPending}
      submitLabel="Lưu cài đặt"
      draftLabel="Lưu nháp cục bộ"
      draftKey="shoptify_draft_settings"
      draftValue={form}
      onRestoreDraft={(draft) => {
        setForm(draft);
        setDirty(true);
        setValidationError(null);
      }}
      onSubmit={handleSubmit}
      labels={viResourceFormLabels}
      aside={
        <Card title="Ước tính trên đơn mẫu" padding="md">
          <p className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
            Giả lập đơn hàng có tạm tính sau giảm giá là {formatVnd(previewBase)}:
          </p>
          <dl className="mt-[var(--space-3)] flex flex-col gap-[var(--space-2)] text-[length:var(--font-base)]">
            <div className="flex items-center justify-between gap-[var(--space-2)]">
              <dt className="text-[var(--color-muted)]">Tạm tính</dt>
              <dd className="font-medium text-[var(--color-text)]">
                {formatVnd(previewBase)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-[var(--space-2)]">
              <dt className="text-[var(--color-muted)]">Phí vận chuyển</dt>
              <dd className="font-medium text-[var(--color-text)]">
                {formatVnd(previewShipping)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-[var(--space-2)]">
              <dt className="text-[var(--color-muted)]">
                Thuế ({form.taxesIncluded ? "đã gồm trong giá" : "cộng thêm"})
              </dt>
              <dd className="font-medium text-[var(--color-text)]">
                {formatVnd(previewTax)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-[var(--space-2)] border-t border-[var(--color-border)] pt-[var(--space-2)]">
              <dt className="font-medium text-[var(--color-text)]">
                Tổng cộng
              </dt>
              <dd className="font-semibold text-[var(--color-text)]">
                {formatVnd(previewTotal)}
              </dd>
            </div>
          </dl>
        </Card>
      }
    >
      {savedNotice && (
        <div
          role="status"
          className="rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-success)_10%,var(--color-surface))] px-[var(--space-4)] py-[var(--space-2)] text-[length:var(--font-base)] text-[var(--color-success)]"
        >
          {savedNotice}
        </div>
      )}

      <Card title="Thuế" padding="md">
        <div className="flex flex-col gap-[var(--space-4)]">
          <Input
            label="Thuế suất (%)"
            type="number"
            min={0}
            max={100}
            step="any"
            suffix="%"
            placeholder="Ví dụ: 8 hoặc 10"
            value={form.taxRatePercentText}
            onChange={(e) => updateField("taxRatePercentText", e.target.value)}
            hint="Nhập số từ 0 đến 100 (hệ thống tự quy đổi sang tỷ lệ phần trăm khi lưu)."
          />

          <label className="flex min-h-11 cursor-pointer items-start gap-[var(--space-3)] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] p-[var(--space-3)]">
            <input
              type="checkbox"
              checked={form.taxesIncluded}
              onChange={(e) => updateField("taxesIncluded", e.target.checked)}
              className="mt-[var(--space-1)] h-5 w-5 shrink-0 accent-[var(--color-primary)]"
            />
            <div className="flex flex-col gap-[var(--space-1)]">
              <span className="font-medium text-[length:var(--font-base)] text-[var(--color-text)]">
                Giá sản phẩm đã bao gồm thuế
              </span>
              <span className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                Khi bật, thuế được tách từ giá bán để hiển thị và không cộng thêm
                vào tổng đơn. Khi tắt, thuế được cộng thêm lúc thanh toán.
              </span>
            </div>
          </label>
        </div>
      </Card>

      <Card title="Vận chuyển" padding="md">
        <div className="flex flex-col gap-[var(--space-4)]">
          <Input
            label="Phí vận chuyển cố định"
            type="number"
            min={0}
            step="any"
            suffix="₫"
            placeholder="Ví dụ: 30000"
            value={form.flatRateText}
            onChange={(e) => updateField("flatRateText", e.target.value)}
            hint="Phí vận chuyển mặc định áp dụng cho đơn hàng."
          />

          <Input
            label="Ngưỡng miễn phí vận chuyển"
            type="number"
            min={0}
            step="any"
            suffix="₫"
            placeholder="Để trống nếu không áp dụng miễn phí ship"
            value={form.freeOverText}
            onChange={(e) => updateField("freeOverText", e.target.value)}
            hint="Đơn có giá trị (sau giảm giá) từ mức này trở lên sẽ được miễn phí vận chuyển."
          />
        </div>
      </Card>
    </ResourceForm>
  );
}
