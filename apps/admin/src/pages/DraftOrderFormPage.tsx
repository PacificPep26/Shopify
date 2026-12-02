import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  ResourceForm,
  Select,
} from "@shoptify/ui";
import { ConfirmModal } from "../components/ConfirmModal";
import { Textarea } from "../components/Textarea";
import { ApiError, api } from "../lib/api";
import {
  formatOrderCode,
  formatVnd,
  getDraftOrderStatusLabel,
  getErrorMessage,
} from "../lib/format";
import { viResourceFormLabels } from "../lib/ui-labels";
import type {
  DraftOrder,
  DraftOrderPayload,
  Product,
  ProductVariant,
} from "../types";

interface DraftItemRow {
  localKey: string;
  productId: string;
  variantId: string;
  qtyText: string;
  priceText: string;
}

interface DraftOrderFormState {
  items: DraftItemRow[];
  customerName: string;
  customerEmail: string;
  customerAddress: string;
  note: string;
  discountCode: string;
}

const EMPTY_FORM: DraftOrderFormState = {
  items: [],
  customerName: "",
  customerEmail: "",
  customerAddress: "",
  note: "",
  discountCode: "",
};

function createRowKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `row-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function toFormState(draft: DraftOrder): DraftOrderFormState {
  return {
    items: (draft.items ?? []).map((it, idx) => ({
      localKey: it._id || `row-${idx}-${createRowKey()}`,
      productId: it.productId ? String(it.productId) : "",
      variantId: it.variantId ? String(it.variantId) : "",
      qtyText: it.qty != null ? String(it.qty) : "1",
      priceText:
        typeof it.price === "number" && Number.isFinite(it.price)
          ? String(it.price)
          : "",
    })),
    customerName: draft.customer?.name ?? "",
    customerEmail: draft.customer?.email ?? "",
    customerAddress: draft.customer?.address ?? "",
    note: draft.note ?? "",
    discountCode: draft.discountCode ?? "",
  };
}

export function DraftOrderFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [createdDraftId, setCreatedDraftId] = useState<string | null>(null);
  const activeId = id ?? createdDraftId ?? undefined;
  const isEditing = Boolean(activeId);

  const [form, setForm] = useState<DraftOrderFormState>(EMPTY_FORM);
  const [initialized, setInitialized] = useState(!id);
  const [dirty, setDirty] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [completingMode, setCompletingMode] = useState<
    "unpaid" | "paid" | null
  >(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const draftQuery = useQuery({
    queryKey: ["draft-order", activeId],
    queryFn: () => api.getDraftOrder(activeId!),
    enabled: Boolean(activeId),
  });

  const productsQuery = useQuery({
    queryKey: ["products"],
    queryFn: api.getProducts,
  });

  const discountsQuery = useQuery({
    queryKey: ["discounts"],
    queryFn: api.getDiscounts,
  });

  useEffect(() => {
    if (id) {
      setCreatedDraftId(null);
      setInitialized(false);
    }
  }, [id]);

  useEffect(() => {
    if (activeId && draftQuery.data && !initialized) {
      setForm(toFormState(draftQuery.data));
      setInitialized(true);
    }
  }, [activeId, draftQuery.data, initialized]);

  const products = productsQuery.data ?? [];
  const activeProducts = useMemo(
    () => products.filter((p) => p.status === "active"),
    [products]
  );

  const productMap = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of products) {
      map.set(String(p._id), p);
    }
    return map;
  }, [products]);

  const draftStatus = draftQuery.data?.status ?? "open";
  const isOpenDraft = !activeId || draftStatus === "open";

  const saveMutation = useMutation({
    mutationFn: (payload: DraftOrderPayload) =>
      activeId
        ? api.updateDraftOrder(activeId, payload)
        : api.createDraftOrder(payload),
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ["draft-orders"] });
      if (saved?._id) {
        queryClient.setQueryData(["draft-order", saved._id], saved);
        if (!id) {
          setCreatedDraftId(saved._id);
        }
      }
      setDirty(false);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => api.deleteDraftOrder(activeId!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["draft-orders"] });
      navigate("/draft-orders", { replace: true });
    },
  });

  const updateField = <K extends keyof DraftOrderFormState>(
    key: K,
    value: DraftOrderFormState[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
    setValidationError(null);
    setActionError(null);
    setSavedNotice(null);
  };

  const handleAddItem = () => {
    const defaultProduct = activeProducts[0] ?? products[0];
    const defaultVariant = defaultProduct?.variants?.[0];
    setForm((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          localKey: createRowKey(),
          productId: defaultProduct ? String(defaultProduct._id) : "",
          variantId: defaultVariant?._id ? String(defaultVariant._id) : "",
          qtyText: "1",
          priceText: "",
        },
      ],
    }));
    setDirty(true);
    setValidationError(null);
    setActionError(null);
    setSavedNotice(null);
  };

  const handleProductChange = (localKey: string, nextProductId: string) => {
    const selectedProduct = productMap.get(nextProductId);
    const firstVariant = selectedProduct?.variants?.[0];
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((row) =>
        row.localKey === localKey
          ? {
              ...row,
              productId: nextProductId,
              variantId: firstVariant?._id ? String(firstVariant._id) : "",
            }
          : row
      ),
    }));
    setDirty(true);
    setValidationError(null);
    setActionError(null);
    setSavedNotice(null);
  };

  const handleUpdateRow = (
    localKey: string,
    field: "variantId" | "qtyText" | "priceText",
    value: string
  ) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((row) =>
        row.localKey === localKey ? { ...row, [field]: value } : row
      ),
    }));
    setDirty(true);
    setValidationError(null);
    setActionError(null);
    setSavedNotice(null);
  };

  const handleRemoveRow = (localKey: string) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.filter((row) => row.localKey !== localKey),
    }));
    setDirty(true);
    setValidationError(null);
    setActionError(null);
    setSavedNotice(null);
  };

  const validateForm = (forComplete: boolean): string | null => {
    if (form.items.length === 0) {
      return "Vui lòng thêm ít nhất một sản phẩm vào đơn nháp.";
    }

    for (let i = 0; i < form.items.length; i += 1) {
      const row = form.items[i];
      const rowNum = i + 1;
      if (!row.productId) {
        return `Vui lòng chọn sản phẩm ở dòng #${rowNum}.`;
      }
      const product = productMap.get(row.productId);
      if (forComplete && product && product.status !== "active") {
        return `Sản phẩm "${product.title}" đang ở trạng thái bản nháp, cần chuyển sang Đang bán trước khi tạo đơn.`;
      }
      const variants = product?.variants ?? [];
      if (variants.length > 0 && !row.variantId) {
        return `Vui lòng chọn biến thể cho sản phẩm ở dòng #${rowNum}.`;
      }
      const qty = Number(row.qtyText);
      if (!row.qtyText.trim() || !Number.isInteger(qty) || qty < 1 || qty > 99) {
        return `Số lượng ở dòng #${rowNum} phải là số nguyên từ 1 đến 99.`;
      }
      if (row.priceText.trim() !== "") {
        const customPrice = Number(row.priceText.trim());
        if (!Number.isFinite(customPrice) || customPrice < 0) {
          return `Giá riêng ở dòng #${rowNum} phải là số >= 0.`;
        }
      }
    }

    const email = form.customerEmail.trim();
    if (email && !/^\S+@\S+\.\S+$/.test(email)) {
      return "Email khách hàng không đúng định dạng.";
    }

    return null;
  };

  const buildPayload = (): DraftOrderPayload => {
    const items = form.items.map((row) => {
      const qty = Math.max(1, Math.min(99, Math.floor(Number(row.qtyText)) || 1));
      const trimmedPrice = row.priceText.trim();
      const parsedPrice = trimmedPrice !== "" ? Number(trimmedPrice) : undefined;
      return {
        productId: row.productId,
        ...(row.variantId ? { variantId: row.variantId } : {}),
        qty,
        ...(parsedPrice !== undefined && Number.isFinite(parsedPrice) && parsedPrice >= 0
          ? { price: parsedPrice }
          : {}),
      };
    });

    const customerName = form.customerName.trim();
    const customerEmail = form.customerEmail.trim();
    const customerAddress = form.customerAddress.trim();
    const customer =
      customerName || customerEmail || customerAddress
        ? {
            ...(customerName ? { name: customerName } : {}),
            ...(customerEmail ? { email: customerEmail } : {}),
            ...(customerAddress ? { address: customerAddress } : {}),
          }
        : {};

    return {
      items,
      customer,
      note: form.note.trim(),
      discountCode: form.discountCode.trim().toUpperCase(),
    };
  };

  const handleSaveDraftSubmit = async () => {
    setValidationError(null);
    setActionError(null);
    setSavedNotice(null);

    const err = validateForm(false);
    if (err) {
      setValidationError(err);
      throw new Error(err);
    }

    const saved = await saveMutation.mutateAsync(buildPayload());
    setSavedNotice("Đã lưu đơn hàng nháp.");
    if (!id && saved?._id) {
      navigate(`/draft-orders/${saved._id}`, { replace: true });
    }
  };

  const handleCompleteOrder = async (paid: boolean) => {
    setValidationError(null);
    setActionError(null);
    setSavedNotice(null);

    const err = validateForm(true);
    if (err) {
      setValidationError(err);
      return;
    }

    setCompletingMode(paid ? "paid" : "unpaid");
    try {
      const payload = buildPayload();
      let draftId = activeId;
      if (!draftId) {
        const created = await api.createDraftOrder(payload);
        draftId = created._id;
        setCreatedDraftId(draftId);
        queryClient.invalidateQueries({ queryKey: ["draft-orders"] });
        queryClient.setQueryData(["draft-order", draftId], created);
      } else if (dirty) {
        const updated = await api.updateDraftOrder(draftId, payload);
        queryClient.setQueryData(["draft-order", draftId], updated);
        queryClient.invalidateQueries({ queryKey: ["draft-orders"] });
      }
      setDirty(false);

      const order = await api.completeDraftOrder(draftId, { paid });
      queryClient.invalidateQueries({ queryKey: ["draft-orders"] });
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.setQueryData(["order", order._id], order);
      navigate(`/orders/${order._id}`, { replace: true });
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        const rawMsg = error.message || "Sản phẩm trong đơn đã hết hàng.";
        setActionError(
          `Không thể tạo đơn do hết hàng: ${rawMsg}. Đơn nháp vẫn được giữ lại để bạn điều chỉnh.`
        );
      } else {
        setActionError(getErrorMessage(error));
      }
    } finally {
      setCompletingMode(null);
    }
  };

  const getRowPricing = (row: DraftItemRow): {
    product?: Product;
    variant?: ProductVariant;
    defaultPrice: number;
    effectivePrice: number;
    lineTotal: number;
    qty: number;
  } => {
    const product = productMap.get(row.productId);
    const variant = product?.variants?.find(
      (v) => v._id && String(v._id) === row.variantId
    );
    const defaultPrice = variant?.price ?? product?.price ?? 0;
    const trimmed = row.priceText.trim();
    const parsedCustom = trimmed !== "" ? Number(trimmed) : NaN;
    const effectivePrice =
      Number.isFinite(parsedCustom) && parsedCustom >= 0
        ? parsedCustom
        : defaultPrice;
    const qtyNum = Math.max(0, Math.floor(Number(row.qtyText) || 0));
    return {
      product,
      variant,
      defaultPrice,
      effectivePrice,
      lineTotal: effectivePrice * qtyNum,
      qty: qtyNum,
    };
  };

  const summary = useMemo(() => {
    let totalUnits = 0;
    let subtotal = 0;
    for (const row of form.items) {
      const p = getRowPricing(row);
      totalUnits += p.qty;
      subtotal += p.lineTotal;
    }

    const normalizedCode = form.discountCode.trim().toUpperCase();
    const matchedDiscount = normalizedCode
      ? (discountsQuery.data ?? []).find(
          (d) => d.code.toUpperCase() === normalizedCode
        )
      : undefined;
    let estimatedDiscount = 0;
    let discountHint: string | null = null;
    if (matchedDiscount) {
      if (!matchedDiscount.active) {
        discountHint = "Mã giảm giá đang tắt";
      } else if (
        matchedDiscount.usageLimit != null &&
        (matchedDiscount.usedCount ?? 0) >= matchedDiscount.usageLimit
      ) {
        discountHint = "Mã đã hết lượt sử dụng";
      } else if (subtotal < (matchedDiscount.minSubtotal ?? 0)) {
        discountHint = `Cần đơn tối thiểu ${formatVnd(matchedDiscount.minSubtotal)}`;
      } else {
        const raw =
          matchedDiscount.type === "percentage"
            ? Math.round((subtotal * matchedDiscount.value) / 100)
            : matchedDiscount.value;
        estimatedDiscount = Math.min(raw, subtotal);
      }
    }

    return {
      totalUnits,
      subtotal,
      estimatedDiscount,
      discountHint,
      estimatedAfterDiscount: Math.max(0, subtotal - estimatedDiscount),
    };
  }, [form.items, form.discountCode, productMap, discountsQuery.data]);

  if (id && draftQuery.isPending) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col gap-[var(--space-4)]"
      >
        <span className="sr-only">Đang tải đơn hàng nháp...</span>
        <div className="h-12 animate-pulse motion-reduce:animate-none rounded-[var(--radius-md)] bg-[var(--color-surface)]" />
        <div className="h-72 animate-pulse motion-reduce:animate-none rounded-[var(--radius-md)] bg-[var(--color-surface)]" />
      </div>
    );
  }

  if (id && draftQuery.isError) {
    return (
      <Card title="Không thể tải đơn nháp">
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-[var(--space-3)] rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_8%,var(--color-surface))] p-[var(--space-4)] text-[length:var(--font-base)] text-[var(--color-danger)]"
        >
          <span>{getErrorMessage(draftQuery.error)}</span>
          <div className="flex gap-[var(--space-2)]">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate("/draft-orders")}
            >
              Quay lại
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => draftQuery.refetch()}
            >
              Thử lại
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  if (id && draftQuery.data && !isOpenDraft) {
    const draft = draftQuery.data;
    const statusInfo = getDraftOrderStatusLabel(draft.status);
    return (
      <Card
        title={`Đơn nháp ${formatOrderCode(draft._id)}`}
        actions={
          <Button
            variant="secondary"
            onClick={() => navigate("/draft-orders")}
          >
            Quay lại danh sách
          </Button>
        }
      >
        <EmptyState
          title="Đơn nháp đã hoàn tất"
          body="Đơn nháp này đã được chuyển thành đơn hàng chính thức và không thể chỉnh sửa thêm."
          action={
            draft.orderId
              ? {
                  label: "Xem chi tiết đơn hàng",
                  onClick: () => navigate(`/orders/${draft.orderId}`),
                }
              : {
                  label: "Về danh sách đơn nháp",
                  onClick: () => navigate("/draft-orders"),
                }
          }
          secondaryAction={
            <Badge tone={statusInfo.tone}>{statusInfo.label}</Badge>
          }
        />
      </Card>
    );
  }

  const busy =
    saveMutation.isPending ||
    deleteMutation.isPending ||
    completingMode !== null;

  const statusBadge = isEditing
    ? getDraftOrderStatusLabel(draftStatus)
    : { label: "Mới", tone: "neutral" as const };

  const formError =
    validationError ??
    actionError ??
    (saveMutation.error ? getErrorMessage(saveMutation.error) : null) ??
    (deleteMutation.error ? getErrorMessage(deleteMutation.error) : null);

  return (
    <>
      <ResourceForm<DraftOrderFormState>
        title={
          isEditing
            ? `Đơn nháp ${formatOrderCode(activeId!)}`
            : "Tạo đơn hàng nháp"
        }
        subtitle="Chọn sản phẩm, tùy chỉnh giá bán nếu cần, rồi lưu nháp hoặc tạo đơn chính thức"
        statusBadge={statusBadge}
        dirty={dirty}
        error={formError}
        submitting={saveMutation.isPending}
        submitLabel="Lưu nháp"
        hideDraftButton
        cancelLabel="Quay lại"
        deleteLabel="Xóa nháp"
        draftKey={
          isEditing
            ? `shoptify_draft_order_${activeId}`
            : "shoptify_draft_order_new"
        }
        draftValue={form}
        onRestoreDraft={(draft) => {
          setForm({
            ...EMPTY_FORM,
            ...draft,
            items: Array.isArray(draft.items) ? draft.items : [],
          });
          setDirty(true);
          setSavedNotice("Đã khôi phục dữ liệu nháp từ trình duyệt.");
        }}
        onSubmit={handleSaveDraftSubmit}
        onCancel={() => navigate("/draft-orders")}
        onDelete={isEditing ? () => setConfirmDeleteOpen(true) : undefined}
        labels={viResourceFormLabels}
        aside={
          <>
            <Card title="Tóm tắt & Tạo đơn" padding="md">
              <div className="flex flex-col gap-[var(--space-4)]">
                <dl className="flex flex-col gap-[var(--space-2)] text-[length:var(--font-base)]">
                  <div className="flex items-center justify-between gap-[var(--space-2)]">
                    <dt className="text-[var(--color-muted)]">Số lượng</dt>
                    <dd className="font-medium text-[var(--color-text)]">
                      {summary.totalUnits} sản phẩm
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-[var(--space-2)]">
                    <dt className="text-[var(--color-muted)]">Tạm tính</dt>
                    <dd className="font-medium text-[var(--color-text)]">
                      {formatVnd(summary.subtotal)}
                    </dd>
                  </div>
                  {summary.estimatedDiscount > 0 && (
                    <div className="flex items-center justify-between gap-[var(--space-2)]">
                      <dt className="text-[var(--color-muted)]">
                        Giảm giá ước tính
                      </dt>
                      <dd className="font-medium text-[var(--color-success)]">
                        -{formatVnd(summary.estimatedDiscount)}
                      </dd>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-[var(--space-2)] border-t border-[var(--color-border)] pt-[var(--space-2)]">
                    <dt className="font-medium text-[var(--color-text)]">
                      Tổng trước ship/thuế
                    </dt>
                    <dd className="font-semibold text-[length:var(--font-title)] text-[var(--color-text)]">
                      {formatVnd(summary.estimatedAfterDiscount)}
                    </dd>
                  </div>
                </dl>

                {summary.discountHint && (
                  <p className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-warning)]">
                    Lưu ý mã giảm giá: {summary.discountHint}
                  </p>
                )}

                <p className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                  Phí vận chuyển và thuế sẽ được hệ thống tính tự động theo cài
                  đặt cửa hàng khi tạo đơn.
                </p>

                <div className="flex flex-col gap-[var(--space-2)]">
                  <Button
                    variant="secondary"
                    fullWidth
                    disabled={busy}
                    loading={completingMode === "unpaid"}
                    onClick={() => handleCompleteOrder(false)}
                  >
                    Tạo đơn
                  </Button>
                  <Button
                    variant="primary"
                    fullWidth
                    disabled={busy}
                    loading={completingMode === "paid"}
                    onClick={() => handleCompleteOrder(true)}
                  >
                    Tạo đơn (đã thanh toán)
                  </Button>
                </div>
              </div>
            </Card>

            <Card title="Ghi chú & Mã giảm giá" padding="md">
              <div className="flex flex-col gap-[var(--space-4)]">
                <Input
                  label="Mã giảm giá"
                  placeholder="Ví dụ: GIAM10"
                  value={form.discountCode}
                  onChange={(e) =>
                    updateField("discountCode", e.target.value.toUpperCase())
                  }
                  hint={
                    (discountsQuery.data ?? []).some((d) => d.active)
                      ? `Mã đang bật: ${(discountsQuery.data ?? [])
                          .filter((d) => d.active)
                          .slice(0, 4)
                          .map((d) => d.code)
                          .join(", ")}`
                      : "Để trống nếu không áp dụng mã"
                  }
                />

                <Textarea
                  label="Ghi chú đơn nháp"
                  placeholder="Yêu cầu giao hàng, thỏa thuận với khách..."
                  rows={3}
                  value={form.note}
                  onChange={(e) => updateField("note", e.target.value)}
                />
              </div>
            </Card>
          </>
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

        <Card
          title="Sản phẩm trong đơn"
          subtitle="Chọn sản phẩm, biến thể, số lượng và giá riêng (nếu muốn)"
          padding="md"
          actions={
            <Button
              variant="secondary"
              size="sm"
              disabled={busy || products.length === 0}
              onClick={handleAddItem}
            >
              Thêm sản phẩm
            </Button>
          }
        >
          {productsQuery.isPending ? (
            <p className="text-[length:var(--font-base)] text-[var(--color-muted)]">
              Đang tải danh sách sản phẩm...
            </p>
          ) : productsQuery.isError ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-[var(--space-2)] text-[length:var(--font-base)] text-[var(--color-danger)]"
            >
              <span>{getErrorMessage(productsQuery.error)}</span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => productsQuery.refetch()}
              >
                Thử lại
              </Button>
            </div>
          ) : products.length === 0 ? (
            <EmptyState
              title="Chưa có sản phẩm nào"
              body="Hãy tạo sản phẩm đang bán trước khi lên đơn nháp."
              action={{
                label: "Thêm sản phẩm",
                onClick: () => navigate("/products/new"),
              }}
            />
          ) : form.items.length === 0 ? (
            <EmptyState
              title="Chưa chọn sản phẩm"
              body="Thêm sản phẩm và biến thể vào đơn nháp để bắt đầu."
              action={{
                label: "Thêm sản phẩm",
                onClick: handleAddItem,
              }}
            />
          ) : (
            <div className="flex flex-col gap-[var(--space-3)]">
              {form.items.map((row, idx) => {
                const pricing = getRowPricing(row);
                const selectedProduct = pricing.product;
                const variants = selectedProduct?.variants ?? [];
                const productOptions = products.map((p) => ({
                  label:
                    p.status === "active"
                      ? `${p.title} (${formatVnd(p.price)})`
                      : `${p.title} [Bản nháp]`,
                  value: String(p._id),
                }));
                if (row.productId && !productMap.has(row.productId)) {
                  productOptions.unshift({
                    label: `Sản phẩm đã xóa (${row.productId.slice(-6)})`,
                    value: row.productId,
                  });
                }

                const variantOptions = variants.map((v, vIdx) => {
                  const stockText =
                    v.inventoryQty == null
                      ? "Không theo dõi"
                      : `Tồn: ${v.inventoryQty}`;
                  return {
                    label: `${v.title || `Biến thể #${vIdx + 1}`} — ${formatVnd(v.price)} (${stockText})`,
                    value: v._id ? String(v._id) : "",
                  };
                });

                const outOfStockWarning =
                  pricing.variant &&
                  pricing.variant.inventoryQty != null &&
                  !pricing.variant.allowOversell &&
                  pricing.variant.inventoryQty < pricing.qty;

                return (
                  <div
                    key={row.localKey}
                    className="flex flex-col gap-[var(--space-3)] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] p-[var(--space-3)]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
                      <div className="flex flex-wrap items-center gap-[var(--space-2)]">
                        <span className="font-semibold text-[length:var(--font-base)] text-[var(--color-text)]">
                          Dòng #{idx + 1}
                        </span>
                        <span className="font-medium text-[length:var(--font-base)] text-[var(--color-text)]">
                          • Thành tiền: {formatVnd(pricing.lineTotal)}
                        </span>
                        {outOfStockWarning && (
                          <Badge tone="warning">
                            Vượt tồn kho ({pricing.variant?.inventoryQty})
                          </Badge>
                        )}
                      </div>
                      <Button
                        variant="danger"
                        size="sm"
                        disabled={busy}
                        onClick={() => handleRemoveRow(row.localKey)}
                      >
                        Xóa dòng
                      </Button>
                    </div>

                    <div className="grid grid-cols-1 gap-[var(--space-3)] sm:grid-cols-2">
                      <Select
                        label="Sản phẩm"
                        value={row.productId}
                        placeholder="Chọn sản phẩm..."
                        options={productOptions}
                        disabled={busy}
                        onChange={(e) =>
                          handleProductChange(row.localKey, e.target.value)
                        }
                      />

                      {variants.length > 0 ? (
                        <Select
                          label="Biến thể"
                          value={row.variantId}
                          placeholder="Chọn biến thể..."
                          options={variantOptions}
                          disabled={busy}
                          onChange={(e) =>
                            handleUpdateRow(
                              row.localKey,
                              "variantId",
                              e.target.value
                            )
                          }
                        />
                      ) : (
                        <Input
                          label="Biến thể"
                          value="Không có biến thể"
                          disabled
                          readOnly
                        />
                      )}

                      <Input
                        label="Số lượng"
                        type="number"
                        min={1}
                        max={99}
                        step={1}
                        value={row.qtyText}
                        disabled={busy}
                        onChange={(e) =>
                          handleUpdateRow(row.localKey, "qtyText", e.target.value)
                        }
                        required
                      />

                      <Input
                        label="Giá riêng (tùy chọn)"
                        type="number"
                        min={0}
                        step={1000}
                        suffix="₫"
                        placeholder={`Mặc định: ${formatVnd(pricing.defaultPrice)}`}
                        value={row.priceText}
                        disabled={busy}
                        onChange={(e) =>
                          handleUpdateRow(
                            row.localKey,
                            "priceText",
                            e.target.value
                          )
                        }
                        hint="Để trống để dùng giá niêm yết"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card title="Thông tin khách hàng" padding="md">
          <div className="grid grid-cols-1 gap-[var(--space-4)] sm:grid-cols-2">
            <Input
              label="Tên khách hàng"
              placeholder="Ví dụ: Nguyễn Văn A"
              value={form.customerName}
              disabled={busy}
              onChange={(e) => updateField("customerName", e.target.value)}
            />

            <Input
              label="Email khách hàng"
              type="email"
              placeholder="khachhang@example.com"
              value={form.customerEmail}
              disabled={busy}
              onChange={(e) => updateField("customerEmail", e.target.value)}
            />

            <div className="sm:col-span-2">
              <Textarea
                label="Địa chỉ giao hàng"
                placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành..."
                rows={2}
                value={form.customerAddress}
                disabled={busy}
                onChange={(e) => updateField("customerAddress", e.target.value)}
              />
            </div>
          </div>
        </Card>
      </ResourceForm>

      <ConfirmModal
        open={confirmDeleteOpen}
        title="Xóa đơn nháp"
        description={`Bạn có chắc muốn xóa đơn nháp ${activeId ? formatOrderCode(activeId) : ""}? Hành động này không thể hoàn tác.`}
        loading={deleteMutation.isPending}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={() => deleteMutation.mutate()}
      />
    </>
  );
}
