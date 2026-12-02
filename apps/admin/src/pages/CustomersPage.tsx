import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ResourceList, type TableColumn } from "@shoptify/ui";
import { api } from "../lib/api";
import { getErrorMessage } from "../lib/format";
import { viResourceListLabels } from "../lib/ui-labels";
import type { Customer } from "../types";

const PAGE_SIZE = 10;

export function CustomersPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const customersQuery = useQuery({
    queryKey: ["customers"],
    queryFn: api.getCustomers,
  });

  const filteredCustomers = useMemo(() => {
    const list = customersQuery.data ?? [];
    const keyword = search.trim().toLowerCase();
    if (!keyword) return list;
    return list.filter(
      (customer) =>
        (customer.name ?? "").toLowerCase().includes(keyword) ||
        customer.email.toLowerCase().includes(keyword)
    );
  }, [customersQuery.data, search]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredCustomers.length / PAGE_SIZE)
  );
  const currentPage = Math.min(page, totalPages);
  const pagedCustomers = filteredCustomers.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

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
    <ResourceList<Customer>
      title="Danh sách khách hàng"
      subtitle="Khách hàng được lưu tự động khi đặt đơn trên cửa hàng"
      items={pagedCustomers}
      columns={columns}
      rowKey="_id"
      searchValue={search}
      onSearchChange={(value) => {
        setSearch(value);
        setPage(1);
      }}
      searchPlaceholder="Tìm theo tên hoặc email khách hàng..."
      page={currentPage}
      pageSize={PAGE_SIZE}
      total={filteredCustomers.length}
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
              onClick: () => {
                setSearch("");
                setPage(1);
              },
            }
          : undefined,
      }}
    />
  );
}
