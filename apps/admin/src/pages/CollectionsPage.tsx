import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge, Button, ResourceList, type TableColumn } from "@shoptify/ui";
import { ConfirmModal } from "../components/ConfirmModal";
import { LoadedFilterNotice } from "../components/LoadedFilterNotice";
import { api } from "../lib/api";
import { formatNumber, getErrorMessage } from "../lib/format";
import { viResourceListLabels } from "../lib/ui-labels";
import type { Collection } from "../types";

const PAGE_SIZE = 25;

export function CollectionsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<Collection | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const collectionsQuery = useQuery({
    queryKey: ["collections", "page", page],
    queryFn: () => api.getCollectionsPage({ page, limit: PAGE_SIZE }),
  });

  const loadedCollections = collectionsQuery.data?.items ?? [];
  const total = collectionsQuery.data?.total ?? loadedCollections.length;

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
    const keyword = search.trim().toLowerCase();
    if (!keyword) return loadedCollections;
    return loadedCollections.filter((item) =>
      item.title.toLowerCase().includes(keyword)
    );
  }, [loadedCollections, search]);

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
      <div className="flex flex-col gap-[var(--space-3)]">
        <LoadedFilterNotice
          loadedCount={loadedCollections.length}
          total={total}
          hasFilters={hasSearch}
        />

        <ResourceList<Collection>
          title="Danh sách bộ sưu tập"
          subtitle="Nhóm sản phẩm theo chủ đề hoặc danh mục trưng bày"
          primaryAction={{
            label: "Thêm bộ sưu tập",
            onClick: () => navigate("/collections/new"),
          }}
          items={filteredCollections}
          columns={columns}
          rowKey="_id"
          onRowClick={(collection) => navigate(`/collections/${collection._id}`)}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Tìm bộ sưu tập theo tên..."
          toolbarActions={
            <Badge tone="neutral" className="whitespace-nowrap">
              Tổng: {formatNumber(total)}
            </Badge>
          }
          page={page}
          pageSize={PAGE_SIZE}
          total={total}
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
                  onClick: () => setSearch(""),
                }
              : {
                  label: "Thêm bộ sưu tập",
                  onClick: () => navigate("/collections/new"),
                },
          }}
        />
      </div>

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
