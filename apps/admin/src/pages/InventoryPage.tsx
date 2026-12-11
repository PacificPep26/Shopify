import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Badge,
  Button,
  Input,
  ResourceList,
  type BadgeTone,
  type TableColumn,
} from "@shoptify/ui";
import { LoadedFilterNotice } from "../components/LoadedFilterNotice";
import { api } from "../lib/api";
import { formatNumber, getErrorMessage, getStatusLabel } from "../lib/format";
import { viResourceListLabels } from "../lib/ui-labels";
import type { PageResult, Product, ProductVariant } from "../types";

const PAGE_SIZE = 50;

interface InventoryRow {
  rowKey: string;
  product: Product;
  variant: ProductVariant;
  variantIndex: number;
}

function getStockBadge(qty: number | null | undefined): {
  label: string;
  tone: BadgeTone;
} {
  if (qty == null || !Number.isFinite(qty)) {
    return { label: "Không theo dõi", tone: "neutral" };
  }
  if (qty <= 0) {
    return { label: "Hết hàng", tone: "danger" };
  }
  if (qty <= 5) {
    return { label: "Sắp hết", tone: "warning" };
  }
  return { label: "Còn hàng", tone: "success" };
}

export function InventoryPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [stockFilter, setStockFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [draftQtyByKey, setDraftQtyByKey] = useState<Record<string, string>>(
    {}
  );
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const productsQuery = useQuery({
    queryKey: ["products", "inventory-page", page],
    queryFn: () => api.getProductsPage({ page, limit: PAGE_SIZE }),
  });

  const loadedProducts = productsQuery.data?.items ?? [];
  const totalProducts = productsQuery.data?.total ?? loadedProducts.length;

  const updateInventoryMutation = useMutation({
    mutationFn: ({
      productId,
      variants,
    }: {
      productId: string;
      variants: ProductVariant[];
    }) => api.updateProduct(productId, { variants }),
    onSuccess: (updatedProduct, variables) => {
      queryClient.setQueryData<PageResult<Product>>(
        ["products", "inventory-page", page],
        (prev) =>
          prev
            ? {
                ...prev,
                items: prev.items.map((p) =>
                  p._id === variables.productId ? updatedProduct : p
                ),
              }
            : prev
      );
      queryClient.invalidateQueries({
        queryKey: ["products"],
      });
      queryClient.invalidateQueries({
        queryKey: ["product", variables.productId],
      });
    },
  });

  const allRows = useMemo<InventoryRow[]>(() => {
    const rows: InventoryRow[] = [];
    for (const product of loadedProducts) {
      const variants = product.variants ?? [];
      variants.forEach((variant, variantIndex) => {
        rows.push({
          rowKey: `${product._id}:${variant._id ?? variantIndex}`,
          product,
          variant,
          variantIndex,
        });
      });
    }
    return rows;
  }, [loadedProducts]);

  const filteredRows = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return allRows.filter((row) => {
      const qty = row.variant.inventoryQty;
      if (stockFilter === "low") {
        if (qty == null || !Number.isFinite(qty) || qty > 5) return false;
      } else if (stockFilter === "out") {
        if (qty == null || !Number.isFinite(qty) || qty > 0) return false;
      } else if (stockFilter === "untracked") {
        if (qty != null) return false;
      }

      if (!keyword) return true;
      return (
        row.product.title.toLowerCase().includes(keyword) ||
        (row.variant.title ?? "").toLowerCase().includes(keyword) ||
        (row.variant.sku ?? "").toLowerCase().includes(keyword) ||
        (row.variant.barcode ?? "").toLowerCase().includes(keyword)
      );
    });
  }, [allRows, search, stockFilter]);

  const getCurrentInputValue = (row: InventoryRow): string => {
    if (row.rowKey in draftQtyByKey) {
      return draftQtyByKey[row.rowKey];
    }
    return row.variant.inventoryQty != null &&
      Number.isFinite(row.variant.inventoryQty)
      ? String(row.variant.inventoryQty)
      : "";
  };

  const isRowDirty = (row: InventoryRow): boolean => {
    if (!(row.rowKey in draftQtyByKey)) return false;
    const savedText =
      row.variant.inventoryQty != null &&
      Number.isFinite(row.variant.inventoryQty)
        ? String(row.variant.inventoryQty)
        : "";
    return draftQtyByKey[row.rowKey].trim() !== savedText;
  };

  const handleSaveRow = async (row: InventoryRow) => {
    setSaveError(null);
    setSaveNotice(null);

    const raw = getCurrentInputValue(row).trim();
    let nextQty: number | null = null;
    if (raw !== "") {
      const parsed = Number(raw);
      if (!Number.isInteger(parsed) || parsed < 0) {
        setSaveError(
          `Tồn kho cho "${row.product.title} — ${row.variant.title || "Biến thể"}" phải là số nguyên >= 0 (hoặc để trống nếu không theo dõi).`
        );
        return;
      }
      nextQty = parsed;
    }

    const updatedVariants: ProductVariant[] = (row.product.variants ?? []).map(
      (v, idx) =>
        idx === row.variantIndex ? { ...v, inventoryQty: nextQty } : v
    );

    setSavingKey(row.rowKey);
    try {
      await updateInventoryMutation.mutateAsync({
        productId: row.product._id,
        variants: updatedVariants,
      });
      setDraftQtyByKey((prev) => {
        const next = { ...prev };
        delete next[row.rowKey];
        return next;
      });
      setSaveNotice(
        `Đã cập nhật tồn kho "${row.product.title}${row.variant.title ? ` (${row.variant.title})` : ""}" thành ${nextQty == null ? "không theo dõi" : nextQty}.`
      );
    } catch (err) {
      setSaveError(getErrorMessage(err));
    } finally {
      setSavingKey(null);
    }
  };

  const columns: TableColumn<InventoryRow>[] = [
    {
      key: "product",
      header: "Sản phẩm",
      render: (row) => {
        const statusInfo = getStatusLabel(row.product.status);
        return (
          <div className="flex min-w-0 flex-col items-start gap-[var(--space-1)]">
            <button
              type="button"
              onClick={() => navigate(`/products/${row.product._id}`)}
              className="inline-flex min-h-11 items-center text-left font-medium text-[var(--color-text)] hover:text-[var(--color-accent)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--color-accent)] cursor-pointer md:min-h-0"
            >
              <span className="break-words">{row.product.title}</span>
            </button>
            {row.product.status !== "active" && (
              <Badge tone={statusInfo.tone} className="whitespace-nowrap">
                {statusInfo.label}
              </Badge>
            )}
          </div>
        );
      },
    },
    {
      key: "variant",
      header: "Biến thể",
      render: (row) => (
        <div className="flex flex-wrap items-center justify-end gap-[var(--space-2)] md:justify-start">
          <span className="font-medium text-[var(--color-text)]">
            {row.variant.title || `Biến thể #${row.variantIndex + 1}`}
          </span>
          {row.variant.allowOversell && (
            <Badge tone="info" className="whitespace-nowrap">
              Bán khi hết
            </Badge>
          )}
        </div>
      ),
    },
    {
      key: "sku",
      header: "SKU",
      render: (row) => (
        <span className="break-all text-[var(--color-muted)]">
          {row.variant.sku || "—"}
        </span>
      ),
    },
    {
      key: "inventory",
      header: "Tồn kho",
      align: "right",
      render: (row) => {
        const value = getCurrentInputValue(row);
        const dirty = isRowDirty(row);
        const isSaving = savingKey === row.rowKey;
        const stockBadge = getStockBadge(row.variant.inventoryQty);

        return (
          <div className="flex flex-wrap items-center justify-end gap-[var(--space-2)]">
            <Badge tone={stockBadge.tone} className="whitespace-nowrap">
              {stockBadge.label}
            </Badge>
            <Input
              type="number"
              min={0}
              step={1}
              fullWidth={false}
              containerClassName="w-32 max-w-full"
              placeholder="Không theo dõi"
              aria-label={`Tồn kho ${row.product.title} ${row.variant.title}`}
              value={value}
              disabled={isSaving}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void handleSaveRow(row);
                }
              }}
              onChange={(e) => {
                const nextVal = e.target.value;
                setSaveError(null);
                setSaveNotice(null);
                setDraftQtyByKey((prev) => ({
                  ...prev,
                  [row.rowKey]: nextVal,
                }));
              }}
            />
            <Button
              variant={dirty ? "primary" : "secondary"}
              size="sm"
              loading={isSaving}
              disabled={!dirty || isSaving}
              onClick={() => void handleSaveRow(row)}
            >
              Lưu
            </Button>
          </div>
        );
      },
    },
  ];

  const hasFilters = Boolean(search.trim()) || stockFilter !== "all";

  return (
    <div className="flex flex-col gap-[var(--space-4)]">
      {saveNotice && (
        <div
          role="status"
          className="rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-success)_10%,var(--color-surface))] px-[var(--space-4)] py-[var(--space-3)] text-[length:var(--font-base)] text-[var(--color-success)]"
        >
          {saveNotice}
        </div>
      )}

      {saveError && (
        <div
          role="alert"
          className="rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_8%,var(--color-surface))] px-[var(--space-4)] py-[var(--space-3)] text-[length:var(--font-base)] text-[var(--color-danger)]"
        >
          {saveError}
        </div>
      )}

      <LoadedFilterNotice
        loadedCount={loadedProducts.length}
        total={totalProducts}
        hasFilters={hasFilters}
        itemLabel="sản phẩm"
      />

      <ResourceList<InventoryRow>
        title="Quản lý hàng tồn kho"
        subtitle="Chỉnh tồn kho từng biến thể tại chỗ; để trống ô tồn kho nếu không theo dõi (tải 50 sản phẩm mỗi trang)"
        primaryAction={{
          label: "Thêm sản phẩm",
          onClick: () => navigate("/products/new"),
        }}
        items={filteredRows}
        columns={columns}
        rowKey="rowKey"
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm theo tên sản phẩm, biến thể, SKU hoặc mã vạch..."
        filters={[
          {
            key: "stock",
            label: "Tình trạng kho",
            value: stockFilter,
            onChange: setStockFilter,
            options: [
              { label: "Tất cả biến thể", value: "all" },
              { label: "Sắp hết (≤ 5)", value: "low" },
              { label: "Hết hàng (= 0)", value: "out" },
              { label: "Không theo dõi", value: "untracked" },
            ],
          },
        ]}
        toolbarActions={
          <Badge tone="neutral" className="whitespace-nowrap">
            Tổng: {formatNumber(totalProducts)} sản phẩm
          </Badge>
        }
        page={page}
        pageSize={PAGE_SIZE}
        total={totalProducts}
        onPageChange={setPage}
        loading={productsQuery.isPending}
        error={
          productsQuery.isError ? getErrorMessage(productsQuery.error) : null
        }
        onRetry={() => productsQuery.refetch()}
        labels={{
          ...viResourceListLabels,
          pageSummary: (p, tp, ti) =>
            `Trang ${p} / ${tp} (${formatNumber(ti)} sản phẩm)`,
        }}
        emptyState={{
          title: hasFilters
            ? "Không có biến thể nào phù hợp"
            : "Chưa có biến thể sản phẩm nào",
          body: hasFilters
            ? "Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc tình trạng kho."
            : "Thêm biến thể cho sản phẩm để theo dõi và điều chỉnh tồn kho tại đây.",
          action: hasFilters
            ? {
                label: "Xóa bộ lọc",
                variant: "secondary",
                onClick: () => {
                  setSearch("");
                  setStockFilter("all");
                },
              }
            : {
                label: "Quản lý sản phẩm",
                onClick: () => navigate("/products"),
              },
        }}
      />
    </div>
  );
}
