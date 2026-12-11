import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";
import { Badge, Button, ResourceList, type BadgeTone, type TableColumn } from "@shoptify/ui";
import { isForbiddenError } from "../components/ErrorAlert";
import { api } from "../lib/api";
import {
  formatVnDateTime,
  getErrorMessage,
  getPlanLabel,
  getSubscriptionStatusMeta,
} from "../lib/format";
import { viResourceListLabels } from "../lib/ui-labels";
import type { PlatformAuditItem } from "../types";
import { ForbiddenPage } from "./ForbiddenPage";

function getAuditActionMeta(action: string): {
  label: string;
  tone: BadgeTone;
} {
  switch (action) {
    case "suspend":
      return { label: "Khóa tổ chức", tone: "danger" };
    case "unsuspend":
      return { label: "Mở khóa", tone: "success" };
    case "set-subscription":
      return { label: "Cấp gói thủ công", tone: "info" };
    default:
      return { label: action || "Thao tác", tone: "neutral" };
  }
}

function formatAuditDetail(item: PlatformAuditItem): string {
  const detail = item.detail;
  if (!detail) return "—";

  if (item.action === "suspend") {
    const reason = typeof detail.reason === "string" ? detail.reason : "";
    return reason ? `Lý do: ${reason}` : "Khóa tổ chức";
  }

  if (item.action === "unsuspend") {
    return "Khôi phục hoạt động tổ chức";
  }

  if (item.action === "set-subscription") {
    const parts: string[] = [];
    if (typeof detail.planKey === "string") {
      parts.push(`Gói: ${getPlanLabel(detail.planKey)}`);
    }
    if (typeof detail.status === "string") {
      parts.push(`Trạng thái: ${getSubscriptionStatusMeta(detail.status).label}`);
    }
    if (typeof detail.trialEndsAt === "string") {
      parts.push(`Hết dùng thử: ${formatVnDateTime(detail.trialEndsAt)}`);
    }
    if (typeof detail.currentPeriodEnd === "string") {
      parts.push(`Hết hạn kỳ: ${formatVnDateTime(detail.currentPeriodEnd)}`);
    }
    return parts.join(" · ") || "Cập nhật gói dịch vụ";
  }

  return JSON.stringify(detail);
}

export function PlatformAuditPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const orgIdParam = (searchParams.get("orgId") || "").trim();
  const [search, setSearch] = useState("");

  const auditQuery = useQuery({
    queryKey: ["platform", "audit", orgIdParam],
    queryFn: () =>
      api.getPlatformAudit({
        orgId: orgIdParam || undefined,
        limit: 100,
      }),
  });

  const orgsQuery = useQuery({
    queryKey: ["platform", "orgs", "audit-options"],
    queryFn: () => api.getPlatformOrgs({ limit: 100 }),
  });

  const orgNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const org of orgsQuery.data?.items ?? []) {
      map.set(String(org._id), org.name || "Chưa đặt tên");
    }
    return map;
  }, [orgsQuery.data]);

  const orgFilterOptions = useMemo(() => {
    const options = [{ label: "Tất cả tổ chức", value: "" }];
    const items = orgsQuery.data?.items ?? [];
    for (const org of items) {
      options.push({
        label: org.name ? `${org.name} (${String(org._id).slice(-6)})` : String(org._id),
        value: String(org._id),
      });
    }
    if (orgIdParam && !items.some((org) => String(org._id) === orgIdParam)) {
      options.push({
        label: `Tổ chức #${orgIdParam.slice(-6)}`,
        value: orgIdParam,
      });
    }
    return options;
  }, [orgsQuery.data, orgIdParam]);

  const filteredItems = useMemo(() => {
    const items = auditQuery.data ?? [];
    const keyword = search.trim().toLowerCase();
    if (!keyword) return items;

    return items.filter((item) => {
      const orgName = (orgNameMap.get(String(item.orgId)) || "").toLowerCase();
      const detailText = formatAuditDetail(item).toLowerCase();
      return (
        item.adminEmail.toLowerCase().includes(keyword) ||
        String(item.orgId).toLowerCase().includes(keyword) ||
        orgName.includes(keyword) ||
        detailText.includes(keyword)
      );
    });
  }, [auditQuery.data, search, orgNameMap]);

  if (auditQuery.isError && isForbiddenError(auditQuery.error)) {
    return <ForbiddenPage message={auditQuery.error.message} />;
  }

  const handleOrgFilterChange = (nextOrgId: string) => {
    const next = new URLSearchParams(searchParams);
    if (nextOrgId) {
      next.set("orgId", nextOrgId);
    } else {
      next.delete("orgId");
    }
    setSearchParams(next, { replace: true });
  };

  const columns: TableColumn<PlatformAuditItem>[] = [
    {
      key: "at",
      header: "Thời gian (VN)",
      render: (item) => (
        <span className="whitespace-nowrap text-[var(--color-text)]">
          {formatVnDateTime(item.at) || "—"}
        </span>
      ),
    },
    {
      key: "action",
      header: "Hành động",
      render: (item) => {
        const meta = getAuditActionMeta(item.action);
        return (
          <Badge tone={meta.tone} className="whitespace-nowrap">
            {meta.label}
          </Badge>
        );
      },
    },
    {
      key: "org",
      header: "Tổ chức",
      render: (item) => {
        const orgIdStr = String(item.orgId || "");
        const orgName = orgNameMap.get(orgIdStr);
        return (
          <Link
            to={`/platform/orgs/${orgIdStr}`}
            className="inline-flex min-h-11 items-center break-words font-medium text-[var(--color-accent)] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] md:min-h-0"
          >
            {orgName || `#${orgIdStr.slice(-6)}`}
          </Link>
        );
      },
    },
    {
      key: "adminEmail",
      header: "Quản trị viên",
      render: (item) => (
        <span className="break-all text-[var(--color-text)]">
          {item.adminEmail || "—"}
        </span>
      ),
    },
    {
      key: "detail",
      header: "Chi tiết",
      render: (item) => (
        <span className="break-words text-[var(--color-muted)]">
          {formatAuditDetail(item)}
        </span>
      ),
    },
  ];

  const hasFilters = Boolean(orgIdParam) || Boolean(search.trim());

  return (
    <ResourceList<PlatformAuditItem>
      title="Nhật ký quản trị nền tảng"
      subtitle="Theo dõi thao tác khóa, mở khóa và cấp gói thủ công (giờ Việt Nam)"
      items={filteredItems}
      columns={columns}
      rowKey="_id"
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Tìm theo email quản trị, tên tổ chức hoặc chi tiết..."
      filters={[
        {
          key: "orgId",
          label: "Lọc theo tổ chức",
          value: orgIdParam,
          onChange: handleOrgFilterChange,
          options: orgFilterOptions,
        },
      ]}
      toolbarActions={
        orgIdParam ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => handleOrgFilterChange("")}
          >
            Xóa lọc tổ chức
          </Button>
        ) : undefined
      }
      loading={auditQuery.isPending}
      error={auditQuery.isError ? getErrorMessage(auditQuery.error) : null}
      onRetry={() => auditQuery.refetch()}
      labels={viResourceListLabels}
      emptyState={{
        title: hasFilters
          ? "Không có nhật ký phù hợp"
          : "Chưa có nhật ký nào",
        body: hasFilters
          ? "Không tìm thấy thao tác nào khớp với bộ lọc hiện tại."
          : "Mọi thao tác khóa, mở khóa hoặc cấp gói thủ công sẽ được ghi lại tại đây.",
        action: hasFilters
          ? {
              label: "Xem tất cả nhật ký",
              variant: "secondary",
              onClick: () => {
                setSearch("");
                handleOrgFilterChange("");
              },
            }
          : undefined,
      }}
    />
  );
}
