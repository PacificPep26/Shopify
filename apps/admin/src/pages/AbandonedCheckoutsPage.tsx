import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { Badge, Button, Modal, ResourceList, type TableColumn } from "@shoptify/ui";
import { LoadedFilterNotice } from "../components/LoadedFilterNotice";
import { api } from "../lib/api";
import {
  formatDateTime,
  formatNumber,
  formatVnd,
  getErrorMessage,
} from "../lib/format";
import { viResourceListLabels } from "../lib/ui-labels";
import type { AbandonedCheckout, Product } from "../types";

const PAGE_SIZE = 25;

export function AbandonedCheckoutsPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AbandonedCheckout | null>(null);

  const checkoutsQuery = useQuery({
    queryKey: ["abandoned-checkouts", "page", page],
    queryFn: () =>
      api.getAbandonedCheckoutsPage({ page, limit: PAGE_SIZE }),
  });

  const loadedCheckouts = checkoutsQuery.data?.items ?? [];
  const total = checkoutsQuery.data?.total ?? loadedCheckouts.length;

  const productsQuery = useQuery({
    queryKey: ["products"],
    queryFn: api.getProducts,
  });

  const productMap = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of productsQuery.data ?? []) {
      map.set(String(p._id), p);
    }
    return map;
  }, [productsQuery.data]);

  const filteredCheckouts = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    if (!keyword) return loadedCheckouts;
    return loadedCheckouts.filter(
      (checkout) =>
        checkout.email.toLowerCase().includes(keyword) ||
        (checkout.customer?.name ?? "").toLowerCase().includes(keyword)
    );
  }, [loadedCheckouts, search]);

  const columns: TableColumn<AbandonedCheckout>[] = [
    {
      key: "email",
      header: "Email",
      render: (checkout) => (
        <div className="min-w-0">
          <div className="break-all font-medium text-[var(--color-text)]">
            {checkout.email}
          </div>
          {checkout.customer?.name && (
            <div className="truncate text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
              {checkout.customer.name}
            </div>
          )}
        </div>
      ),
    },
    {
      key: "items",
      header: "Số sản phẩm",
      align: "right",
      render: (checkout) => {
        const totalQty =
          checkout.items?.reduce((sum, it) => sum + (it.qty || 0), 0) ?? 0;
        const lineCount = checkout.items?.length ?? 0;
        return (
          <span className="whitespace-nowrap font-medium text-[var(--color-text)]">
            {totalQty} sản phẩm ({lineCount} dòng)
          </span>
        );
      },
    },
    {
      key: "updatedAt",
      header: "Thời điểm cập nhật",
      render: (checkout) => (
        <span className="whitespace-nowrap text-[var(--color-muted)]">
          {formatDateTime(checkout.updatedAt ?? checkout.createdAt) || "—"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Chi tiết",
      align: "right",
      render: (checkout) => (
        <div onClick={(e) => e.stopPropagation()}>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setSelected(checkout)}
          >
            Xem giỏ
          </Button>
        </div>
      ),
    },
  ];

  const hasSearch = Boolean(search.trim());

  return (
    <>
      <div className="flex flex-col gap-[var(--space-3)]">
        <LoadedFilterNotice
          loadedCount={loadedCheckouts.length}
          total={total}
          hasFilters={hasSearch}
        />

        <ResourceList<AbandonedCheckout>
          title="Giỏ hàng bỏ dở"
          subtitle="Danh sách khách hàng đã nhập email thanh toán nhưng chưa hoàn tất đơn"
          primaryAction={{
            label: "Làm mới",
            variant: "secondary",
            loading: checkoutsQuery.isFetching,
            onClick: () => checkoutsQuery.refetch(),
          }}
          items={filteredCheckouts}
          columns={columns}
          rowKey="_id"
          onRowClick={(checkout) => setSelected(checkout)}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Tìm theo email hoặc tên khách hàng..."
          toolbarActions={
            <Badge tone="neutral" className="whitespace-nowrap">
              Tổng: {formatNumber(total)}
            </Badge>
          }
          page={page}
          pageSize={PAGE_SIZE}
          total={total}
          onPageChange={setPage}
          loading={checkoutsQuery.isPending}
          error={
            checkoutsQuery.isError
              ? getErrorMessage(checkoutsQuery.error)
              : null
          }
          onRetry={() => checkoutsQuery.refetch()}
          labels={viResourceListLabels}
          emptyState={{
            title: hasSearch
              ? "Không tìm thấy giỏ bỏ dở phù hợp"
              : "Chưa có giỏ hàng bỏ dở nào",
            body: hasSearch
              ? "Thử tìm bằng địa chỉ email hoặc tên khách hàng khác."
              : "Khi khách để lại email ở bước thanh toán mà chưa đặt hàng, thông tin sẽ hiển thị tại đây.",
            action: hasSearch
              ? {
                  label: "Xóa tìm kiếm",
                  variant: "secondary",
                  onClick: () => setSearch(""),
                }
              : {
                  label: "Xem đơn hàng",
                  variant: "secondary",
                  onClick: () => navigate("/orders"),
                },
          }}
        />
      </div>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Chi tiết giỏ bỏ dở"
        closeLabel="Đóng"
        size="md"
        footer={
          <Button variant="secondary" onClick={() => setSelected(null)}>
            Đóng
          </Button>
        }
      >
        {selected && (
          <div className="flex flex-col gap-[var(--space-4)]">
            <dl className="flex flex-col gap-[var(--space-2)] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] p-[var(--space-3)] text-[length:var(--font-base)]">
              <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
                <dt className="text-[var(--color-muted)]">Email</dt>
                <dd className="break-all font-medium text-[var(--color-text)]">
                  {selected.email}
                </dd>
              </div>
              {selected.customer?.name && (
                <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
                  <dt className="text-[var(--color-muted)]">Khách hàng</dt>
                  <dd className="font-medium text-[var(--color-text)]">
                    {selected.customer.name}
                  </dd>
                </div>
              )}
              {selected.customer?.address && (
                <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
                  <dt className="text-[var(--color-muted)]">Địa chỉ</dt>
                  <dd className="break-words text-right text-[var(--color-text)]">
                    {selected.customer.address}
                  </dd>
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
                <dt className="text-[var(--color-muted)]">Cập nhật lúc</dt>
                <dd className="text-[var(--color-text)]">
                  {formatDateTime(selected.updatedAt ?? selected.createdAt) ||
                    "—"}
                </dd>
              </div>
            </dl>

            <div className="flex flex-col gap-[var(--space-2)]">
              <h4 className="font-semibold text-[length:var(--font-base)] text-[var(--color-text)]">
                Sản phẩm trong giỏ
              </h4>
              <ul className="divide-y divide-[var(--color-border)] rounded-[var(--radius-sm)] border border-[var(--color-border)]">
                {(selected.items ?? []).map((item, idx) => {
                  const product = productMap.get(String(item.productId));
                  const variant = product?.variants?.find(
                    (v) => v._id && String(v._id) === String(item.variantId)
                  );
                  const unitPrice = variant?.price ?? product?.price;
                  return (
                    <li
                      key={`${item.productId}-${item.variantId ?? "base"}-${idx}`}
                      className="flex items-center justify-between gap-[var(--space-3)] px-[var(--space-3)] py-[var(--space-2)] text-[length:var(--font-base)]"
                    >
                      <div className="min-w-0">
                        <div className="break-words font-medium text-[var(--color-text)]">
                          {product?.title || `Sản phẩm (${String(item.productId).slice(-6)})`}
                        </div>
                        {variant?.title && (
                          <div className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                            Biến thể: {variant.title}
                          </div>
                        )}
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="font-medium text-[var(--color-text)]">
                          × {item.qty}
                        </div>
                        {typeof unitPrice === "number" && (
                          <div className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                            {formatVnd(unitPrice)}
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
