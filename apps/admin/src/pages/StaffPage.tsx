import { useMemo, useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
import { ApiError, api } from "../lib/api";
import { formatDateTime, getErrorMessage } from "../lib/format";
import { useSession } from "../lib/session";
import type {
  StaffInvite,
  StaffMember,
  StaffPermission,
  StoreSummary,
} from "../types";
import { ForbiddenPage } from "./ForbiddenPage";

const PERMISSION_OPTIONS: Array<{ value: StaffPermission; label: string }> = [
  { value: "products", label: "Sản phẩm, Tồn kho & Bộ sưu tập" },
  { value: "orders", label: "Đơn hàng, Đơn nháp & Giỏ bỏ dở" },
  { value: "customers", label: "Khách hàng" },
  { value: "discounts", label: "Giảm giá" },
  { value: "theme", label: "Giao diện" },
  { value: "settings", label: "Cài đặt" },
];

const PERMISSION_LABELS: Record<StaffPermission, string> = Object.fromEntries(
  PERMISSION_OPTIONS.map((item) => [item.value, item.label])
) as Record<StaffPermission, string>;

const DEFAULT_STAFF_PERMISSIONS: StaffPermission[] = [
  "products",
  "orders",
  "customers",
];

function getRoleMeta(role: string): { label: string; tone: BadgeTone } {
  switch (role) {
    case "owner":
      return { label: "Chủ sở hữu", tone: "info" };
    case "admin":
      return { label: "Quản trị viên", tone: "success" };
    case "staff":
    default:
      return { label: "Nhân viên", tone: "neutral" };
  }
}

function formatStoreScope(
  storeIds: string[] | undefined,
  storeMap: Map<string, StoreSummary>
): string {
  if (!storeIds || storeIds.length === 0) {
    return "Tất cả cửa hàng";
  }
  return storeIds
    .map((id) => storeMap.get(String(id))?.name || `#${String(id).slice(-6)}`)
    .join(", ");
}

function AccessControls({
  role,
  onRoleChange,
  permissions,
  onTogglePermission,
  allStores,
  onAllStoresChange,
  selectedStoreIds,
  onToggleStore,
  stores,
  disabled,
}: {
  role: "admin" | "staff";
  onRoleChange: (role: "admin" | "staff") => void;
  permissions: StaffPermission[];
  onTogglePermission: (perm: StaffPermission) => void;
  allStores: boolean;
  onAllStoresChange: (val: boolean) => void;
  selectedStoreIds: string[];
  onToggleStore: (storeId: string) => void;
  stores: StoreSummary[];
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-col gap-[var(--space-4)]">
      <Select
        label="Vai trò"
        value={role}
        disabled={disabled}
        onChange={(e) =>
          onRoleChange(e.target.value === "admin" ? "admin" : "staff")
        }
        options={[
          { label: "Nhân viên (phân quyền chi tiết)", value: "staff" },
          {
            label: "Quản trị viên (toàn quyền trừ Thanh toán gói)",
            value: "admin",
          },
        ]}
      />

      {role === "staff" && (
        <div className="flex flex-col gap-[var(--space-2)]">
          <span className="font-medium text-[length:var(--font-base)] text-[var(--color-text)]">
            Quyền hạn truy cập
          </span>
          <div className="flex flex-col gap-[var(--space-2)]">
            {PERMISSION_OPTIONS.map((opt) => (
              <label
                key={opt.value}
                className="flex min-h-11 cursor-pointer items-center gap-[var(--space-3)] rounded-[var(--radius-sm)] border border-[var(--color-border)] px-[var(--space-3)] py-[var(--space-2)] hover:bg-[var(--color-bg)] md:min-h-0"
              >
                <input
                  type="checkbox"
                  checked={permissions.includes(opt.value)}
                  disabled={disabled}
                  onChange={() => onTogglePermission(opt.value)}
                  className="h-4 w-4 shrink-0 accent-[var(--color-primary)]"
                />
                <span className="text-[length:var(--font-base)] text-[var(--color-text)]">
                  {opt.label}
                </span>
              </label>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-[var(--space-2)]">
        <span className="font-medium text-[length:var(--font-base)] text-[var(--color-text)]">
          Cửa hàng được phép vào
        </span>
        <label className="flex min-h-11 cursor-pointer items-center gap-[var(--space-3)] rounded-[var(--radius-sm)] border border-[var(--color-border)] px-[var(--space-3)] py-[var(--space-2)] hover:bg-[var(--color-bg)] md:min-h-0">
          <input
            type="checkbox"
            checked={allStores}
            disabled={disabled}
            onChange={(e) => onAllStoresChange(e.target.checked)}
            className="h-4 w-4 shrink-0 accent-[var(--color-primary)]"
          />
          <span className="font-medium text-[length:var(--font-base)] text-[var(--color-text)]">
            Tất cả cửa hàng trong tổ chức
          </span>
        </label>

        {!allStores && stores.length > 0 && (
          <div className="flex flex-col gap-[var(--space-2)] pl-[var(--space-3)]">
            {stores.map((st) => (
              <label
                key={st._id}
                className="flex min-h-11 cursor-pointer items-center gap-[var(--space-3)] rounded-[var(--radius-sm)] border border-[var(--color-border)] px-[var(--space-3)] py-[var(--space-2)] hover:bg-[var(--color-bg)] md:min-h-0"
              >
                <input
                  type="checkbox"
                  checked={selectedStoreIds.includes(String(st._id))}
                  disabled={disabled}
                  onChange={() => onToggleStore(String(st._id))}
                  className="h-4 w-4 shrink-0 accent-[var(--color-primary)]"
                />
                <span className="truncate text-[length:var(--font-base)] text-[var(--color-text)]">
                  {st.name}
                </span>
              </label>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function StaffPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { me, hasAccess } = useSession();

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"admin" | "staff">("staff");
  const [invitePermissions, setInvitePermissions] = useState<StaffPermission[]>(
    DEFAULT_STAFF_PERMISSIONS
  );
  const [inviteAllStores, setInviteAllStores] = useState(true);
  const [inviteStoreIds, setInviteStoreIds] = useState<string[]>([]);
  const [inviteValidationError, setInviteValidationError] = useState<
    string | null
  >(null);

  const [createdInviteLink, setCreatedInviteLink] = useState<{
    email: string;
    url: string;
    expiresInDays: number;
  } | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const [editTarget, setEditTarget] = useState<StaffMember | null>(null);
  const [editRole, setEditRole] = useState<"admin" | "staff">("staff");
  const [editPermissions, setEditPermissions] = useState<StaffPermission[]>([]);
  const [editAllStores, setEditAllStores] = useState(true);
  const [editStoreIds, setEditStoreIds] = useState<string[]>([]);
  const [editValidationError, setEditValidationError] = useState<string | null>(
    null
  );

  const [deleteTarget, setDeleteTarget] = useState<StaffMember | null>(null);
  const [actionError, setActionError] = useState<unknown>(null);
  const [policyNotice, setPolicyNotice] = useState<string | null>(null);
  const [policyError, setPolicyError] = useState<unknown>(null);

  const staffQuery = useQuery({
    queryKey: ["staff"],
    queryFn: api.getStaff,
  });

  const policyMutation = useMutation({
    mutationFn: (required: boolean) => api.updateOrgTwoFactorPolicy(required),
    onSuccess: (res) => {
      setPolicyError(null);
      setPolicyNotice(
        res.require2fa
          ? "Đã bật bắt buộc xác thực 2 lớp cho mọi thành viên trong tổ chức."
          : "Đã tắt bắt buộc xác thực 2 lớp cho tổ chức."
      );
      void queryClient.invalidateQueries({ queryKey: ["me"] });
    },
    onError: (err) => {
      setPolicyNotice(null);
      setPolicyError(err);
    },
  });

  const stores = me?.stores ?? [];
  const storeMap = useMemo(() => {
    const map = new Map<string, StoreSummary>();
    for (const st of stores) {
      map.set(String(st._id), st);
    }
    return map;
  }, [stores]);

  const inviteMutation = useMutation({
    mutationFn: api.inviteStaff,
    onSuccess: (res, variables) => {
      queryClient.invalidateQueries({ queryKey: ["staff"] });
      setInviteOpen(false);
      setCopiedLink(false);
      setCreatedInviteLink({
        email: variables.email,
        url: `${window.location.origin}/accept-invite?token=${res.inviteToken}`,
        expiresInDays: res.expiresInDays,
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: string;
      body: {
        role: "admin" | "staff";
        storeIds: string[];
        permissions: StaffPermission[];
      };
    }) => api.updateStaff(id, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["staff"] });
      setEditTarget(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteStaff(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["staff"] });
      setDeleteTarget(null);
      setActionError(null);
    },
    onError: (err) => {
      setActionError(err);
      setDeleteTarget(null);
    },
  });

  const openInviteModal = () => {
    setInviteEmail("");
    setInviteRole("staff");
    setInvitePermissions(DEFAULT_STAFF_PERMISSIONS);
    setInviteAllStores(true);
    setInviteStoreIds([]);
    setInviteValidationError(null);
    inviteMutation.reset();
    setInviteOpen(true);
  };

  const openEditModal = (member: StaffMember) => {
    setEditTarget(member);
    setEditRole(member.role === "admin" ? "admin" : "staff");
    setEditPermissions(
      member.permissions?.length
        ? member.permissions
        : DEFAULT_STAFF_PERMISSIONS
    );
    const hasSpecific = (member.storeIds ?? []).length > 0;
    setEditAllStores(!hasSpecific);
    setEditStoreIds((member.storeIds ?? []).map(String));
    setEditValidationError(null);
    updateMutation.reset();
  };

  const handleInviteSubmit = (event: FormEvent) => {
    event.preventDefault();
    setInviteValidationError(null);
    const email = inviteEmail.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setInviteValidationError("Vui lòng nhập địa chỉ email hợp lệ.");
      return;
    }
    if (!inviteAllStores && inviteStoreIds.length === 0) {
      setInviteValidationError(
        "Vui lòng chọn ít nhất một cửa hàng hoặc chọn Tất cả cửa hàng."
      );
      return;
    }
    inviteMutation.mutate({
      email,
      role: inviteRole,
      storeIds: inviteAllStores ? [] : inviteStoreIds,
      permissions: inviteRole === "staff" ? invitePermissions : [],
    });
  };

  const handleEditSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!editTarget) return;
    setEditValidationError(null);
    if (!editAllStores && editStoreIds.length === 0) {
      setEditValidationError(
        "Vui lòng chọn ít nhất một cửa hàng hoặc chọn Tất cả cửa hàng."
      );
      return;
    }
    updateMutation.mutate({
      id: editTarget._id,
      body: {
        role: editRole,
        storeIds: editAllStores ? [] : editStoreIds,
        permissions: editRole === "staff" ? editPermissions : [],
      },
    });
  };

  const handleCopyInviteLink = async () => {
    if (!createdInviteLink) return;
    try {
      await navigator.clipboard.writeText(createdInviteLink.url);
      setCopiedLink(true);
    } catch {
      setCopiedLink(false);
    }
  };

  if (staffQuery.isPending) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col gap-[var(--space-4)]"
      >
        <span className="sr-only">Đang tải danh sách nhân viên...</span>
        <div className="h-48 animate-pulse motion-reduce:animate-none rounded-[var(--radius-md)] bg-[var(--color-surface)]" />
        <div className="h-36 animate-pulse motion-reduce:animate-none rounded-[var(--radius-md)] bg-[var(--color-surface)]" />
      </div>
    );
  }

  if (staffQuery.isError) {
    if (isForbiddenError(staffQuery.error)) {
      return <ForbiddenPage message={staffQuery.error.message} />;
    }
    return (
      <Card title="Nhân viên">
        <ErrorAlert
          error={staffQuery.error}
          onRetry={() => staffQuery.refetch()}
        />
      </Card>
    );
  }

  const members = staffQuery.data?.members ?? [];
  const invites = staffQuery.data?.invites ?? [];
  const isOwner = hasAccess("owner");
  const require2fa = Boolean(me?.require2fa);
  const policyNeedsOwner2fa =
    policyError instanceof ApiError && policyError.status === 409;

  const memberColumns: TableColumn<StaffMember>[] = [
    {
      key: "member",
      header: "Thành viên",
      render: (m) => (
        <div className="min-w-0">
          <div className="font-medium text-[var(--color-text)]">
            {m.name || "Chưa đặt tên"}
          </div>
          <div className="break-all text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
            {m.email || "—"}
          </div>
        </div>
      ),
    },
    {
      key: "role",
      header: "Vai trò",
      render: (m) => {
        const meta = getRoleMeta(m.role);
        return (
          <Badge tone={meta.tone} className="whitespace-nowrap">
            {meta.label}
          </Badge>
        );
      },
    },
    {
      key: "permissions",
      header: "Quyền hạn",
      render: (m) => {
        if (m.role === "owner" || m.role === "admin") {
          return (
            <span className="text-[var(--color-text)]">
              {m.role === "owner" ? "Toàn quyền" : "Toàn quyền (trừ Thanh toán)"}
            </span>
          );
        }
        if (!m.permissions?.length) {
          return <span className="text-[var(--color-muted)]">Chưa cấp quyền</span>;
        }
        return (
          <div className="flex flex-wrap justify-end gap-[var(--space-1)] md:justify-start">
            {m.permissions.map((p) => (
              <Badge key={p} tone="neutral">
                {PERMISSION_LABELS[p] || p}
              </Badge>
            ))}
          </div>
        );
      },
    },
    {
      key: "stores",
      header: "Cửa hàng",
      render: (m) => (
        <span className="text-[var(--color-muted)]">
          {formatStoreScope(m.storeIds, storeMap)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Thao tác",
      align: "right",
      render: (m) =>
        m.role === "owner" ? (
          <span className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
            Mặc định
          </span>
        ) : (
          <div className="flex flex-wrap items-center justify-end gap-[var(--space-2)]">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => openEditModal(m)}
            >
              Sửa quyền
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                setActionError(null);
                setDeleteTarget(m);
              }}
            >
              Xóa
            </Button>
          </div>
        ),
    },
  ];

  const inviteColumns: TableColumn<StaffInvite>[] = [
    {
      key: "email",
      header: "Email được mời",
      render: (inv) => (
        <span className="break-all font-medium text-[var(--color-text)]">
          {inv.email}
        </span>
      ),
    },
    {
      key: "role",
      header: "Vai trò",
      render: (inv) => {
        const meta = getRoleMeta(inv.role);
        return (
          <Badge tone={meta.tone} className="whitespace-nowrap">
            {meta.label}
          </Badge>
        );
      },
    },
    {
      key: "stores",
      header: "Cửa hàng",
      render: (inv) => (
        <span className="text-[var(--color-muted)]">
          {formatStoreScope(inv.storeIds, storeMap)}
        </span>
      ),
    },
    {
      key: "expiresAt",
      header: "Hết hạn",
      render: (inv) => (
        <span className="whitespace-nowrap text-[var(--color-muted)]">
          {formatDateTime(inv.expiresAt) || "—"}
        </span>
      ),
    },
  ];

  return (
    <>
      <div className="flex flex-col gap-[var(--space-6)]">
        {actionError != null && <ErrorAlert error={actionError} />}

        {isOwner && (
          <Card
            title="Chính sách bảo mật tổ chức"
            subtitle="Áp dụng yêu cầu xác thực 2 lớp cho toàn bộ chủ sở hữu, quản trị viên và nhân viên"
            padding="md"
          >
            <div className="flex flex-col gap-[var(--space-3)]">
              {policyNotice && (
                <div
                  role="status"
                  className="rounded-[var(--radius-sm)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-success)_10%,var(--color-surface))] px-[var(--space-3)] py-[var(--space-2)] text-[length:var(--font-base)] text-[var(--color-success)]"
                >
                  {policyNotice}
                </div>
              )}

              {policyError != null && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-[var(--space-2)] rounded-[var(--radius-sm)] border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_8%,var(--color-surface))] px-[var(--space-3)] py-[var(--space-2)] text-[length:var(--font-base)] text-[var(--color-danger)]"
                >
                  <span className="min-w-0 flex-1 break-words">
                    {getErrorMessage(policyError)}
                  </span>
                  {policyNeedsOwner2fa && (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => navigate("/account")}
                    >
                      Bật 2FA ngay
                    </Button>
                  )}
                </div>
              )}

              <div className="flex flex-col gap-[var(--space-3)] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] p-[var(--space-3)] sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div
                    id="org-2fa-policy-label"
                    className="font-medium text-[length:var(--font-base)] text-[var(--color-text)]"
                  >
                    Bắt buộc mọi thành viên dùng xác thực 2 lớp
                  </div>
                  <p className="mt-[var(--space-1)] text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                    Khi bật, mọi thành viên chưa cài đặt 2FA sẽ bị chuyển tới
                    trang Tài khoản và không thể thao tác quản trị cho đến khi
                    hoàn tất bật xác thực 2 lớp.
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={require2fa}
                  aria-labelledby="org-2fa-policy-label"
                  disabled={policyMutation.isPending}
                  onClick={() => policyMutation.mutate(!require2fa)}
                  className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-[var(--space-2)] rounded-[var(--radius-pill)] border border-[var(--color-border)] bg-[var(--color-surface)] px-[var(--space-3)] py-[var(--space-2)] text-[length:var(--font-base)] font-medium text-[var(--color-text)] transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span
                    aria-hidden="true"
                    className={
                      require2fa
                        ? "inline-block h-3 w-3 rounded-[var(--radius-pill)] bg-[var(--color-success)]"
                        : "inline-block h-3 w-3 rounded-[var(--radius-pill)] bg-[var(--color-muted)]"
                    }
                  />
                  <span>{require2fa ? "Đang bật" : "Đang tắt"}</span>
                </button>
              </div>
            </div>
          </Card>
        )}

        {createdInviteLink && (
          <Card
            title="Đã tạo lời mời nhân viên"
            subtitle={`Liên kết chỉ hiển thị một lần (hết hạn sau ${createdInviteLink.expiresInDays} ngày). Hệ thống cũng đã gửi email tới ${createdInviteLink.email}.`}
            actions={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setCreatedInviteLink(null)}
              >
                Đóng
              </Button>
            }
          >
            <div className="flex flex-col gap-[var(--space-3)] sm:flex-row sm:items-end">
              <div className="min-w-0 flex-1">
                <Input
                  label="Liên kết chấp nhận lời mời"
                  value={createdInviteLink.url}
                  readOnly
                />
              </div>
              <Button variant="primary" onClick={handleCopyInviteLink}>
                {copiedLink ? "Đã sao chép" : "Sao chép liên kết"}
              </Button>
            </div>
          </Card>
        )}

        <Card
          title="Danh sách thành viên"
          subtitle="Các tài khoản đang có quyền truy cập vào tổ chức của bạn"
          padding="none"
          actions={
            <Button variant="primary" onClick={openInviteModal}>
              Mời nhân viên
            </Button>
          }
        >
          {members.length === 0 ? (
            <EmptyState
              title="Chưa có thành viên nào"
              body="Mời nhân viên để cùng quản lý sản phẩm, đơn hàng hoặc giao diện cửa hàng."
              action={{
                label: "Mời nhân viên",
                onClick: openInviteModal,
              }}
            />
          ) : (
            <Table
              columns={memberColumns}
              data={members}
              rowKey="_id"
              className="p-[var(--space-3)] md:p-0"
            />
          )}
        </Card>

        <Card
          title="Lời mời đang chờ"
          subtitle="Các lời mời đã gửi nhưng chưa được chấp nhận"
          padding="none"
        >
          {invites.length === 0 ? (
            <EmptyState
              title="Không có lời mời đang chờ"
              body="Khi bạn gửi lời mời mới và người nhận chưa kích hoạt, lời mời sẽ hiển thị tại đây."
            />
          ) : (
            <Table
              columns={inviteColumns}
              data={invites}
              rowKey="_id"
              className="p-[var(--space-3)] md:p-0"
            />
          )}
        </Card>
      </div>

      <Modal
        open={inviteOpen}
        onClose={() => !inviteMutation.isPending && setInviteOpen(false)}
        title="Mời nhân viên mới"
        closeLabel="Đóng"
        size="md"
        footer={
          <>
            <Button
              variant="secondary"
              disabled={inviteMutation.isPending}
              onClick={() => setInviteOpen(false)}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              form="invite-staff-form"
              variant="primary"
              loading={inviteMutation.isPending}
            >
              Gửi lời mời
            </Button>
          </>
        }
      >
        <form
          id="invite-staff-form"
          onSubmit={handleInviteSubmit}
          className="flex flex-col gap-[var(--space-4)]"
        >
          {(inviteValidationError || inviteMutation.error) && (
            <ErrorAlert
              error={inviteValidationError ?? inviteMutation.error}
            />
          )}

          <Input
            label="Email nhân viên"
            type="email"
            placeholder="nhanvien@cuahang.vn"
            value={inviteEmail}
            disabled={inviteMutation.isPending}
            onChange={(e) => setInviteEmail(e.target.value)}
            required
          />

          <AccessControls
            role={inviteRole}
            onRoleChange={setInviteRole}
            permissions={invitePermissions}
            onTogglePermission={(perm) =>
              setInvitePermissions((prev) =>
                prev.includes(perm)
                  ? prev.filter((p) => p !== perm)
                  : [...prev, perm]
              )
            }
            allStores={inviteAllStores}
            onAllStoresChange={setInviteAllStores}
            selectedStoreIds={inviteStoreIds}
            onToggleStore={(id) =>
              setInviteStoreIds((prev) =>
                prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
              )
            }
            stores={stores}
            disabled={inviteMutation.isPending}
          />
        </form>
      </Modal>

      <Modal
        open={Boolean(editTarget)}
        onClose={() => !updateMutation.isPending && setEditTarget(null)}
        title={`Cập nhật quyền — ${editTarget?.name || editTarget?.email || ""}`}
        closeLabel="Đóng"
        size="md"
        footer={
          <>
            <Button
              variant="secondary"
              disabled={updateMutation.isPending}
              onClick={() => setEditTarget(null)}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              form="edit-staff-form"
              variant="primary"
              loading={updateMutation.isPending}
            >
              Lưu thay đổi
            </Button>
          </>
        }
      >
        <form
          id="edit-staff-form"
          onSubmit={handleEditSubmit}
          className="flex flex-col gap-[var(--space-4)]"
        >
          {(editValidationError || updateMutation.error) && (
            <ErrorAlert error={editValidationError ?? updateMutation.error} />
          )}

          <AccessControls
            role={editRole}
            onRoleChange={setEditRole}
            permissions={editPermissions}
            onTogglePermission={(perm) =>
              setEditPermissions((prev) =>
                prev.includes(perm)
                  ? prev.filter((p) => p !== perm)
                  : [...prev, perm]
              )
            }
            allStores={editAllStores}
            onAllStoresChange={setEditAllStores}
            selectedStoreIds={editStoreIds}
            onToggleStore={(id) =>
              setEditStoreIds((prev) =>
                prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
              )
            }
            stores={stores}
            disabled={updateMutation.isPending}
          />
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Xóa thành viên"
        description={`Bạn có chắc muốn xóa "${deleteTarget?.name || deleteTarget?.email || ""}" khỏi cửa hàng? Người này sẽ mất quyền truy cập ngay lập tức.`}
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
