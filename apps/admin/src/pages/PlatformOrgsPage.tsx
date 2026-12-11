import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { Badge, Button, ResourceList, type TableColumn } from "@shoptify/ui";
import { isForbiddenError } from "../components/ErrorAlert";
import { api } from "../lib/api";
import {
  formatNumber,
  formatVnDateTime,
  getErrorMessage,
  getPlanLabel,
  getSubscriptionStatusMeta,
} from "../lib/format";
import { viResourceListLabels } from "../lib/ui-labels";
import type { PlatformOrgSummary } from "../types";
import { ForbiddenPage } from "./ForbiddenPage";

const PAGE_SIZE = 20;

export function PlatformOrgsPage() {
  const navigate = useNavigate();
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [suspendedOnly, setSuspendedOnly] = useState(false);
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const orgsQuery = useQuery({
    queryKey: ["platform", "orgs", debouncedSearch, page, suspendedOnly],
    queryFn: () =>
      api.getPlatformOrgs({
        q: debouncedSearch,
        page,
        limit: PAGE_SIZE,
        suspended: suspendedOnly,
      }),
  });

  if (orgsQuery.isError && isForbiddenError(orgsQuery.error)) {
    return <ForbiddenPage message={orgsQuery.error.message} />;
  }

  const items = orgsQuery.data?.items ?? [];
  const total = orgsQuery.data?.total ?? 0;
  const hasFilters = Boolean(searchInput.trim()) || suspendedOnly;

  const columns: TableColumn<PlatformOrgSummary>[] = [
    {
      key: "name",
      header: "Tên tổ chức",
      render: (org) => (
        <div className="min-w-0">
          <div className="break-words font-semibold text-[var(--color-text)]">
            {org.name || "Chưa đặt tên"}
          </div>
          <div className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
            {formatNumber(org.memberCount)} thành viên
          </div>
        </div>
      ),
    },
    {
      key: "owner",
      header: "Chủ shop",
      render: (org) => (
        <div className="min-w-0">
          <div className="break-words font-medium text-[var(--color-text)]">
            {org.owner?.name || "—"}
          </div>
          {org.owner?.email && (
            <div className="break-all text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
              {org.owner.email}
            </div>
          )}
        </div>
      ),
    },
    {
      key: "stores",
      header: "Cửa hàng",
      align: "right",
      render: (org) => (
        <span className="whitespace-nowrap text-[var(--color-text)]">
          {formatNumber(org.stores?.length ?? 0)} cửa hàng
        </span>
      ),
    },
    {
      key: "plan",
      header: "Gói",
      render: (org) => {
        const sub = org.subscription;
        if (!sub) {
          return (
            <span className="text-[var(--color-muted)]">Chưa có gói</span>
          );
        }
        const meta = getSubscriptionStatusMeta(sub.status);
        return (
          <div className="flex flex-col items-end gap-[var(--space-1)] md:items-start">
            <span className="font-medium text-[var(--color-text)]">
              {getPlanLabel(sub.planKey)}
            </span>
            <Badge tone={meta.tone} className="whitespace-nowrap">
              {meta.label}
            </Badge>
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Trạng thái",
      render: (org) =>
        org.suspendedAt ? (
          <Badge tone="danger" className="whitespace-nowrap">
            Đã khóa
          </Badge>
        ) : (
          <Badge tone="success" className="whitespace-nowrap">
            Hoạt động
          </Badge>
        ),
    },
    {
      key: "createdAt",
      header: "Ngày tạo",
      render: (org) => (
        <span className="whitespace-nowrap text-[var(--color-muted)]">
          {formatVnDateTime(org.createdAt) || "—"}
        </span>
      ),
    },
    {
      key: "action",
      header: "Chi tiết",
      align: "right",
      render: (org) => (
        <div onClick={(e) => e.stopPropagation()}>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate(`/platform/orgs/${org._id}`)}
          >
            Xem
          </Button>
        </div>
      ),
    },
  ];

  return (
    <ResourceList<PlatformOrgSummary>
      title="Danh sách tổ chức"
      subtitle="Quản lý tất cả tổ chức, cửa hàng và trạng thái hoạt động trên nền tảng"
      items={items}
      columns={columns}
      rowKey="_id"
      onRowClick={(org) => navigate(`/platform/orgs/${org._id}`)}
      searchValue={searchInput}
      onSearchChange={setSearchInput}
      searchPlaceholder="Tìm theo tên tổ chức hoặc email chủ shop..."
      toolbarActions={
        <label className="flex min-h-11 cursor-pointer items-center gap-[var(--space-2)] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-[var(--space-3)] py-[var(--space-2)] text-[length:var(--font-base)] text-[var(--color-text)] hover:bg-[var(--color-bg)] md:min-h-0">
          <input
            type="checkbox"
            checked={suspendedOnly}
            onChange={(e) => {
              setSuspendedOnly(e.target.checked);
              setPage(1);
            }}
            className="h-4 w-4 shrink-0 accent-[var(--color-primary)]"
          />
          <span>Chỉ tổ chức bị khóa</span>
        </label>
      }
      page={page}
      pageSize={PAGE_SIZE}
      total={total}
      onPageChange={setPage}
      loading={orgsQuery.isPending}
      error={orgsQuery.isError ? getErrorMessage(orgsQuery.error) : null}
      onRetry={() => orgsQuery.refetch()}
      labels={viResourceListLabels}
      emptyState={{
        title: hasFilters
          ? "Không tìm thấy tổ chức phù hợp"
          : "Chưa có tổ chức nào",
        body: hasFilters
          ? "Thử thay đổi từ khóa tìm kiếm hoặc bỏ bộ lọc tổ chức bị khóa."
          : "Các tổ chức đăng ký mới trên hệ thống sẽ hiển thị tại đây.",
        action: hasFilters
          ? {
              label: "Xóa bộ lọc",
              variant: "secondary",
              onClick: () => {
                setSearchInput("");
                setDebouncedSearch("");
                setSuspendedOnly(false);
                setPage(1);
              },
            }
          : undefined,
      }}
    />
  );
}
