import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, ResourceList, type TableColumn } from "@shoptify/ui";
import { ConfirmModal } from "../components/ConfirmModal";
import { api } from "../lib/api";
import { getErrorMessage } from "../lib/format";
import { viResourceListLabels } from "../lib/ui-labels";
import type { Collection } from "../types";

const PAGE_SIZE = 10;

export function CollectionsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<Collection | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const collectionsQuery = useQuery({
    queryKey: ["collections"],
    queryFn: api.getCollections,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteCollection(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["collections"] });
      setDeleteTarget(null);
      setDeleteError(null);
    },
    onError: (err) => {
      setDeleteError(getErrorMessage(err));
    },
  });

  const filteredCollections = useMemo(() => {
    const list = collectionsQuery.data ?? [];
    const keyword = search.trim().toLowerCase();
    if (!keyword) return list;
    return list.filter((item) => item.title.toLowerCase().includes(keyword));
  }, [collectionsQuery.data, search]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredCollections.length / PAGE_SIZE)
  );
  const currentPage = Math.min(page, totalPages);
  const pagedCollections = filteredCollections.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const columns: TableColumn<Collection>[] = [
    {
      key: "title",
      header: "Bộ sưu tập",
      render: (collection) => (
        <div className="flex items-center gap-[var(--space-3)]">
          {collection.imageUrl ? (
            <img
              src={collection.imageUrl}
              alt={collection.title}
              className="h-10 w-10 shrink-0 rounded-[var(--radius-sm)] border border-[var(--color-border)] object-cover"
            />
          ) : (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
              Ảnh
            </div>
          )}
          <span className="truncate font-medium text-[var(--color-text)]">
            {collection.title}
          </span>
        </div>
      ),
    },
    {
      key: "imageUrl",
      header: "Đường dẫn ảnh",
      render: (collection) => (
        <span className="block max-w-full truncate text-[var(--color-muted)] md:max-w-xs">
          {collection.imageUrl || "Chưa có ảnh"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Thao tác",
      align: "right",
      render: (collection) => (
        <div
          className="flex items-center justify-end gap-[var(--space-2)]"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate(`/collections/${collection._id}`)}
          >
            Sửa
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() => {
              setDeleteError(null);
              setDeleteTarget(collection);
            }}
          >
            Xóa
          </Button>
        </div>
      ),
    },
  ];

  const hasSearch = Boolean(search.trim());

  return (
    <>
      <ResourceList<Collection>
        title="Danh sách bộ sưu tập"
        subtitle="Nhóm sản phẩm theo chủ đề hoặc danh mục trưng bày"
        primaryAction={{
          label: "Thêm bộ sưu tập",
          onClick: () => navigate("/collections/new"),
        }}
        items={pagedCollections}
        columns={columns}
        rowKey="_id"
        onRowClick={(collection) => navigate(`/collections/${collection._id}`)}
        searchValue={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Tìm bộ sưu tập theo tên..."
        page={currentPage}
        pageSize={PAGE_SIZE}
        total={filteredCollections.length}
        onPageChange={setPage}
        loading={collectionsQuery.isPending}
        error={
          deleteError ??
          (collectionsQuery.isError
            ? getErrorMessage(collectionsQuery.error)
            : null)
        }
        onRetry={() => collectionsQuery.refetch()}
        labels={viResourceListLabels}
        emptyState={{
          title: hasSearch
            ? "Không tìm thấy bộ sưu tập phù hợp"
            : "Chưa có bộ sưu tập nào",
          body: hasSearch
            ? "Thử nhập từ khóa khác để tìm kiếm."
            : "Tạo bộ sưu tập đầu tiên để phân loại sản phẩm dễ dàng hơn.",
          action: hasSearch
            ? {
                label: "Xóa tìm kiếm",
                variant: "secondary",
                onClick: () => {
                  setSearch("");
                  setPage(1);
                },
              }
            : {
                label: "Thêm bộ sưu tập",
                onClick: () => navigate("/collections/new"),
              },
        }}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Xóa bộ sưu tập"
        description={`Bạn có chắc muốn xóa bộ sưu tập "${deleteTarget?.title ?? ""}"?`}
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
