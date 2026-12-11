import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge, Button, ResourceList, type TableColumn } from "@shoptify/ui";
import { ConfirmModal } from "../components/ConfirmModal";
import { LoadedFilterNotice } from "../components/LoadedFilterNotice";
import { ApiError, api } from "../lib/api";
import { formatDateTime, formatNumber, getErrorMessage } from "../lib/format";
import { viResourceListLabels } from "../lib/ui-labels";
import type { ContentPage, ContentPagePayload } from "../types";

const PAGE_SIZE = 25;

const SAMPLE_PAGES: ContentPagePayload[] = [
  {
    title: "Giới thiệu",
    handle: "gioi-thieu",
    published: true,
    body: [
      "Chào mừng bạn đến với cửa hàng của chúng tôi.",
      "",
      "Chúng tôi cam kết mang đến những sản phẩm chất lượng, nguồn gốc rõ ràng và dịch vụ tận tâm.",
      "Hãy sửa nội dung này để kể câu chuyện thương hiệu và giá trị riêng của cửa hàng bạn.",
    ].join("\n"),
  },
  {
    title: "Chính sách đổi trả",
    handle: "chinh-sach-doi-tra",
    published: true,
    body: [
      "1. Thời gian áp dụng: Hỗ trợ đổi trả trong vòng 7 ngày kể từ ngày nhận hàng.",
      "2. Điều kiện đổi trả: Sản phẩm còn nguyên tem mác, chưa qua sử dụng và đầy đủ phụ kiện.",
      "3. Cách thức liên hệ: Vui lòng nhắn tin hoặc gọi hotline để được hướng dẫn đổi trả nhanh chóng.",
    ].join("\n"),
  },
  {
    title: "Chính sách bảo mật",
    handle: "chinh-sach-bao-mat",
    published: true,
    body: [
      "Chúng tôi tôn trọng và bảo mật tuyệt đối thông tin cá nhân của khách hàng.",
      "",
      "Thông tin như họ tên, số điện thoại, email và địa chỉ chỉ được sử dụng để xử lý đơn hàng và hỗ trợ giao nhận.",
      "Chúng tôi không chia sẻ thông tin khách hàng cho bên thứ ba ngoài đơn vị vận chuyển.",
    ].join("\n"),
  },
  {
    title: "Liên hệ",
    handle: "lien-he",
    published: true,
    body: [
      "Nếu bạn cần tư vấn sản phẩm hoặc kiểm tra đơn hàng, vui lòng liên hệ với chúng tôi:",
      "- Điện thoại / Zalo: 0900 000 000",
      "- Email: hotro@cuahangcuaban.vn",
      "- Giờ làm việc: 08:30 – 21:00 hằng ngày",
    ].join("\n"),
  },
];

export function PagesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<ContentPage | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [sampleNotice, setSampleNotice] = useState<string | null>(null);

  const pagesQuery = useQuery({
    queryKey: ["pages", "page", page],
    queryFn: () => api.getPagesPage({ page, limit: PAGE_SIZE }),
  });

  const loadedPages = pagesQuery.data?.items ?? [];
  const total = pagesQuery.data?.total ?? loadedPages.length;

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deletePage(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pages"] });
      setDeleteTarget(null);
      setActionError(null);
    },
    onError: (err) => {
      setActionError(getErrorMessage(err));
    },
  });

  const createSamplesMutation = useMutation({
    mutationFn: async () => {
      let created = 0;
      let skipped = 0;
      for (const sample of SAMPLE_PAGES) {
        try {
          await api.createPage(sample);
          created += 1;
        } catch (err) {
          if (err instanceof ApiError && err.status === 409) {
            skipped += 1;
          } else {
            throw err;
          }
        }
      }
      return { created, skipped };
    },
    onMutate: () => {
      setActionError(null);
      setSampleNotice(null);
    },
    onSuccess: ({ created, skipped }) => {
      queryClient.invalidateQueries({ queryKey: ["pages"] });
      if (created === 0) {
        setSampleNotice(
          "Tất cả 4 trang mẫu (Giới thiệu, Chính sách đổi trả, Chính sách bảo mật, Liên hệ) đã tồn tại."
        );
      } else if (skipped > 0) {
        setSampleNotice(
          `Đã tạo ${created} trang mẫu mới (bỏ qua ${skipped} trang đã tồn tại).`
        );
      } else {
        setSampleNotice("Đã tạo nhanh 4 trang mẫu tiếng Việt.");
      }
    },
    onError: (err) => {
      setActionError(getErrorMessage(err));
    },
  });

  const filteredPages = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return loadedPages.filter((item) => {
      if (statusFilter === "published" && !item.published) return false;
      if (statusFilter === "hidden" && item.published) return false;
      if (!keyword) return true;
      return (
        item.title.toLowerCase().includes(keyword) ||
        item.handle.toLowerCase().includes(keyword)
      );
    });
  }, [loadedPages, search, statusFilter]);

  const columns: TableColumn<ContentPage>[] = [
    {
      key: "title",
      header: "Tiêu đề",
      render: (item) => (
        <div className="min-w-0">
          <div className="break-words font-medium text-[var(--color-text)]">
            {item.title}
          </div>
          <div className="break-all text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
            /pages/{item.handle}
          </div>
        </div>
      ),
    },
    {
      key: "published",
      header: "Hiển thị",
      render: (item) => (
        <Badge tone={item.published ? "success" : "neutral"}>
          {item.published ? "Đang hiển thị" : "Đang ẩn"}
        </Badge>
      ),
    },
    {
      key: "updatedAt",
      header: "Cập nhật",
      render: (item) => (
        <span className="whitespace-nowrap text-[var(--color-muted)]">
          {formatDateTime(item.updatedAt ?? item.createdAt) || "—"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Thao tác",
      align: "right",
      render: (item) => (
        <div
          className="flex items-center justify-end gap-[var(--space-2)]"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate(`/pages/${item._id}`)}
          >
            Sửa
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() => {
              setActionError(null);
              setDeleteTarget(item);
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
      <div className="flex flex-col gap-[var(--space-4)]">
        {sampleNotice && (
          <div
            role="status"
            className="rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-success)_10%,var(--color-surface))] px-[var(--space-4)] py-[var(--space-3)] text-[length:var(--font-base)] text-[var(--color-success)]"
          >
            {sampleNotice}
          </div>
        )}

        <LoadedFilterNotice
          loadedCount={loadedPages.length}
          total={total}
          hasFilters={hasFilters}
        />

        <ResourceList<ContentPage>
          title="Trang nội dung"
          subtitle="Tạo và quản lý trang Giới thiệu, Chính sách, Liên hệ cho cửa hàng"
          primaryAction={
            <div className="flex flex-wrap items-center gap-[var(--space-2)]">
              <Button
                variant="secondary"
                loading={createSamplesMutation.isPending}
                onClick={() => createSamplesMutation.mutate()}
              >
                Tạo nhanh trang mẫu
              </Button>
              <Button
                variant="primary"
                onClick={() => navigate("/pages/new")}
              >
                Thêm trang
              </Button>
            </div>
          }
          items={filteredPages}
          columns={columns}
          rowKey="_id"
          onRowClick={(item) => navigate(`/pages/${item._id}`)}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Tìm theo tiêu đề hoặc đường dẫn..."
          filters={[
            {
              key: "status",
              label: "Trạng thái",
              value: statusFilter,
              onChange: setStatusFilter,
              options: [
                { label: "Tất cả", value: "all" },
                { label: "Đang hiển thị", value: "published" },
                { label: "Đang ẩn", value: "hidden" },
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
          loading={pagesQuery.isPending}
          error={
            actionError ??
            (pagesQuery.isError ? getErrorMessage(pagesQuery.error) : null)
          }
          onRetry={() => pagesQuery.refetch()}
          labels={viResourceListLabels}
          emptyState={{
            title: hasFilters
              ? "Không tìm thấy trang phù hợp"
              : "Chưa có trang nội dung nào",
            body: hasFilters
              ? "Thử đổi từ khóa tìm kiếm hoặc bộ lọc trạng thái."
              : "Tạo trang giới thiệu, chính sách đổi trả, bảo mật hoặc dùng nút Tạo nhanh trang mẫu.",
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
                  label: "Thêm trang",
                  onClick: () => navigate("/pages/new"),
                },
            secondaryAction: hasFilters
              ? undefined
              : {
                  label: "Tạo nhanh trang mẫu",
                  variant: "secondary",
                  loading: createSamplesMutation.isPending,
                  onClick: () => createSamplesMutation.mutate(),
                },
          }}
        />
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Xóa trang nội dung"
        description={`Bạn có chắc muốn xóa trang "${deleteTarget?.title ?? ""}"?`}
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
