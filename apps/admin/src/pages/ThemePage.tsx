import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Button,
  Card,
  Input,
  ResourceForm,
  tokensToCssVariables,
  type ThemeTokensInput,
} from "@shoptify/ui";
import { SingleImageUpload } from "../components/ImageUpload";
import { Textarea } from "../components/Textarea";
import { api } from "../lib/api";
import { getErrorMessage } from "../lib/format";
import { viResourceFormLabels } from "../lib/ui-labels";
import type { StoreTheme } from "../types";

interface ThemeDraft {
  heroTitle: string;
  heroSubtitle: string;
  heroImage: string;
  primaryColor: string;
}

function normalizeCssColorToHex(value: string): string {
  const trimmed = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed;
  }
  const rgbMatch = trimmed.match(
    /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i
  );
  if (rgbMatch) {
    const hex = [rgbMatch[1], rgbMatch[2], rgbMatch[3]]
      .map((part) => Math.max(0, Math.min(255, Number(part))).toString(16).padStart(2, "0"))
      .join("");
    return `#${hex}`;
  }
  return "";
}

function readTokenPrimary(tokens: Record<string, unknown> | undefined): string {
  if (!tokens) return "";
  const colorGroup = tokens.color as Record<string, unknown> | undefined;
  if (colorGroup && typeof colorGroup.primary === "string") {
    return colorGroup.primary;
  }
  if (typeof tokens["color.primary"] === "string") {
    return tokens["color.primary"];
  }
  if (typeof tokens["--color-primary"] === "string") {
    return tokens["--color-primary"];
  }
  return "";
}

export function ThemePage() {
  const queryClient = useQueryClient();

  const [defaultPrimaryHex, setDefaultPrimaryHex] = useState("");
  const [form, setForm] = useState<ThemeDraft>({
    heroTitle: "",
    heroSubtitle: "",
    heroImage: "",
    primaryColor: "",
  });
  const [initialized, setInitialized] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    const computed = getComputedStyle(document.documentElement).getPropertyValue(
      "--color-primary"
    );
    setDefaultPrimaryHex(normalizeCssColorToHex(computed));
  }, []);

  const themeQuery = useQuery({
    queryKey: ["theme"],
    queryFn: api.getTheme,
  });

  useEffect(() => {
    if (themeQuery.data && !initialized) {
      const data = themeQuery.data;
      setForm({
        heroTitle: data.hero?.title ?? "",
        heroSubtitle: data.hero?.subtitle ?? "",
        heroImage: data.hero?.image ?? "",
        primaryColor: readTokenPrimary(data.tokens),
      });
      setInitialized(true);
    }
  }, [themeQuery.data, initialized]);

  const updateMutation = useMutation({
    mutationFn: (payload: StoreTheme) => api.updateTheme(payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(["theme"], updated);
      setDirty(false);
      setSavedNotice("Đã lưu cấu hình giao diện cửa hàng.");
    },
  });

  const updateField = <K extends keyof ThemeDraft>(
    key: K,
    value: ThemeDraft[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
    setSavedNotice(null);
  };

  const buildPayload = (): StoreTheme => {
    const existingTokens = { ...(themeQuery.data?.tokens ?? {}) };
    const existingColor =
      typeof existingTokens.color === "object" && existingTokens.color !== null
        ? { ...(existingTokens.color as Record<string, unknown>) }
        : {};

    delete existingTokens["color.primary"];
    delete existingTokens["--color-primary"];

    if (form.primaryColor.trim()) {
      existingColor.primary = form.primaryColor.trim();
      existingTokens.color = existingColor;
    } else {
      delete existingColor.primary;
      if (Object.keys(existingColor).length > 0) {
        existingTokens.color = existingColor;
      } else {
        delete existingTokens.color;
      }
    }

    return {
      tokens: existingTokens,
      hero: {
        title: form.heroTitle.trim(),
        subtitle: form.heroSubtitle.trim(),
        image: form.heroImage.trim(),
      },
    };
  };

  const handleSubmit = async () => {
    setSavedNotice(null);
    await updateMutation.mutateAsync(buildPayload());
  };

  const previewStyle = useMemo(() => {
    const tokenInput: ThemeTokensInput = {};
    if (form.primaryColor.trim()) {
      tokenInput.color = { primary: form.primaryColor.trim() };
    }
    return tokensToCssVariables(tokenInput) as CSSProperties;
  }, [form.primaryColor]);

  if (themeQuery.isPending) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col gap-[var(--space-4)]"
      >
        <span className="sr-only">Đang tải cấu hình giao diện...</span>
        <div className="h-12 animate-pulse motion-reduce:animate-none rounded-[var(--radius-md)] bg-[var(--color-surface)]" />
        <div className="h-72 animate-pulse motion-reduce:animate-none rounded-[var(--radius-md)] bg-[var(--color-surface)]" />
      </div>
    );
  }

  if (themeQuery.isError) {
    return (
      <Card title="Giao diện cửa hàng">
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-[var(--space-3)] rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_8%,var(--color-surface))] p-[var(--space-4)] text-[length:var(--font-base)] text-[var(--color-danger)]"
        >
          <span>{getErrorMessage(themeQuery.error)}</span>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => themeQuery.refetch()}
          >
            Thử lại
          </Button>
        </div>
      </Card>
    );
  }

  const colorPickerValue =
    normalizeCssColorToHex(form.primaryColor) || defaultPrimaryHex;

  return (
    <ResourceForm<ThemeDraft>
      title="Tùy chỉnh giao diện"
      subtitle="Cập nhật phần mở đầu (Hero) và màu chính hiển thị trên cửa hàng"
      dirty={dirty}
      error={
        updateMutation.error ? getErrorMessage(updateMutation.error) : null
      }
      submitting={updateMutation.isPending}
      submitLabel="Lưu giao diện"
      draftLabel="Lưu nháp cục bộ"
      draftKey="shoptify_draft_theme"
      draftValue={form}
      onRestoreDraft={(draft) => {
        setForm(draft);
        setDirty(true);
      }}
      onSubmit={handleSubmit}
      labels={viResourceFormLabels}
      aside={
        <Card title="Xem trước cửa hàng" padding="md">
          <div
            style={previewStyle}
            className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]"
          >
            {form.heroImage.trim() ? (
              <img
                src={form.heroImage.trim()}
                alt="Ảnh bìa cửa hàng"
                className="h-36 w-full object-cover"
              />
            ) : (
              <div className="flex h-36 w-full items-center justify-center bg-[var(--color-bg)] text-[length:var(--font-base)] text-[var(--color-muted)]">
                Chưa có ảnh bìa
              </div>
            )}
            <div className="p-[var(--space-4)]">
              <h3 className="font-semibold text-[length:var(--font-title)] text-[var(--color-text)]">
                {form.heroTitle.trim() || "Tiêu đề cửa hàng"}
              </h3>
              <p className="mt-[var(--space-1)] text-[length:var(--font-base)] text-[var(--color-muted)]">
                {form.heroSubtitle.trim() || "Mô tả ngắn giới thiệu bộ sưu tập"}
              </p>
              <div className="mt-[var(--space-3)]">
                <span className="inline-flex items-center rounded-[var(--radius-sm)] bg-[var(--color-primary)] px-[var(--space-4)] py-[var(--space-2)] font-medium text-[length:var(--font-base)] text-[var(--color-primary-text)]">
                  Khám phá ngay
                </span>
              </div>
            </div>
          </div>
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

      <Card title="Nội dung phần mở đầu (Hero)" padding="md">
        <div className="flex flex-col gap-[var(--space-4)]">
          <Input
            label="Tiêu đề chính"
            placeholder="Ví dụ: Bộ sưu tập mắt kính mới"
            value={form.heroTitle}
            onChange={(e) => updateField("heroTitle", e.target.value)}
          />

          <Textarea
            label="Mô tả phụ"
            placeholder="Thiết kế hiện đại, dễ phối đồ"
            rows={3}
            value={form.heroSubtitle}
            onChange={(e) => updateField("heroSubtitle", e.target.value)}
          />

          <SingleImageUpload
            label="Ảnh bìa đầu trang"
            url={form.heroImage}
            onChange={(nextUrl) => updateField("heroImage", nextUrl)}
            urlPlaceholder="https://images.unsplash.com/..."
            previewAlt="Ảnh bìa cửa hàng"
            disabled={updateMutation.isPending}
          />
        </div>
      </Card>

      <Card title="Màu sắc thương hiệu" padding="md">
        <div className="flex flex-col gap-[var(--space-3)]">
          <label
            htmlFor="primary-color-picker"
            className="font-medium text-[length:var(--font-base)] text-[var(--color-text)]"
          >
            Màu chính (--color-primary)
          </label>
          <div className="flex flex-wrap items-center gap-[var(--space-3)]">
            <input
              id="primary-color-picker"
              type="color"
              value={colorPickerValue}
              onChange={(e) => updateField("primaryColor", e.target.value)}
              aria-label="Chọn màu chính"
              className="h-11 w-16 cursor-pointer rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] p-[var(--space-1)]"
            />
            <div className="min-w-0 flex-1">
              <Input
                aria-label="Mã màu chính"
                placeholder="Để trống để dùng màu mặc định của hệ thống"
                value={form.primaryColor}
                onChange={(e) => updateField("primaryColor", e.target.value)}
              />
            </div>
            {form.primaryColor.trim() && (
              <Button
                variant="secondary"
                onClick={() => updateField("primaryColor", "")}
              >
                Mặc định
              </Button>
            )}
          </div>
          <p className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
            Màu này sẽ ghi đè token màu chính trên storefront mà không ảnh hưởng đến bố cục thành phần.
          </p>
        </div>
      </Card>
    </ResourceForm>
  );
}
