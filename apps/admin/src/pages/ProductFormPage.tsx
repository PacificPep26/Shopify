import { useEffect, useState, type KeyboardEvent } from "react";
import { useNavigate, useParams } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Badge,
  Button,
  Card,
  Input,
  ResourceForm,
  Select,
} from "@shoptify/ui";
import { ConfirmModal } from "../components/ConfirmModal";
import { MultiImageUpload } from "../components/ImageUpload";
import { Textarea } from "../components/Textarea";
import { api } from "../lib/api";
import { formatVnd, getErrorMessage, getStatusLabel } from "../lib/format";
import { viResourceFormLabels } from "../lib/ui-labels";
import type { ProductPayload, ProductStatus, ProductVariant } from "../types";

interface VariantDraft {
  localKey: string;
  _id?: string;
  title: string;
  sku: string;
  barcode: string;
  weightText: string;
  allowOversell: boolean;
  priceText: string;
  inventoryQtyText: string;
}

interface ProductDraft {
  title: string;
  description: string;
  priceText: string;
  imagesText: string;
  variants: VariantDraft[];
  status: ProductStatus;
  collectionIds: string[];
  vendor: string;
  productType: string;
  tags: string[];
  handle: string;
  seoTitle: string;
  seoDescription: string;
}

const EMPTY_DRAFT: ProductDraft = {
  title: "",
  description: "",
  priceText: "",
  imagesText: "",
  variants: [],
  status: "draft",
  collectionIds: [],
  vendor: "",
  productType: "",
  tags: [],
  handle: "",
  seoTitle: "",
  seoDescription: "",
};

function slugifyHandle(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function createVariantKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `var-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function toVariantDrafts(
  variants: ProductVariant[] | undefined
): VariantDraft[] {
  if (!Array.isArray(variants)) return [];
  return variants.map((v, idx) => ({
    localKey: v._id || `var-${idx}-${createVariantKey()}`,
    _id: v._id,
    title: v.title ?? "",
    sku: v.sku ?? "",
    barcode: v.barcode ?? "",
    weightText:
      v.weight != null && Number.isFinite(v.weight) ? String(v.weight) : "",
    allowOversell: Boolean(v.allowOversell),
    priceText: v.price != null ? String(v.price) : "",
    inventoryQtyText:
      v.inventoryQty != null && Number.isFinite(v.inventoryQty)
        ? String(v.inventoryQty)
        : "",
  }));
}

export function ProductFormPage() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [form, setForm] = useState<ProductDraft>(EMPTY_DRAFT);
  const [tagInput, setTagInput] = useState("");
  const [initialized, setInitialized] = useState(!isEditing);
  const [dirty, setDirty] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [draftFeedback, setDraftFeedback] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const productQuery = useQuery({
    queryKey: ["product", id],
    queryFn: () => api.getProduct(id!),
    enabled: isEditing,
  });

  const collectionsQuery = useQuery({
    queryKey: ["collections"],
    queryFn: api.getCollections,
  });

  useEffect(() => {
    if (isEditing && productQuery.data && !initialized) {
      const p = productQuery.data;
      setForm({
        title: p.title ?? "",
        description: p.description ?? "",
        priceText: p.price != null ? String(p.price) : "",
        imagesText: (p.images ?? []).join("\n"),
        variants: toVariantDrafts(p.variants),
        status: p.status === "active" ? "active" : "draft",
        collectionIds: (p.collectionIds ?? []).map(String),
        vendor: p.vendor ?? "",
        productType: p.productType ?? "",
        tags: Array.isArray(p.tags) ? p.tags : [],
        handle: p.handle ?? "",
        seoTitle: p.seo?.title ?? "",
        seoDescription: p.seo?.description ?? "",
      });
      setInitialized(true);
    }
  }, [isEditing, productQuery.data, initialized]);

  const saveMutation = useMutation({
    mutationFn: (payload: ProductPayload) =>
      isEditing ? api.updateProduct(id!, payload) : api.createProduct(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      if (id) {
        queryClient.invalidateQueries({ queryKey: ["product", id] });
      }
      navigate("/products", { replace: true });
    },
  });

  const draftMutation = useMutation({
    mutationFn: (payload: ProductPayload) =>
      isEditing ? api.updateProduct(id!, payload) : api.createProduct(payload),
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      setDirty(false);
      setDraftFeedback("Đã lưu bản nháp lên hệ thống.");
      if (!isEditing && saved?._id) {
        navigate(`/products/${saved._id}`, { replace: true });
      }
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => api.deleteProduct(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      navigate("/products", { replace: true });
    },
  });

  const updateField = <K extends keyof ProductDraft>(
    key: K,
    value: ProductDraft[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
    setDraftFeedback(null);
  };

  const handleAddTag = () => {
    const parts = tagInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    setForm((prev) => {
      const next = [...prev.tags];
      for (const part of parts) {
        if (!next.includes(part)) {
          next.push(part);
        }
      }
      return { ...prev, tags: next };
    });
    setTagInput("");
    setDirty(true);
    setDraftFeedback(null);
  };

  const handleTagKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      handleAddTag();
    }
  };

  const handleRemoveTag = (target: string) => {
    setForm((prev) => ({
      ...prev,
      tags: prev.tags.filter((t) => t !== target),
    }));
    setDirty(true);
    setDraftFeedback(null);
  };

  const handleAddVariant = () => {
    setForm((prev) => ({
      ...prev,
      variants: [
        ...prev.variants,
        {
          localKey: createVariantKey(),
          title: "",
          sku: "",
          barcode: "",
          weightText: "",
          allowOversell: false,
          priceText: prev.variants.length === 0 ? prev.priceText : "",
          inventoryQtyText: "",
        },
      ],
    }));
    setDirty(true);
    setDraftFeedback(null);
  };

  const handleUpdateVariant = <K extends keyof VariantDraft>(
    localKey: string,
    field: K,
    value: VariantDraft[K]
  ) => {
    setForm((prev) => ({
      ...prev,
      variants: prev.variants.map((v) =>
        v.localKey === localKey ? { ...v, [field]: value } : v
      ),
    }));
    setDirty(true);
    setDraftFeedback(null);
  };

  const handleRemoveVariant = (localKey: string) => {
    setForm((prev) => {
      const removed = prev.variants.find((v) => v.localKey === localKey);
      const nextVariants = prev.variants.filter((v) => v.localKey !== localKey);
      const nextPriceText =
        nextVariants.length === 0 && !prev.priceText.trim() && removed?.priceText
          ? removed.priceText
          : prev.priceText;
      return {
        ...prev,
        priceText: nextPriceText,
        variants: nextVariants,
      };
    });
    setDirty(true);
    setDraftFeedback(null);
  };

  const toggleCollection = (collectionId: string) => {
    setForm((prev) => {
      const exists = prev.collectionIds.includes(collectionId);
      return {
        ...prev,
        collectionIds: exists
          ? prev.collectionIds.filter((cid) => cid !== collectionId)
          : [...prev.collectionIds, collectionId],
      };
    });
    setDirty(true);
  };

  const buildPayload = (statusOverride?: ProductStatus): ProductPayload => {
    const images = form.imagesText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    const variants: ProductVariant[] = form.variants.map((v) => {
      const parsedVariantPrice = Number(v.priceText || 0);
      const trimmedQty = v.inventoryQtyText.trim();
      const parsedQty = trimmedQty === "" ? null : Math.floor(Number(trimmedQty));
      const trimmedWeight = v.weightText.trim();
      const parsedWeight =
        trimmedWeight === "" ? undefined : Number(trimmedWeight);

      return {
        ...(v._id ? { _id: v._id } : {}),
        title: v.title.trim(),
        sku: v.sku.trim(),
        barcode: v.barcode.trim(),
        ...(parsedWeight !== undefined &&
        Number.isFinite(parsedWeight) &&
        parsedWeight >= 0
          ? { weight: parsedWeight }
          : { weight: null }),
        allowOversell: Boolean(v.allowOversell),
        price:
          Number.isFinite(parsedVariantPrice) && parsedVariantPrice >= 0
            ? parsedVariantPrice
            : 0,
        inventoryQty:
          parsedQty !== null && Number.isFinite(parsedQty) && parsedQty >= 0
            ? parsedQty
            : null,
      };
    });

    const parsedFlatPrice = Number(form.priceText || 0);
    const price =
      variants.length > 0
        ? Math.min(...variants.map((v) => v.price))
        : Number.isFinite(parsedFlatPrice) && parsedFlatPrice >= 0
          ? parsedFlatPrice
          : 0;

    return {
      title: form.title.trim(),
      description: form.description.trim(),
      price,
      images,
      variants,
      handle: form.handle.trim(),
      vendor: form.vendor.trim(),
      productType: form.productType.trim(),
      tags: form.tags,
      seo: {
        title: form.seoTitle.trim(),
        description: form.seoDescription.trim(),
      },
      status: statusOverride ?? form.status,
      collectionIds: form.collectionIds,
    };
  };

  const validateForm = (strict: boolean): string | null => {
    if (!form.title.trim()) {
      return "Vui lòng nhập tên sản phẩm.";
    }
    if (form.variants.length > 0) {
      for (let i = 0; i < form.variants.length; i += 1) {
        const v = form.variants[i];
        const rowNum = i + 1;
        if (strict && !v.title.trim()) {
          return `Vui lòng nhập tên cho biến thể #${rowNum}.`;
        }
        const vPrice = Number(v.priceText);
        if (
          strict &&
          (!v.priceText.trim() || !Number.isFinite(vPrice) || vPrice < 0)
        ) {
          return `Vui lòng nhập giá bán hợp lệ (VND, >= 0) cho biến thể #${rowNum}.`;
        }
        if (v.inventoryQtyText.trim() !== "") {
          const vQty = Number(v.inventoryQtyText.trim());
          if (!Number.isInteger(vQty) || vQty < 0) {
            return `Tồn kho biến thể #${rowNum} phải là số nguyên >= 0 (hoặc để trống nếu không theo dõi).`;
          }
        }
        if (v.weightText.trim() !== "") {
          const vWeight = Number(v.weightText.trim());
          if (!Number.isFinite(vWeight) || vWeight < 0) {
            return `Trọng lượng biến thể #${rowNum} phải là số >= 0.`;
          }
        }
      }
      return null;
    }

    const price = Number(form.priceText);
    if (
      strict &&
      (!form.priceText.trim() || !Number.isFinite(price) || price < 0)
    ) {
      return "Vui lòng nhập giá bán hợp lệ (VND, >= 0).";
    }
    return null;
  };

  const handleSubmit = async () => {
    setValidationError(null);
    const err = validateForm(true);
    if (err) {
      setValidationError(err);
      throw new Error(err);
    }
    await saveMutation.mutateAsync(buildPayload());
  };

  const handleSaveDraft = async () => {
    setValidationError(null);
    if (!form.title.trim()) {
      setDraftFeedback("Đã lưu bản nháp cục bộ trên trình duyệt.");
      return;
    }
    const err = validateForm(false);
    if (err) {
      setValidationError(err);
      return;
    }
    await draftMutation.mutateAsync(buildPayload("draft"));
  };

  if (isEditing && productQuery.isPending) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col gap-[var(--space-4)]"
      >
        <span className="sr-only">Đang tải thông tin sản phẩm...</span>
        <div className="h-12 animate-pulse motion-reduce:animate-none rounded-[var(--radius-md)] bg-[var(--color-surface)]" />
        <div className="h-72 animate-pulse motion-reduce:animate-none rounded-[var(--radius-md)] bg-[var(--color-surface)]" />
      </div>
    );
  }

  if (isEditing && productQuery.isError) {
    return (
      <Card title="Không thể tải sản phẩm">
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-[var(--space-3)] rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_8%,var(--color-surface))] p-[var(--space-4)] text-[length:var(--font-base)] text-[var(--color-danger)]"
        >
          <span>{getErrorMessage(productQuery.error)}</span>
          <div className="flex gap-[var(--space-2)]">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate("/products")}
            >
              Quay lại
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => productQuery.refetch()}
            >
              Thử lại
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  const previewImages = form.imagesText
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  const statusInfo = getStatusLabel(form.status);
  const formError =
    validationError ??
    (saveMutation.error
      ? getErrorMessage(saveMutation.error)
      : draftMutation.error
        ? getErrorMessage(draftMutation.error)
        : deleteMutation.error
          ? getErrorMessage(deleteMutation.error)
          : null);

  const validVariantPrices = form.variants
    .map((v) => Number(v.priceText))
    .filter((n) => Number.isFinite(n) && n >= 0);
  const minVariantPrice =
    validVariantPrices.length > 0 ? Math.min(...validVariantPrices) : 0;

  return (
    <>
      <ResourceForm<ProductDraft>
        title={isEditing ? form.title || "Chỉnh sửa sản phẩm" : "Thêm sản phẩm mới"}
        subtitle="Điền thông tin sản phẩm, biến thể, giá VND, tồn kho và SEO"
        statusBadge={statusInfo}
        dirty={dirty}
        error={formError}
        submitting={saveMutation.isPending}
        savingDraft={draftMutation.isPending}
        submitLabel={isEditing ? "Lưu thay đổi" : "Tạo sản phẩm"}
        draftLabel="Lưu nháp"
        cancelLabel="Hủy"
        deleteLabel="Xóa sản phẩm"
        draftKey={
          isEditing ? `shoptify_draft_product_${id}` : "shoptify_draft_product_new"
        }
        draftValue={form}
        onRestoreDraft={(draft) => {
          setForm({
            ...EMPTY_DRAFT,
            ...draft,
            variants: Array.isArray(draft.variants) ? draft.variants : [],
            tags: Array.isArray(draft.tags) ? draft.tags : [],
          });
          setDirty(true);
          setDraftFeedback("Đã khôi phục bản nháp.");
        }}
        onSubmit={handleSubmit}
        onSaveDraft={handleSaveDraft}
        onCancel={() => navigate("/products")}
        onDelete={isEditing ? () => setConfirmDeleteOpen(true) : undefined}
        labels={viResourceFormLabels}
        aside={
          <>
            <Card title="Trạng thái" padding="md">
              <Select
                label="Trạng thái hiển thị"
                value={form.status}
                onChange={(e) =>
                  updateField(
                    "status",
                    e.target.value === "active" ? "active" : "draft"
                  )
                }
                options={[
                  { label: "Bản nháp", value: "draft" },
                  { label: "Đang bán", value: "active" },
                ]}
              />
            </Card>

            <Card title="Phân loại & Thẻ" padding="md">
              <div className="flex flex-col gap-[var(--space-4)]">
                <Input
                  label="Nhà cung cấp"
                  placeholder="Ví dụ: Local Studio"
                  value={form.vendor}
                  onChange={(e) => updateField("vendor", e.target.value)}
                />

                <Input
                  label="Loại sản phẩm"
                  placeholder="Ví dụ: Áo thun, Phụ kiện"
                  value={form.productType}
                  onChange={(e) => updateField("productType", e.target.value)}
                />

                <div className="flex flex-col gap-[var(--space-2)]">
                  <div className="flex items-end gap-[var(--space-2)]">
                    <div className="min-w-0 flex-1">
                      <Input
                        label="Thẻ sản phẩm"
                        placeholder="Nhập thẻ rồi bấm Thêm..."
                        value={tagInput}
                        onKeyDown={handleTagKeyDown}
                        onChange={(e) => setTagInput(e.target.value)}
                      />
                    </div>
                    <Button
                      variant="secondary"
                      disabled={!tagInput.trim()}
                      onClick={handleAddTag}
                    >
                      Thêm
                    </Button>
                  </div>

                  {form.tags.length > 0 ? (
                    <div className="flex flex-wrap gap-[var(--space-2)] pt-[var(--space-1)]">
                      {form.tags.map((tag) => (
                        <Badge
                          key={tag}
                          tone="info"
                          className="gap-[var(--space-1)]"
                        >
                          <span className="break-all">{tag}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveTag(tag)}
                            aria-label={`Xóa thẻ ${tag}`}
                            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[var(--radius-pill)] text-[var(--color-accent)] hover:bg-[color-mix(in_srgb,var(--color-accent)_18%,transparent)] focus-visible:outline-2 focus-visible:outline-[var(--color-accent)] cursor-pointer md:min-h-5 md:min-w-5"
                          >
                            ×
                          </button>
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                      Có thể nhập nhiều thẻ ngăn cách bởi dấu phẩy.
                    </p>
                  )}
                </div>
              </div>
            </Card>

            <Card title="Bộ sưu tập" padding="md">
              {collectionsQuery.isPending ? (
                <p className="text-[length:var(--font-base)] text-[var(--color-muted)]">
                  Đang tải bộ sưu tập...
                </p>
              ) : collectionsQuery.isError ? (
                <p className="text-[length:var(--font-base)] text-[var(--color-danger)]">
                  Không tải được danh sách bộ sưu tập.
                </p>
              ) : (collectionsQuery.data ?? []).length === 0 ? (
                <p className="text-[length:var(--font-base)] text-[var(--color-muted)]">
                  Chưa có bộ sưu tập nào.
                </p>
              ) : (
                <div className="flex flex-col gap-[var(--space-2)]">
                  {(collectionsQuery.data ?? []).map((collection) => {
                    const checked = form.collectionIds.includes(collection._id);
                    return (
                      <label
                        key={collection._id}
                        className="flex min-h-11 cursor-pointer items-center gap-[var(--space-2)] rounded-[var(--radius-sm)] border border-[var(--color-border)] px-[var(--space-3)] py-[var(--space-2)] hover:bg-[var(--color-bg)] md:min-h-0"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCollection(collection._id)}
                          className="h-4 w-4 accent-[var(--color-primary)]"
                        />
                        <span className="truncate text-[length:var(--font-base)] text-[var(--color-text)]">
                          {collection.title}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </Card>
          </>
        }
      >
        {draftFeedback && (
          <div
            role="status"
            className="rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-success)_10%,var(--color-surface))] px-[var(--space-4)] py-[var(--space-2)] text-[length:var(--font-base)] text-[var(--color-success)]"
          >
            {draftFeedback}
          </div>
        )}

        <Card title="Thông tin cơ bản" padding="md">
          <div className="flex flex-col gap-[var(--space-4)]">
            <Input
              label="Tên sản phẩm"
              placeholder="Ví dụ: Kính râm Aviator Classic"
              value={form.title}
              onChange={(e) => updateField("title", e.target.value)}
              required
            />

            <Textarea
              label="Mô tả sản phẩm"
              placeholder="Mô tả chất liệu, kích thước, phong cách..."
              rows={4}
              value={form.description}
              onChange={(e) => updateField("description", e.target.value)}
            />
          </div>
        </Card>

        <Card
          title="Biến thể & Tồn kho"
          subtitle="Ô tồn kho để trống nghĩa là không theo dõi số lượng"
          padding="md"
          actions={
            <Button
              variant="secondary"
              size="sm"
              onClick={handleAddVariant}
            >
              Thêm biến thể
            </Button>
          }
        >
          {form.variants.length === 0 ? (
            <div className="flex flex-col items-start gap-[var(--space-3)] rounded-[var(--radius-md)] border border-dashed border-[var(--color-border)] bg-[var(--color-bg)] p-[var(--space-4)]">
              <p className="text-[length:var(--font-base)] text-[var(--color-muted)]">
                Chưa có biến thể nào. Thêm biến thể để quản lý tên loại, mã SKU,
                mã vạch, trọng lượng, giá và tồn kho riêng.
              </p>
              <Button variant="secondary" size="sm" onClick={handleAddVariant}>
                Thêm dòng biến thể
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-[var(--space-3)]">
              {form.variants.map((variant, idx) => (
                <div
                  key={variant.localKey}
                  className="flex flex-col gap-[var(--space-3)] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] p-[var(--space-3)]"
                >
                  <div className="flex items-center justify-between gap-[var(--space-2)]">
                    <span className="font-semibold text-[length:var(--font-base)] text-[var(--color-text)]">
                      Biến thể #{idx + 1}
                    </span>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => handleRemoveVariant(variant.localKey)}
                    >
                      Xóa
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 gap-[var(--space-3)] sm:grid-cols-2 lg:grid-cols-3">
                    <Input
                      label="Tên biến thể"
                      placeholder="Ví dụ: Đen / Size M"
                      value={variant.title}
                      onChange={(e) =>
                        handleUpdateVariant(
                          variant.localKey,
                          "title",
                          e.target.value
                        )
                      }
                      required
                    />
                    <Input
                      label="SKU"
                      placeholder="AVI-BLK-M"
                      value={variant.sku}
                      onChange={(e) =>
                        handleUpdateVariant(
                          variant.localKey,
                          "sku",
                          e.target.value
                        )
                      }
                    />
                    <Input
                      label="Mã vạch (Barcode)"
                      placeholder="8934567890123"
                      value={variant.barcode}
                      onChange={(e) =>
                        handleUpdateVariant(
                          variant.localKey,
                          "barcode",
                          e.target.value
                        )
                      }
                    />
                    <Input
                      label="Giá bán (VND)"
                      type="number"
                      min={0}
                      step={1000}
                      placeholder="1290000"
                      suffix="₫"
                      value={variant.priceText}
                      onChange={(e) =>
                        handleUpdateVariant(
                          variant.localKey,
                          "priceText",
                          e.target.value
                        )
                      }
                      required
                    />
                    <Input
                      label="Tồn kho"
                      type="number"
                      min={0}
                      step={1}
                      placeholder="Trống = không theo dõi"
                      value={variant.inventoryQtyText}
                      onChange={(e) =>
                        handleUpdateVariant(
                          variant.localKey,
                          "inventoryQtyText",
                          e.target.value
                        )
                      }
                    />
                    <Input
                      label="Trọng lượng (gram)"
                      type="number"
                      min={0}
                      step="any"
                      suffix="g"
                      placeholder="Ví dụ: 250"
                      value={variant.weightText}
                      onChange={(e) =>
                        handleUpdateVariant(
                          variant.localKey,
                          "weightText",
                          e.target.value
                        )
                      }
                    />
                  </div>

                  <div className="flex min-h-11 items-center justify-between gap-[var(--space-3)] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-[var(--space-3)] py-[var(--space-2)]">
                    <div className="min-w-0">
                      <div className="font-medium text-[length:var(--font-base)] text-[var(--color-text)]">
                        Bán khi hết hàng
                      </div>
                      <div className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                        Cho phép khách tiếp tục đặt mua ngay cả khi tồn kho về 0
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={variant.allowOversell}
                      aria-label={`Bán khi hết hàng cho biến thể ${idx + 1}`}
                      onClick={() =>
                        handleUpdateVariant(
                          variant.localKey,
                          "allowOversell",
                          !variant.allowOversell
                        )
                      }
                      className={`relative inline-flex min-h-11 min-w-14 shrink-0 cursor-pointer items-center rounded-[var(--radius-pill)] p-[var(--space-1)] transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] md:min-h-7 md:min-w-12 ${
                        variant.allowOversell
                          ? "bg-[var(--color-primary)]"
                          : "border border-[var(--color-border)] bg-[var(--color-bg)]"
                      }`}
                    >
                      <span
                        className={`inline-block h-5 w-5 rounded-[var(--radius-pill)] transition-transform motion-reduce:transition-none ${
                          variant.allowOversell
                            ? "translate-x-6 bg-[var(--color-primary-text)] md:translate-x-5"
                            : "translate-x-0 bg-[var(--color-muted)]"
                        }`}
                      />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card title="Giá bán & Hình ảnh" padding="md">
          <div className="flex flex-col gap-[var(--space-4)]">
            {form.variants.length > 0 ? (
              <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] px-[var(--space-3)] py-[var(--space-2)] text-[length:var(--font-base)] text-[var(--color-text)]">
                <span className="text-[var(--color-muted)]">
                  Giá hiển thị của sản phẩm (tự động lấy theo biến thể thấp nhất):{" "}
                </span>
                <span className="font-semibold text-[var(--color-text)]">
                  {formatVnd(minVariantPrice)}
                </span>
              </div>
            ) : (
              <Input
                label="Giá bán (VND)"
                type="number"
                min={0}
                step={1000}
                placeholder="1290000"
                suffix="₫"
                value={form.priceText}
                onChange={(e) => updateField("priceText", e.target.value)}
                hint={
                  form.priceText.trim()
                    ? `Hiển thị: ${formatVnd(Number(form.priceText) || 0)}`
                    : "Nhập giá bằng đồng Việt Nam (VND)"
                }
                required
              />
            )}

            <MultiImageUpload
              urls={previewImages}
              disabled={saveMutation.isPending || draftMutation.isPending}
              onChange={(nextUrls) =>
                updateField("imagesText", nextUrls.join("\n"))
              }
            />

            <Textarea
              label="Hoặc nhập đường dẫn hình ảnh"
              placeholder="https://example.com/anh-san-pham.jpg"
              rows={2}
              value={form.imagesText}
              onChange={(e) => updateField("imagesText", e.target.value)}
              hint="Mỗi dòng một đường dẫn hình ảnh"
            />
          </div>
        </Card>

        <Card
          title="Đường dẫn & Tối ưu tìm kiếm (SEO)"
          subtitle="Tùy chỉnh handle URL, tiêu đề và mô tả hiển thị trên công cụ tìm kiếm"
          padding="md"
        >
          <div className="flex flex-col gap-[var(--space-4)]">
            <div className="flex flex-col gap-[var(--space-2)] sm:flex-row sm:items-end">
              <div className="min-w-0 flex-1">
                <Input
                  label="Handle (đường dẫn sản phẩm)"
                  placeholder="kinh-ram-aviator-classic"
                  value={form.handle}
                  onChange={(e) => updateField("handle", e.target.value)}
                  hint="Chỉ gồm chữ thường không dấu, số và dấu gạch ngang"
                />
              </div>
              <Button
                variant="secondary"
                disabled={!form.title.trim()}
                onClick={() => updateField("handle", slugifyHandle(form.title))}
              >
                Tạo từ tên SP
              </Button>
            </div>

            <Input
              label="Tiêu đề SEO"
              placeholder="Tiêu đề hiển thị trên Google..."
              value={form.seoTitle}
              onChange={(e) => updateField("seoTitle", e.target.value)}
            />

            <Textarea
              label="Mô tả SEO"
              placeholder="Mô tả ngắn gọn về sản phẩm cho công cụ tìm kiếm..."
              rows={3}
              value={form.seoDescription}
              onChange={(e) => updateField("seoDescription", e.target.value)}
            />
          </div>
        </Card>
      </ResourceForm>

      <ConfirmModal
        open={confirmDeleteOpen}
        title="Xóa sản phẩm"
        description={`Bạn có chắc muốn xóa sản phẩm "${form.title}"? Hành động này không thể hoàn tác.`}
        loading={deleteMutation.isPending}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={() => deleteMutation.mutate()}
      />
    </>
  );
}
