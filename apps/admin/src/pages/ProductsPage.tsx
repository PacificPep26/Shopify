import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge, Button, ResourceList, type TableColumn, IllustrationProducts } from "@shoptify/ui";
import { ConfirmModal } from "../components/ConfirmModal";
import { LoadedFilterNotice } from "../components/LoadedFilterNotice";
import { api } from "../lib/api";
import {
  formatNumber,
  formatVnd,
  getErrorMessage,
  getProductInventorySummary,
  getStatusLabel,
} from "../lib/format";
import { viResourceListLabels } from "../lib/ui-labels";
import type { Product } from "../types";

const PAGE_SIZE = 25;

export function ProductsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const productsQuery = useQuery({
    queryKey: ["products", "page", page],
    queryFn: () => api.getProductsPage({ page, limit: PAGE_SIZE }),
  });

  const loadedProducts = productsQuery.data?.items ?? [];
  const total = productsQuery.data?.total ?? loadedProducts.length;

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteProduct(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      setDeleteTarget(null);
      setDeleteError(null);
    },
    onError: (err) => {
      setDeleteError(getErrorMessage(err));
    },
  });

  const filteredProducts = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return loadedProducts.filter((product) => {
      if (statusFilter === "out_of_stock") {
        const inv = getProductInventorySummary(product);
        if (!inv.hasAnyOutOfStock) return false;
      } else if (statusFilter !== "all" && product.status !== statusFilter) {
        return false;
      }
      if (!keyword) return true;
      const matchesVariant = (product.variants ?? []).some(
        (v) =>
          (v.title ?? "").toLowerCase().includes(keyword) ||
          (v.sku ?? "").toLowerCase().includes(keyword) ||
          (v.barcode ?? "").toLowerCase().includes(keyword)
      );
      return (
        product.title.toLowerCase().includes(keyword) ||
        (product.description ?? "").toLowerCase().includes(keyword) ||
        (product.vendor ?? "").toLowerCase().includes(keyword) ||
        (product.productType ?? "").toLowerCase().includes(keyword) ||
        (product.handle ?? "").toLowerCase().includes(keyword) ||
        (product.tags ?? []).some((t) => t.toLowerCase().includes(keyword)) ||
        matchesVariant
      );
    });
  }, [loadedProducts, search, statusFilter]);

  const columns: TableColumn<Product>[] = [
    {
      key: "title",
      header: "Sản phẩm",
      render: (product) => {
        const variantCount = product.variants?.length ?? 0;
        return (
          <div className="flex min-w-0 max-w-full items-center gap-[var(--space-3)] text-left">
            {product.images?.[0] ? (
              <img
                src={product.images[0]}
                alt={product.title}
                className="h-10 w-10 shrink-0 rounded-[var(--radius-sm)] border border-[var(--color-border)] object-cover"
              />
            ) : (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                Ảnh
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium text-[var(--color-text)]">
                {product.title}
              </div>
              {variantCount > 0 ? (
                <div className="truncate text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                  {variantCount} biến thể
                </div>
              ) : (
                product.description && (
                  <div className="hidden max-w-xs truncate text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)] lg:block">
                    {product.description}
                  </div>
                )
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Trạng thái",
      render: (product) => {
        const badge = getStatusLabel(product.status);
        return (
          <Badge tone={badge.tone} className="whitespace-nowrap">
            {badge.label}
          </Badge>
        );
      },
    },
    {
      key: "inventory",
      header: "Tồn kho",
      align: "right",
      render: (product) => {
        const inv = getProductInventorySummary(product);
        if (!inv.hasTracked) {
          return (
            <span className="whitespace-nowrap text-[var(--color-muted)]">
              Không theo dõi
            </span>
          );
        }
        if (inv.isAllOutOfStock) {
          return (
            <div className="inline-flex flex-wrap items-center justify-end gap-[var(--space-2)]">
              <span className="font-medium text-[var(--color-danger)]">0</span>
              <Badge tone="danger" className="whitespace-nowrap">
                Hết hàng
              </Badge>
            </div>
          );
        }
        if (inv.hasAnyOutOfStock) {
          return (
            <div className="inline-flex flex-wrap items-center justify-end gap-[var(--space-2)]">
              <span className="font-medium text-[var(--color-text)]">
                {inv.totalQty}
              </span>
              <Badge tone="warning" className="whitespace-nowrap">
                {inv.outOfStockVariantCount} biến thể hết hàng
              </Badge>
            </div>
          );
        }
        return (
          <span className="whitespace-nowrap font-medium text-[var(--color-text)]">
            {inv.totalQty} sản phẩm
          </span>
        );
      },
    },
    {
      key: "price",
      header: "Giá bán",
      align: "right",
      render: (product) => (
        <span className="whitespace-nowrap font-medium text-[var(--color-text)]">
          {formatVnd(product.price)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Thao tác",
      align: "right",
      render: (product) => (
        <div
          className="flex items-center justify-end gap-[var(--space-2)]"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate(`/products/${product._id}`)}
          >
            Sửa
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() => {
              setDeleteError(null);
              setDeleteTarget(product);
            }}
          >
            Xóa
          </Button>
        </div>
      ),
    },
  ];

  const hasFilters = Boolean(search.trim()) || statusFilter !== "all";

  return (
    <>
      <div className="flex flex-col gap-[var(--space-3)]">
        <LoadedFilterNotice
          loadedCount={loadedProducts.length}
          total={total}
          hasFilters={hasFilters}
        />

        <ResourceList<Product>
          title="Danh sách sản phẩm"
          subtitle="Quản lý thông tin, biến thể, tồn kho và trạng thái hiển thị"
          primaryAction={{
            label: "Thêm sản phẩm",
            onClick: () => navigate("/products/new"),
          }}
          items={filteredProducts}
          columns={columns}
          rowKey="_id"
          onRowClick={(product) => navigate(`/products/${product._id}`)}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Tìm theo tên, mô tả, biến thể hoặc SKU..."
          filters={[
            {
              key: "status",
              value: statusFilter,
              onChange: setStatusFilter,
              options: [
                { label: "Tất cả trạng thái", value: "all" },
                { label: "Đang bán", value: "active" },
                { label: "Bản nháp", value: "draft" },
                { label: "Hết hàng / sắp hết", value: "out_of_stock" },
              ],
            },
          ]}
          toolbarActions={
            <Badge tone="neutral" className="whitespace-nowrap">
              Tổng: {formatNumber(total)}
            </Badge>
          }
          page={page}
          pageSize={PAGE_SIZE}
          total={total}
          onPageChange={setPage}
          loading={productsQuery.isPending}
          error={
            deleteError ??
            (productsQuery.isError ? getErrorMessage(productsQuery.error) : null)
          }
          onRetry={() => productsQuery.refetch()}
          labels={viResourceListLabels}
          emptyState={{
          illustration: hasFilters ? undefined : <IllustrationProducts />,
            title: hasFilters
              ? "Không tìm thấy sản phẩm phù hợp"
              : "Chưa có sản phẩm nào",
            body: hasFilters
              ? "Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc trạng thái."
              : "Bắt đầu bằng cách tạo sản phẩm đầu tiên cho cửa hàng của bạn.",
            action: hasFilters
              ? {
                  label: "Xóa bộ lọc",
                  variant: "secondary",
                  onClick: () => {
                    setSearch("");
                    setStatusFilter("all");
                  },
                }
              : {
                  label: "Thêm sản phẩm",
                  onClick: () => navigate("/products/new"),
                },
          }}
        />
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Xóa sản phẩm"
        description={`Bạn có chắc muốn xóa sản phẩm "${deleteTarget?.title ?? ""}"? Hành động này không thể hoàn tác.`}
        loading={deleteMutation.isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            deleteMutation.mutate(deleteTarget._id);
          }
        }}
      />
    </>
  );
}
