import type { ResourceFormLabels, ResourceListLabels } from "@shoptify/ui";

export const viResourceListLabels: ResourceListLabels = {
  loading: "Đang tải dữ liệu...",
  retry: "Thử lại",
  previous: "Trước",
  next: "Sau",
  pageSummary: (page, totalPages, totalItems) =>
    `Trang ${page} / ${totalPages} (${totalItems} mục)`,
};

export const viResourceFormLabels: ResourceFormLabels = {
  unsavedChanges: "Chưa lưu thay đổi",
  draftAvailable: "Có bản nháp đã lưu cục bộ cho biểu mẫu này.",
  restoreDraft: "Khôi phục nháp",
  discardDraft: "Xóa nháp",
};
