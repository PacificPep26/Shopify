import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { Badge, Button, Card, Input } from "@shoptify/ui";
import { api } from "../lib/api";
import { setToken } from "../lib/auth";
import { getErrorMessage } from "../lib/format";
import { useSession } from "../lib/session";

const ROLE_LABELS: Record<string, string> = {
  owner: "Chủ sở hữu",
  admin: "Quản trị viên",
  staff: "Nhân viên",
};

export function AccountPage() {
  const { me, currentStore } = useSession();

  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [oldPasswordError, setOldPasswordError] = useState<string | null>(null);
  const [newPasswordError, setNewPasswordError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const changeMutation = useMutation({
    mutationFn: api.changePassword,
    onSuccess: (data) => {
      setToken(data.token);
      setOldPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setOldPasswordError(null);
      setNewPasswordError(null);
      setConfirmError(null);
      setSuccessMessage(
        "Đổi mật khẩu thành công. Các thiết bị khác đã bị đăng xuất."
      );
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setOldPasswordError(null);
    setNewPasswordError(null);
    setConfirmError(null);
    setSuccessMessage(null);

    let hasError = false;
    if (!oldPassword) {
      setOldPasswordError("Vui lòng nhập mật khẩu hiện tại.");
      hasError = true;
    }
    if (newPassword.length < 6) {
      setNewPasswordError("Mật khẩu mới phải có ít nhất 6 ký tự.");
      hasError = true;
    }
    if (newPassword !== confirmPassword) {
      setConfirmError("Mật khẩu nhập lại không khớp.");
      hasError = true;
    }
    if (hasError) return;

    changeMutation.mutate({ oldPassword, newPassword });
  };

  const apiErrorMessage = changeMutation.error
    ? getErrorMessage(changeMutation.error)
    : null;

  const roleLabel = me?.role ? (ROLE_LABELS[me.role] ?? me.role) : "Thành viên";

  return (
    <div className="flex w-full max-w-2xl flex-col gap-[var(--space-4)]">
      <Card title="Thông tin tài khoản" padding="md">
        <dl className="flex flex-col gap-[var(--space-3)] text-[length:var(--font-base)]">
          <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
            <dt className="text-[var(--color-muted)]">Họ và tên</dt>
            <dd className="font-medium text-[var(--color-text)]">
              {me?.user?.name || "Chưa cập nhật"}
            </dd>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
            <dt className="text-[var(--color-muted)]">Email</dt>
            <dd className="font-medium text-[var(--color-text)] break-all">
              {me?.user?.email || "—"}
            </dd>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
            <dt className="text-[var(--color-muted)]">Vai trò</dt>
            <dd>
              <Badge tone={me?.role === "owner" ? "info" : "neutral"}>
                {roleLabel}
              </Badge>
            </dd>
          </div>
          {currentStore && (
            <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
              <dt className="text-[var(--color-muted)]">Cửa hàng hiện tại</dt>
              <dd className="font-medium text-[var(--color-text)]">
                {currentStore.name}
              </dd>
            </div>
          )}
        </dl>
      </Card>

      <Card
        title="Đổi mật khẩu"
        subtitle="Sau khi đổi mật khẩu, phiên hiện tại vẫn được giữ nhưng tất cả thiết bị khác sẽ bị đăng xuất."
        padding="md"
      >
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-[var(--space-4)]"
        >
          {apiErrorMessage && (
            <div
              role="alert"
              className="rounded-[var(--radius-sm)] border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_8%,var(--color-surface))] px-[var(--space-3)] py-[var(--space-2)] text-[length:var(--font-base)] text-[var(--color-danger)]"
            >
              {apiErrorMessage}
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="rounded-[var(--radius-sm)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-success)_10%,var(--color-surface))] px-[var(--space-3)] py-[var(--space-2)] text-[length:var(--font-base)] text-[var(--color-success)]"
            >
              {successMessage}
            </div>
          )}

          <Input
            label="Mật khẩu hiện tại"
            type="password"
            autoComplete="current-password"
            placeholder="Nhập mật khẩu hiện tại"
            value={oldPassword}
            error={oldPasswordError ?? undefined}
            disabled={changeMutation.isPending}
            onChange={(e) => {
              setOldPassword(e.target.value);
              setOldPasswordError(null);
              setSuccessMessage(null);
            }}
            required
          />

          <Input
            label="Mật khẩu mới"
            type="password"
            autoComplete="new-password"
            placeholder="Từ 6 ký tự trở lên"
            value={newPassword}
            error={newPasswordError ?? undefined}
            hint="Tối thiểu 6 ký tự"
            disabled={changeMutation.isPending}
            onChange={(e) => {
              setNewPassword(e.target.value);
              setNewPasswordError(null);
              setSuccessMessage(null);
            }}
            required
          />

          <Input
            label="Nhập lại mật khẩu mới"
            type="password"
            autoComplete="new-password"
            placeholder="Nhập lại mật khẩu mới"
            value={confirmPassword}
            error={confirmError ?? undefined}
            disabled={changeMutation.isPending}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              setConfirmError(null);
              setSuccessMessage(null);
            }}
            required
          />

          <div className="flex flex-col sm:flex-row sm:justify-end">
            <Button
              type="submit"
              variant="primary"
              loading={changeMutation.isPending}
              className="w-full sm:w-auto"
            >
              Đổi mật khẩu
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
