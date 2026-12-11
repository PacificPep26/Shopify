import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Badge, ResourceList, type TableColumn } from "@shoptify/ui";
import { LoadedFilterNotice } from "../components/LoadedFilterNotice";
import { api } from "../lib/api";
import { formatNumber, getErrorMessage } from "../lib/format";
import { viResourceListLabels } from "../lib/ui-labels";
import type { Customer } from "../types";

const PAGE_SIZE = 25;

export function CustomersPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const customersQuery = useQuery({
    queryKey: ["customers", "page", page],
    queryFn: () => api.getCustomersPage({ page, limit: PAGE_SIZE }),
  });

  const loadedCustomers = customersQuery.data?.items ?? [];
  const total = customersQuery.data?.total ?? loadedCustomers.length;

  const filteredCustomers = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    if (!keyword) return loadedCustomers;
    return loadedCustomers.filter(
      (customer) =>
        (customer.name ?? "").toLowerCase().includes(keyword) ||
        customer.email.toLowerCase().includes(keyword)
    );
  }, [loadedCustomers, search]);

  const columns: TableColumn<Customer>[] = [
    {
      key: "name",
      header: "Tên khách hàng",
      render: (customer) => (
        <span className="font-medium text-[var(--color-text)]">
          {customer.name || "Chưa cập nhật tên"}
        </span>
      ),
    },
    {
      key: "email",
      header: "Email",
      render: (customer) => (
        <span className="break-all text-[var(--color-muted)]">
          {customer.email}
        </span>
      ),
    },
  ];

  const hasSearch = Boolean(search.trim());

  return (
    <div className="flex flex-col gap-[var(--space-3)]">
      <LoadedFilterNotice
        loadedCount={loadedCustomers.length}
        total={total}
        hasFilters={hasSearch}
      />

      <ResourceList<Customer>
        title="Danh sách khách hàng"
        subtitle="Khách hàng được lưu tự động khi đặt đơn trên cửa hàng"
        items={filteredCustomers}
        columns={columns}
        rowKey="_id"
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Tìm theo tên hoặc email khách hàng..."
        toolbarActions={
          <Badge tone="neutral" className="whitespace-nowrap">
            Tổng: {formatNumber(total)}
          </Badge>
        }
        page={page}
        pageSize={PAGE_SIZE}
        total={total}
        onPageChange={setPage}
        loading={customersQuery.isPending}
        error={
          customersQuery.isError ? getErrorMessage(customersQuery.error) : null
        }
        onRetry={() => customersQuery.refetch()}
        labels={viResourceListLabels}
        emptyState={{
          title: hasSearch
            ? "Không tìm thấy khách hàng phù hợp"
            : "Chưa có khách hàng nào",
          body: hasSearch
            ? "Thử tìm bằng tên hoặc địa chỉ email khác."
            : "Thông tin khách hàng sẽ xuất hiện sau khi có đơn đặt hàng.",
          action: hasSearch
            ? {
                label: "Xóa tìm kiếm",
                variant: "secondary",
                onClick: () => setSearch(""),
              }
            : undefined,
        }}
      />
    </div>
  );
}
