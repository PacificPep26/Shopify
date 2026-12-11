import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  Select,
  Table,
  type BadgeTone,
  type TableColumn,
} from "@shoptify/ui";
import { ConfirmModal } from "../components/ConfirmModal";
import { ErrorAlert, isForbiddenError } from "../components/ErrorAlert";
import { Textarea } from "../components/Textarea";
import { api } from "../lib/api";
import {
  formatNumber,
  formatVnd,
  formatVnDateTime,
  getPlanLabel,
  getStorefrontUrl,
  getSubscriptionStatusMeta,
} from "../lib/format";
import type {
  PlatformOrgMember,
  PlatformPlanKey,
  PlatformSubscriptionStatus,
  StoreSummary,
} from "../types";
import { ForbiddenPage } from "./ForbiddenPage";

const PLAN_OPTIONS: Array<{ value: PlatformPlanKey; label: string }> = [
  { value: "free", label: "Miễn phí (free)" },
  { value: "trial", label: "Dùng thử (trial)" },
  { value: "basic", label: "Cơ bản (basic)" },
  { value: "pro", label: "Chuyên nghiệp (pro)" },
  { value: "business", label: "Doanh nghiệp (business)" },
];

const STATUS_OPTIONS: Array<{
  value: PlatformSubscriptionStatus;
  label: string;
}> = [
  { value: "active", label: "Đang hoạt động (active)" },
  { value: "trialing", label: "Đang dùng thử (trialing)" },
  { value: "past_due", label: "Quá hạn thanh toán (past_due)" },
  { value: "canceled", label: "Đã hủy (canceled)" },
];

function getRoleMeta(role: string): { label: string; tone: BadgeTone } {
  switch (role) {
    case "owner":
      return { label: "Chủ sở hữu", tone: "info" };
    case "admin":
      return { label: "Quản trị viên", tone: "success" };
    default:
      return { label: "Nhân viên", tone: "neutral" };
  }
}

function toDateInputValue(iso?: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function PlatformOrgDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [suspendModalOpen, setSuspendModalOpen] = useState(false);
  const [suspendReason, setSuspendReason] = useState("");
  const [suspendValidationError, setSuspendValidationError] = useState<
    string | null
  >(null);

  const [unsuspendConfirmOpen, setUnsuspendConfirmOpen] = useState(false);
  const [unsuspendError, setUnsuspendError] = useState<unknown>(null);

  const [planKey, setPlanKey] = useState<PlatformPlanKey>("basic");
  const [subStatus, setSubStatus] =
    useState<PlatformSubscriptionStatus>("active");
  const [expiryDate, setExpiryDate] = useState("");
  const [subConfirmOpen, setSubConfirmOpen] = useState(false);
  const [subSuccessNotice, setSubSuccessNotice] = useState<string | null>(null);
  const [subError, setSubError] = useState<unknown>(null);

  const orgQuery = useQuery({
    queryKey: ["platform", "org", id],
    queryFn: () => api.getPlatformOrg(id!),
    enabled: Boolean(id),
  });

  useEffect(() => {
    const sub = orgQuery.data?.subscription;
    if (!sub) return;
    if (
      sub.planKey === "free" ||
      sub.planKey === "trial" ||
      sub.planKey === "basic" ||
      sub.planKey === "pro" ||
      sub.planKey === "business"
    ) {
      setPlanKey(sub.planKey);
    }
    if (
      sub.status === "active" ||
      sub.status === "trialing" ||
      sub.status === "past_due" ||
      sub.status === "canceled"
    ) {
      setSubStatus(sub.status);
    }
    const rawDate =
      sub.status === "trialing"
        ? sub.trialEndsAt || sub.currentPeriodEnd
        : sub.currentPeriodEnd || sub.trialEndsAt;
    setExpiryDate(toDateInputValue(rawDate));
  }, [orgQuery.data?.subscription]);

  const invalidatePlatformQueries = () => {
    void queryClient.invalidateQueries({ queryKey: ["platform", "org", id] });
    void queryClient.invalidateQueries({ queryKey: ["platform", "orgs"] });
    void queryClient.invalidateQueries({ queryKey: ["platform", "stats"] });
    void queryClient.invalidateQueries({ queryKey: ["platform", "audit"] });
  };

  const suspendMutation = useMutation({
    mutationFn: (reason: string) => api.suspendPlatformOrg(id!, reason),
    onSuccess: () => {
      setSuspendModalOpen(false);
      setSuspendReason("");
      setSuspendValidationError(null);
      invalidatePlatformQueries();
    },
  });

  const unsuspendMutation = useMutation({
    mutationFn: () => api.unsuspendPlatformOrg(id!),
    onSuccess: () => {
      setUnsuspendConfirmOpen(false);
      setUnsuspendError(null);
      invalidatePlatformQueries();
    },
    onError: (err) => {
      setUnsuspendConfirmOpen(false);
      setUnsuspendError(err);
    },
  });

  const subscriptionMutation = useMutation({
    mutationFn: () => {
      const payload: {
        planKey: PlatformPlanKey;
        status: PlatformSubscriptionStatus;
        trialEndsAt?: string;
        currentPeriodEnd?: string;
      } = {
        planKey,
        status: subStatus,
      };
      if (expiryDate.trim()) {
        const iso = new Date(`${expiryDate.trim()}T23:59:59+07:00`).toISOString();
        if (subStatus === "trialing") {
          payload.trialEndsAt = iso;
        } else {
          payload.currentPeriodEnd = iso;
        }
      }
      return api.setPlatformOrgSubscription(id!, payload);
    },
    onSuccess: () => {
      setSubConfirmOpen(false);
      setSubError(null);
      setSubSuccessNotice("Đã cập nhật gói dịch vụ cho tổ chức thành công.");
      invalidatePlatformQueries();
    },
    onError: (err) => {
      setSubConfirmOpen(false);
      setSubSuccessNotice(null);
      setSubError(err);
    },
  });

  if (orgQuery.isPending) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col gap-[var(--space-4)]"
      >
        <span className="sr-only">Đang tải thông tin tổ chức...</span>
        <div className="h-40 animate-pulse motion-reduce:animate-none rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]" />
        <div className="h-56 animate-pulse motion-reduce:animate-none rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]" />
      </div>
    );
  }

  if (orgQuery.isError) {
    if (isForbiddenError(orgQuery.error)) {
      return <ForbiddenPage message={orgQuery.error.message} />;
    }
    return (
      <Card title="Chi tiết tổ chức">
        <div className="flex flex-col gap-[var(--space-3)]">
          <ErrorAlert
            error={orgQuery.error}
            onRetry={() => orgQuery.refetch()}
          />
          <div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate("/platform/orgs")}
            >
              Quay lại danh sách
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  const org = orgQuery.data;
  const subMeta = getSubscriptionStatusMeta(org.subscription?.status);
  const subEnd =
    org.subscription?.status === "trialing"
      ? org.subscription?.trialEndsAt || org.subscription?.currentPeriodEnd
      : org.subscription?.currentPeriodEnd || org.subscription?.trialEndsAt;

  const storeColumns: TableColumn<StoreSummary>[] = [
    {
      key: "name",
      header: "Tên cửa hàng",
      render: (store) => (
        <span className="break-words font-medium text-[var(--color-text)]">
          {store.name || "Chưa đặt tên"}
        </span>
      ),
    },
    {
      key: "slug",
      header: "Đường dẫn",
      render: (store) => (
        <span className="break-all text-[var(--color-muted)]">
          /{store.slug}
        </span>
      ),
    },
    {
      key: "link",
      header: "Storefront",
      align: "right",
      render: (store) => (
        <a
          href={getStorefrontUrl(store.slug)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-[var(--space-3)] py-[var(--space-1)] font-medium text-[length:var(--font-base)] text-[var(--color-accent)] hover:bg-[var(--color-bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] md:min-h-0"
        >
          Mở /{store.slug}
        </a>
      ),
    },
  ];

  const memberColumns: TableColumn<PlatformOrgMember>[] = [
    {
      key: "email",
      header: "Email",
      render: (member) => (
        <span className="break-all font-medium text-[var(--color-text)]">
          {member.email || "—"}
        </span>
      ),
    },
    {
      key: "role",
      header: "Vai trò",
      align: "right",
      render: (member) => {
        const meta = getRoleMeta(member.role);
        return (
          <Badge tone={meta.tone} className="whitespace-nowrap">
            {meta.label}
          </Badge>
        );
      },
    },
  ];

  const handleSuspendSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = suspendReason.trim();
    if (!trimmed) {
      setSuspendValidationError("Vui lòng nhập lý do khóa tổ chức.");
      return;
    }
    setSuspendValidationError(null);
    suspendMutation.mutate(trimmed);
  };

  const handleSubscriptionSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubSuccessNotice(null);
    setSubError(null);
    setSubConfirmOpen(true);
  };

  return (
    <>
      <div className="flex flex-col gap-[var(--space-6)]">
        <div className="flex flex-wrap items-center justify-between gap-[var(--space-3)]">
          <div className="flex flex-wrap items-center gap-[var(--space-2)]">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate("/platform/orgs")}
            >
              ← Danh sách tổ chức
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate(`/platform/audit?orgId=${org._id}`)}
            >
              Xem nhật ký
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-[var(--space-2)]">
            {org.suspendedAt ? (
              <Button
                variant="primary"
                onClick={() => {
                  setUnsuspendError(null);
                  setUnsuspendConfirmOpen(true);
                }}
              >
                Mở khóa
              </Button>
            ) : (
              <Button
                variant="danger"
                onClick={() => {
                  setSuspendReason("");
                  setSuspendValidationError(null);
                  suspendMutation.reset();
                  setSuspendModalOpen(true);
                }}
              >
                Khóa tổ chức
              </Button>
            )}
          </div>
        </div>

        {unsuspendError != null && <ErrorAlert error={unsuspendError} />}

        {org.suspendedAt && (
          <div
            role="status"
            className="flex flex-col gap-[var(--space-1)] rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-danger)_35%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_8%,var(--color-surface))] p-[var(--space-4)] text-[length:var(--font-base)] text-[var(--color-danger)]"
          >
            <div className="flex flex-wrap items-center gap-[var(--space-2)]">
              <Badge tone="danger">Đã khóa</Badge>
              <span className="font-semibold">
                Tổ chức đang bị tạm khóa lúc{" "}
                {formatVnDateTime(org.suspendedAt) || "—"}
              </span>
            </div>
            {org.suspendReason && (
              <p className="break-words text-[var(--color-text)]">
                Lý do: <strong>{org.suspendReason}</strong>
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 gap-[var(--space-4)] lg:grid-cols-2">
          <Card
            title={org.name || "Chưa đặt tên"}
            subtitle="Thông tin cơ bản của tổ chức"
            actions={
              org.suspendedAt ? (
                <Badge tone="danger">Đã khóa</Badge>
              ) : (
                <Badge tone="success">Hoạt động</Badge>
              )
            }
          >
            <dl className="flex flex-col gap-[var(--space-3)] text-[length:var(--font-base)]">
              <div className="flex flex-wrap items-start justify-between gap-[var(--space-2)]">
                <dt className="text-[var(--color-muted)]">Mã tổ chức</dt>
                <dd className="break-all text-right font-mono text-[length:calc(var(--font-base)*0.857)] text-[var(--color-text)]">
                  {org._id}
                </dd>
              </div>
              <div className="flex flex-wrap items-start justify-between gap-[var(--space-2)]">
                <dt className="text-[var(--color-muted)]">Chủ shop</dt>
                <dd className="min-w-0 break-all text-right font-medium text-[var(--color-text)]">
                  {org.owner?.name ? `${org.owner.name} — ` : ""}
                  {org.owner?.email || "—"}
                </dd>
              </div>
              <div className="flex flex-wrap items-start justify-between gap-[var(--space-2)]">
                <dt className="text-[var(--color-muted)]">Ngày tạo</dt>
                <dd className="text-right font-medium text-[var(--color-text)]">
                  {formatVnDateTime(org.createdAt) || "—"}
                </dd>
              </div>
              <div className="flex flex-wrap items-start justify-between gap-[var(--space-2)]">
                <dt className="text-[var(--color-muted)]">Thành viên</dt>
                <dd className="text-right font-medium text-[var(--color-text)]">
                  {formatNumber(org.memberCount)} người
                </dd>
              </div>
            </dl>
          </Card>

          <Card
            title="Doanh thu 30 ngày & Gói hiện tại"
            subtitle="Tổng hợp đơn hàng hợp lệ trong 30 ngày gần nhất"
            actions={
              org.subscription ? (
                <Badge tone={subMeta.tone}>{subMeta.label}</Badge>
              ) : undefined
            }
          >
            <dl className="flex flex-col gap-[var(--space-3)] text-[length:var(--font-base)]">
              <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
                <dt className="text-[var(--color-muted)]">Doanh thu 30 ngày</dt>
                <dd className="whitespace-nowrap font-semibold text-[length:var(--font-title)] text-[var(--color-text)]">
                  {formatVnd(org.last30d.revenue)}
                </dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
                <dt className="text-[var(--color-muted)]">Đơn hàng 30 ngày</dt>
                <dd className="font-medium text-[var(--color-text)]">
                  {formatNumber(org.last30d.orders)} đơn
                </dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)] border-t border-[var(--color-border)] pt-[var(--space-3)]">
                <dt className="text-[var(--color-muted)]">Gói hiện tại</dt>
                <dd className="font-semibold text-[var(--color-text)]">
                  {getPlanLabel(org.subscription?.planKey)}
                </dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
                <dt className="text-[var(--color-muted)]">Ngày hết hạn</dt>
                <dd className="text-[var(--color-text)]">
                  {subEnd ? formatVnDateTime(subEnd) : "Không giới hạn / Chưa đặt"}
                </dd>
              </div>
            </dl>
          </Card>
        </div>

        <div className="grid grid-cols-1 gap-[var(--space-4)] lg:grid-cols-2">
          <Card
            title="Danh sách cửa hàng"
            subtitle="Mở storefront công khai trong tab mới"
            padding="none"
          >
            {org.stores.length === 0 ? (
              <EmptyState
                title="Chưa có cửa hàng"
                body="Tổ chức này hiện chưa có cửa hàng nào."
              />
            ) : (
              <Table
                columns={storeColumns}
                data={org.stores}
                rowKey="_id"
                className="p-[var(--space-3)] md:p-0"
              />
            )}
          </Card>

          <Card
            title="Thành viên & Vai trò"
            subtitle="Danh sách tài khoản thuộc tổ chức"
            padding="none"
          >
            {org.members.length === 0 ? (
              <EmptyState
                title="Chưa có thành viên"
                body="Không tìm thấy thành viên nào trong tổ chức."
              />
            ) : (
              <Table
                columns={memberColumns}
                data={org.members}
                rowKey={(m, idx) => `${m.email || "member"}-${idx}`}
                className="p-[var(--space-3)] md:p-0"
              />
            )}
          </Card>
        </div>

        <Card
          title="Cấp gói thủ công"
          subtitle="Thay đổi gói dịch vụ, trạng thái và ngày hết hạn cho tổ chức (có ghi nhật ký)"
        >
          <form
            onSubmit={handleSubscriptionSubmit}
            className="flex flex-col gap-[var(--space-4)]"
          >
            {subError != null && <ErrorAlert error={subError} />}

            {subSuccessNotice && (
              <div
                role="status"
                className="rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-success)_10%,var(--color-surface))] px-[var(--space-4)] py-[var(--space-3)] text-[length:var(--font-base)] text-[var(--color-success)]"
              >
                {subSuccessNotice}
              </div>
            )}

            <div className="grid grid-cols-1 gap-[var(--space-4)] md:grid-cols-3">
              <Select
                label="Gói dịch vụ"
                value={planKey}
                disabled={subscriptionMutation.isPending}
                onChange={(e) => setPlanKey(e.target.value as PlatformPlanKey)}
                options={PLAN_OPTIONS}
              />

              <Select
                label="Trạng thái"
                value={subStatus}
                disabled={subscriptionMutation.isPending}
                onChange={(e) =>
                  setSubStatus(e.target.value as PlatformSubscriptionStatus)
                }
                options={STATUS_OPTIONS}
              />

              <Input
                label="Ngày hết hạn"
                type="date"
                value={expiryDate}
                disabled={subscriptionMutation.isPending}
                onChange={(e) => setExpiryDate(e.target.value)}
                hint="Để trống nếu giữ nguyên hoặc không đặt ngày hết hạn"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-[var(--space-2)]">
              <Button
                type="submit"
                variant="primary"
                loading={subscriptionMutation.isPending}
              >
                Cập nhật gói
              </Button>
            </div>
          </form>
        </Card>
      </div>

      <Modal
        open={suspendModalOpen}
        onClose={() => !suspendMutation.isPending && setSuspendModalOpen(false)}
        title="Khóa tổ chức"
        closeLabel="Đóng"
        size="md"
        footer={
          <>
            <Button
              variant="secondary"
              disabled={suspendMutation.isPending}
              onClick={() => setSuspendModalOpen(false)}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              form="suspend-org-form"
              variant="danger"
              loading={suspendMutation.isPending}
            >
              Xác nhận khóa
            </Button>
          </>
        }
      >
        <form
          id="suspend-org-form"
          onSubmit={handleSuspendSubmit}
          className="flex flex-col gap-[var(--space-4)]"
        >
          <div
            role="alert"
            className="rounded-[var(--radius-sm)] border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_8%,var(--color-surface))] p-[var(--space-3)] text-[length:var(--font-base)] text-[var(--color-danger)]"
          >
            Hậu quả khi khóa: chủ shop và nhân viên không đăng nhập được, cửa
            hàng ngừng hoạt động.
          </div>

          {(suspendValidationError || suspendMutation.error) && (
            <ErrorAlert
              error={suspendValidationError ?? suspendMutation.error}
            />
          )}

          <Textarea
            label="Lý do khóa"
            placeholder="Nhập lý do khóa tổ chức (bắt buộc)..."
            value={suspendReason}
            disabled={suspendMutation.isPending}
            maxLength={300}
            onChange={(e) => {
              setSuspendReason(e.target.value);
              if (suspendValidationError) setSuspendValidationError(null);
            }}
            required
          />
        </form>
      </Modal>

      <ConfirmModal
        open={unsuspendConfirmOpen}
        title="Mở khóa tổ chức"
        description={`Bạn có chắc muốn mở khóa tổ chức "${org.name}"? Chủ shop, nhân viên và các cửa hàng sẽ hoạt động trở lại bình thường.`}
        confirmLabel="Mở khóa"
        loading={unsuspendMutation.isPending}
        onClose={() => setUnsuspendConfirmOpen(false)}
        onConfirm={() => unsuspendMutation.mutate()}
      />

      <ConfirmModal
        open={subConfirmOpen}
        title="Xác nhận cấp gói thủ công"
        description={`Áp dụng gói "${getPlanLabel(planKey)}" với trạng thái "${getSubscriptionStatusMeta(subStatus).label}"${expiryDate ? ` (hết hạn ${expiryDate})` : ""} cho tổ chức "${org.name}"?`}
        confirmLabel="Xác nhận"
        loading={subscriptionMutation.isPending}
        onClose={() => setSubConfirmOpen(false)}
        onConfirm={() => subscriptionMutation.mutate()}
      />
    </>
  );
}
