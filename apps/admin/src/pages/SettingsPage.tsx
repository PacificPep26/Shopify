import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Card, Input, ResourceForm } from "@shoptify/ui";
import {
  ShippingZonesEditor,
  createZoneKey,
  type ShippingZoneDraft,
} from "../components/settings/ShippingZonesEditor";
import { StorePasswordCard } from "../components/settings/StorePasswordCard";
import { api } from "../lib/api";
import { formatVnd, getErrorMessage } from "../lib/format";
import { viResourceFormLabels } from "../lib/ui-labels";
import type { ShippingZone, StoreSettings } from "../types";

interface SettingsDraft {
  taxRatePercentText: string;
  taxesIncluded: boolean;
  flatRateText: string;
  perKgText: string;
  includedKgText: string;
  freeOverText: string;
  zones: ShippingZoneDraft[];
  codEnabled: boolean;
  bankTransferEnabled: boolean;
  bankCode: string;
  accountNumber: string;
  accountName: string;
  bankNote: string;
}

const DEFAULT_DRAFT: SettingsDraft = {
  taxRatePercentText: "0",
  taxesIncluded: false,
  flatRateText: "0",
  perKgText: "0",
  includedKgText: "0",
  freeOverText: "",
  zones: [],
  codEnabled: true,
  bankTransferEnabled: false,
  bankCode: "",
  accountNumber: "",
  accountName: "",
  bankNote: "",
};

function toPercentText(rate: number | undefined): string {
  const safe = typeof rate === "number" && Number.isFinite(rate) ? rate : 0;
  return String(Math.round(safe * 10000) / 100);
}

function toNumText(val: number | undefined | null, fallback = "0"): string {
  return typeof val === "number" && Number.isFinite(val)
    ? String(val)
    : fallback;
}

function parseNonNegativeInput(raw: string, emptyValue: number): number {
  const trimmed = raw.trim();
  if (trimmed === "") return emptyValue;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : -1;
}

function toZoneDrafts(zones: ShippingZone[] | undefined): ShippingZoneDraft[] {
  if (!Array.isArray(zones)) return [];
  return zones.map((z) => ({
    localKey: createZoneKey(),
    name: z.name ?? "",
    provinces: Array.isArray(z.provinces) ? z.provinces : [],
    flatRateText: toNumText(z.flatRate, "0"),
    perKgText: toNumText(z.perKg, "0"),
    includedKgText: toNumText(z.includedKg, "0"),
    freeOverText:
      z.freeOver != null && Number.isFinite(z.freeOver)
        ? String(z.freeOver)
        : "",
  }));
}

export function SettingsPage() {
  const queryClient = useQueryClient();

  const [form, setForm] = useState<SettingsDraft>(DEFAULT_DRAFT);
  const [initialized, setInitialized] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [qrLoadError, setQrLoadError] = useState(false);

  const settingsQuery = useQuery({
    queryKey: ["settings"],
    queryFn: api.getSettings,
  });

  useEffect(() => {
    if (settingsQuery.data && !initialized) {
      const s = settingsQuery.data;
      const bt = s.payments?.bankTransfer;
      setForm({
        taxRatePercentText: toPercentText(s.taxRate),
        taxesIncluded: Boolean(s.taxesIncluded),
        flatRateText: toNumText(s.shipping?.flatRate, "0"),
        perKgText: toNumText(s.shipping?.perKg, "0"),
        includedKgText: toNumText(s.shipping?.includedKg, "0"),
        freeOverText:
          s.shipping?.freeOver != null && Number.isFinite(s.shipping.freeOver)
            ? String(s.shipping.freeOver)
            : "",
        zones: toZoneDrafts(s.shipping?.zones),
        codEnabled: s.payments?.cod?.enabled !== false,
        bankTransferEnabled: Boolean(bt?.enabled),
        bankCode: bt?.bankCode ?? "",
        accountNumber: bt?.accountNumber ?? "",
        accountName: bt?.accountName ?? "",
        bankNote: bt?.note ?? "",
      });
      setInitialized(true);
    }
  }, [settingsQuery.data, initialized]);

  const updateMutation = useMutation({
    mutationFn: (payload: StoreSettings) => api.updateSettings(payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(["settings"], updated);
      setDirty(false);
      setSavedNotice("Đã lưu cài đặt thuế, vận chuyển và thanh toán.");
    },
  });

  const updateField = <K extends keyof SettingsDraft>(
    key: K,
    value: SettingsDraft[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
    setSavedNotice(null);
    if (
      key === "bankCode" ||
      key === "accountNumber" ||
      key === "accountName"
    ) {
      setQrLoadError(false);
    }
  };

  const buildPayload = (): StoreSettings => {
    const taxPercent = parseNonNegativeInput(form.taxRatePercentText, 0);
    const flatRate = parseNonNegativeInput(form.flatRateText, 0);
    const perKg = parseNonNegativeInput(form.perKgText, 0);
    const includedKg = parseNonNegativeInput(form.includedKgText, 0);
    const freeOver =
      form.freeOverText.trim() === ""
        ? null
        : parseNonNegativeInput(form.freeOverText, -1);

    const zones: ShippingZone[] = form.zones.map((z) => ({
      name: z.name.trim(),
      provinces: z.provinces,
      flatRate: parseNonNegativeInput(z.flatRateText, 0),
      perKg: parseNonNegativeInput(z.perKgText, 0),
      includedKg: parseNonNegativeInput(z.includedKgText, 0),
      freeOver:
        z.freeOverText.trim() === ""
          ? null
          : parseNonNegativeInput(z.freeOverText, -1),
    }));

    return {
      taxRate: taxPercent / 100,
      taxesIncluded: form.taxesIncluded,
      shipping: {
        flatRate,
        perKg,
        includedKg,
        freeOver,
        zones,
      },
      payments: {
        cod: { enabled: form.codEnabled },
        bankTransfer: {
          enabled: form.bankTransferEnabled,
          bankCode: form.bankCode.trim(),
          accountNumber: form.accountNumber.trim(),
          accountName: form.accountName.trim(),
          note: form.bankNote,
        },
      },
    };
  };

  const handleSubmit = async () => {
    setSavedNotice(null);
    await updateMutation.mutateAsync(buildPayload());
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
  const previewWeightKg = 2;
  const parsedRate = Number(form.taxRatePercentText);
  const safeRate =
    Number.isFinite(parsedRate) && parsedRate >= 0 && parsedRate <= 100
      ? parsedRate / 100
      : 0;
  const parsedFlat = Number(form.flatRateText);
  const safeFlat =
    Number.isFinite(parsedFlat) && parsedFlat >= 0 ? parsedFlat : 0;
  const parsedPerKg = Number(form.perKgText);
  const safePerKg =
    Number.isFinite(parsedPerKg) && parsedPerKg >= 0 ? parsedPerKg : 0;
  const parsedIncludedKg = Number(form.includedKgText);
  const safeIncludedKg =
    Number.isFinite(parsedIncludedKg) && parsedIncludedKg >= 0
      ? parsedIncludedKg
      : 0;
  const parsedFreeOver =
    form.freeOverText.trim() !== "" ? Number(form.freeOverText) : null;
  const safeFreeOver =
    parsedFreeOver != null &&
    Number.isFinite(parsedFreeOver) &&
    parsedFreeOver >= 0
      ? parsedFreeOver
      : null;

  const extraKg = Math.max(0, Math.ceil(previewWeightKg - safeIncludedKg));
  const previewShipping =
    safeFreeOver != null && previewBase >= safeFreeOver
      ? 0
      : safeFlat + safePerKg * extraKg;
  const previewTax = Math.round(
    form.taxesIncluded
      ? previewBase - previewBase / (1 + safeRate)
      : previewBase * safeRate
  );
  const previewTotal =
    previewBase + previewShipping + (form.taxesIncluded ? 0 : previewTax);

  const trimmedBankCode = form.bankCode.trim();
  const trimmedAccountNo = form.accountNumber.trim();
  const trimmedAccountName = form.accountName.trim();
  const qrUrl =
    trimmedBankCode && trimmedAccountNo
      ? `https://img.vietqr.io/image/${encodeURIComponent(trimmedBankCode)}-${encodeURIComponent(trimmedAccountNo)}-compact2.png?amount=100000&addInfo=DH1001&accountName=${encodeURIComponent(trimmedAccountName)}`
      : "";

  const errorBanner = updateMutation.error
    ? getErrorMessage(updateMutation.error)
    : null;

  return (
    <div className="flex flex-col gap-[var(--space-6)]">
      <ResourceForm<SettingsDraft>
        title="Cài đặt cửa hàng"
        subtitle="Thiết lập thuế, vận chuyển theo khu vực và phương thức thanh toán"
        dirty={dirty}
        error={errorBanner}
        submitting={updateMutation.isPending}
        submitLabel="Lưu cài đặt"
        draftLabel="Lưu nháp cục bộ"
        draftKey="shoptify_draft_settings_v6"
        draftValue={form}
        onRestoreDraft={(draft) => {
          setForm({
            ...DEFAULT_DRAFT,
            ...draft,
            zones: Array.isArray(draft.zones) ? draft.zones : [],
          });
          setDirty(true);
        }}
        onSubmit={handleSubmit}
        labels={viResourceFormLabels}
        aside={
          <Card title="Ước tính trên đơn mẫu" padding="md">
            <p className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
              Giả lập đơn hàng có tạm tính {formatVnd(previewBase)} và tổng
              trọng lượng {previewWeightKg} kg (theo phí mặc định):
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
              onChange={(e) =>
                updateField("taxRatePercentText", e.target.value)
              }
              hint="Nhập số từ 0 đến 100 (hệ thống tự quy đổi sang tỷ lệ 0..1 khi lưu)."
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
                  Khi bật, thuế được tách từ giá bán để hiển thị và không cộng
                  thêm vào tổng đơn. Khi tắt, thuế được cộng thêm lúc thanh toán.
                </span>
              </div>
            </label>
          </div>
        </Card>

        <Card
          title="Vận chuyển"
          subtitle="Phí ship = phí cố định + phí mỗi kg × làm tròn lên(max(0, cân nặng - số kg đã gồm))"
          padding="md"
        >
          <div className="flex flex-col gap-[var(--space-4)]">
            <div className="grid grid-cols-1 gap-[var(--space-4)] sm:grid-cols-2">
              <Input
                label="Phí cố định mặc định"
                type="number"
                min={0}
                step="any"
                suffix="₫"
                placeholder="Ví dụ: 30000"
                value={form.flatRateText}
                onChange={(e) => updateField("flatRateText", e.target.value)}
                hint="Áp dụng khi không khai báo khu vực giao hàng."
              />

              <Input
                label="Phí mỗi kg thêm (mặc định)"
                type="number"
                min={0}
                step="any"
                suffix="₫/kg"
                placeholder="Ví dụ: 5000"
                value={form.perKgText}
                onChange={(e) => updateField("perKgText", e.target.value)}
                hint="Tính thêm cho mỗi kg vượt quá số kg đã gồm."
              />

              <Input
                label="Số kg đã gồm (mặc định)"
                type="number"
                min={0}
                step="any"
                suffix="kg"
                placeholder="Ví dụ: 1"
                value={form.includedKgText}
                onChange={(e) => updateField("includedKgText", e.target.value)}
                hint="Khối lượng được miễn phụ phí cân nặng."
              />

              <Input
                label="Ngưỡng miễn phí vận chuyển (mặc định)"
                type="number"
                min={0}
                step="any"
                suffix="₫"
                placeholder="Để trống nếu không áp dụng"
                value={form.freeOverText}
                onChange={(e) => updateField("freeOverText", e.target.value)}
                hint="Miễn phí ship khi tạm tính sau giảm giá đạt ngưỡng này."
              />
            </div>

            <ShippingZonesEditor
              zones={form.zones}
              disabled={updateMutation.isPending}
              onChange={(nextZones) => updateField("zones", nextZones)}
            />
          </div>
        </Card>

        <Card
          title="Thanh toán"
          subtitle="Cần bật ít nhất một phương thức thanh toán cho cửa hàng"
          padding="md"
        >
          <div className="flex flex-col gap-[var(--space-4)]">
            <label className="flex min-h-11 cursor-pointer items-start gap-[var(--space-3)] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] p-[var(--space-3)]">
              <input
                type="checkbox"
                checked={form.codEnabled}
                onChange={(e) => updateField("codEnabled", e.target.checked)}
                className="mt-[var(--space-1)] h-5 w-5 shrink-0 accent-[var(--color-primary)]"
              />
              <div className="flex flex-col gap-[var(--space-1)]">
                <span className="font-medium text-[length:var(--font-base)] text-[var(--color-text)]">
                  Thanh toán khi nhận hàng (COD)
                </span>
                <span className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                  Khách hàng thanh toán tiền mặt cho đơn vị giao hàng khi nhận
                  hàng.
                </span>
              </div>
            </label>

            <div className="flex flex-col gap-[var(--space-4)] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] p-[var(--space-3)]">
              <label className="flex min-h-11 cursor-pointer items-start gap-[var(--space-3)]">
                <input
                  type="checkbox"
                  checked={form.bankTransferEnabled}
                  onChange={(e) =>
                    updateField("bankTransferEnabled", e.target.checked)
                  }
                  className="mt-[var(--space-1)] h-5 w-5 shrink-0 accent-[var(--color-primary)]"
                />
                <div className="flex flex-col gap-[var(--space-1)]">
                  <span className="font-medium text-[length:var(--font-base)] text-[var(--color-text)]">
                    Chuyển khoản ngân hàng (VietQR)
                  </span>
                  <span className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                    Hiển thị thông tin tài khoản và mã QR tự động kèm mã đơn
                    hàng để khách chuyển khoản.
                  </span>
                </div>
              </label>

              {form.bankTransferEnabled && (
                <div className="flex flex-col gap-[var(--space-4)] border-t border-[var(--color-border)] pt-[var(--space-3)]">
                  <div className="grid grid-cols-1 gap-[var(--space-4)] sm:grid-cols-2">
                    <Input
                      label="Mã ngân hàng"
                      placeholder="VCB"
                      value={form.bankCode}
                      onChange={(e) => updateField("bankCode", e.target.value)}
                      hint="Mã ngân hàng theo VietQR, ví dụ VCB, TCB, MB"
                    />
                    <Input
                      label="Số tài khoản"
                      placeholder="0123456789"
                      value={form.accountNumber}
                      onChange={(e) =>
                        updateField("accountNumber", e.target.value)
                      }
                      hint="Gồm 6-20 chữ số"
                    />
                    <Input
                      label="Tên chủ tài khoản"
                      placeholder="NGUYEN VAN A"
                      value={form.accountName}
                      onChange={(e) =>
                        updateField("accountName", e.target.value)
                      }
                    />
                    <Input
                      label="Ghi chú chuyển khoản"
                      placeholder="Ví dụ: Vui lòng giữ nguyên nội dung chuyển khoản"
                      value={form.bankNote}
                      onChange={(e) => updateField("bankNote", e.target.value)}
                    />
                  </div>

                  {qrUrl && (
                    <div className="flex flex-col items-start gap-[var(--space-3)] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-[var(--space-4)] sm:flex-row sm:items-center">
                      <img
                        src={qrUrl}
                        alt="Xem trước mã QR VietQR"
                        onError={() => setQrLoadError(true)}
                        onLoad={() => setQrLoadError(false)}
                        className="h-44 w-44 shrink-0 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] object-contain"
                      />
                      <div className="min-w-0 flex-1 space-y-[var(--space-1)] text-[length:var(--font-base)]">
                        <div className="font-semibold text-[var(--color-text)]">
                          Xem trước mã QR VietQR
                        </div>
                        <p className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                          Mẫu minh họa: {formatVnd(100000)} — Nội dung:{" "}
                          <strong>DH1001</strong>
                        </p>
                        <p className="break-all text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                          {qrUrl}
                        </p>
                        {qrLoadError && (
                          <p className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-warning)]">
                            Không tải được ảnh xem trước từ VietQR — kiểm tra
                            lại mã ngân hàng, số tài khoản hoặc kết nối mạng.
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </Card>
      </ResourceForm>

      <StorePasswordCard />
    </div>
  );
}
