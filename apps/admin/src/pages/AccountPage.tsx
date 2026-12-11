import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import QRCode from "qrcode";
import { Badge, Button, Card, Input, Modal } from "@shoptify/ui";
import { ApiError, api } from "../lib/api";
import { clearAuth, setToken } from "../lib/auth";
import { getErrorMessage } from "../lib/format";
import { PASSWORD_HINT, validatePassword } from "../lib/password";
import { useSession } from "../lib/session";

const ROLE_LABELS: Record<string, string> = {
  owner: "Chủ sở hữu",
  admin: "Quản trị viên",
  staff: "Nhân viên",
};

type ReauthAction = "disable" | "regenerate" | null;

export function AccountPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { me, currentStore, twoFactorNotice, clearTwoFactorNotice } =
    useSession();

  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [oldPasswordError, setOldPasswordError] = useState<string | null>(null);
  const [newPasswordError, setNewPasswordError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [setupData, setSetupData] = useState<{
    secret: string;
    qrDataUrl: string;
  } | null>(null);
  const [setupError, setSetupError] = useState<string | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [enableCode, setEnableCode] = useState("");
  const [enableError, setEnableError] = useState<string | null>(null);

  const [recoveryModalCodes, setRecoveryModalCodes] = useState<string[] | null>(
    null
  );
  const [confirmedSaved, setConfirmedSaved] = useState(false);
  const [recoveryCloseWarning, setRecoveryCloseWarning] = useState<
    string | null
  >(null);
  const [copiedAllCodes, setCopiedAllCodes] = useState(false);

  const [reauthAction, setReauthAction] = useState<ReauthAction>(null);
  const [reauthPassword, setReauthPassword] = useState("");
  const [reauthCode, setReauthCode] = useState("");
  const [reauthUseRecovery, setReauthUseRecovery] = useState(false);
  const [reauthError, setReauthError] = useState<string | null>(null);

  const [logoutAllError, setLogoutAllError] = useState<string | null>(null);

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

  const setup2faMutation = useMutation({
    mutationFn: async () => {
      const res = await api.setupTwoFactor();
      const qrDataUrl = await QRCode.toDataURL(res.otpauthUrl, {
        width: 200,
        margin: 2,
      });
      return { secret: res.secret, qrDataUrl };
    },
    onSuccess: (data) => {
      setSetupData(data);
      setSetupError(null);
      setCopiedSecret(false);
      setEnableCode("");
      setEnableError(null);
    },
    onError: (err) => {
      setSetupError(getErrorMessage(err));
    },
  });

  const enable2faMutation = useMutation({
    mutationFn: (code: string) => api.enableTwoFactor(code),
    onSuccess: (res) => {
      setSetupData(null);
      setEnableCode("");
      setEnableError(null);
      clearTwoFactorNotice();
      void queryClient.invalidateQueries({ queryKey: ["me"] });
      setRecoveryModalCodes(res.recoveryCodes);
      setConfirmedSaved(false);
      setRecoveryCloseWarning(null);
      setCopiedAllCodes(false);
    },
    onError: (err) => {
      setEnableError(getErrorMessage(err));
    },
  });

  const regenerateMutation = useMutation({
    mutationFn: api.regenerateRecoveryCodes,
    onSuccess: (res) => {
      closeReauthModal();
      setRecoveryModalCodes(res.recoveryCodes);
      setConfirmedSaved(false);
      setRecoveryCloseWarning(null);
      setCopiedAllCodes(false);
    },
    onError: (err) => {
      setReauthError(getErrorMessage(err));
    },
  });

  const disableMutation = useMutation({
    mutationFn: api.disableTwoFactor,
    onSuccess: () => {
      closeReauthModal();
      clearAuth();
      queryClient.clear();
      navigate("/login", {
        replace: true,
        state: {
          notice: "Đã tắt xác thực 2 lớp và đăng xuất mọi thiết bị.",
        },
      });
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 409) {
        setReauthError(
          `${err.message}. Liên hệ chủ sở hữu tổ chức nếu cần thay đổi chính sách bắt buộc 2FA.`
        );
        return;
      }
      setReauthError(getErrorMessage(err));
    },
  });

  const logoutAllMutation = useMutation({
    mutationFn: api.logoutAll,
    onSuccess: () => {
      clearTwoFactorNotice();
      clearAuth();
      queryClient.clear();
      navigate("/login", {
        replace: true,
        state: {
          notice: "Đã đăng xuất khỏi mọi thiết bị.",
        },
      });
    },
    onError: (err) => {
      setLogoutAllError(getErrorMessage(err));
    },
  });

  const openReauthModal = (action: Exclude<ReauthAction, null>) => {
    setReauthAction(action);
    setReauthPassword("");
    setReauthCode("");
    setReauthUseRecovery(false);
    setReauthError(null);
  };

  const closeReauthModal = () => {
    setReauthAction(null);
    setReauthPassword("");
    setReauthCode("");
    setReauthUseRecovery(false);
    setReauthError(null);
  };

  const handleSubmitPassword = (event: FormEvent<HTMLFormElement>) => {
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
    const newPassErr = validatePassword(newPassword, "Mật khẩu mới");
    if (newPassErr) {
      setNewPasswordError(newPassErr);
      hasError = true;
    }
    if (newPassword !== confirmPassword) {
      setConfirmError("Mật khẩu nhập lại không khớp.");
      hasError = true;
    }
    if (hasError) return;

    changeMutation.mutate({ oldPassword, newPassword });
  };

  const handleEnableSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setEnableError(null);
    const clean = enableCode.trim();
    if (!clean) {
      setEnableError("Vui lòng nhập mã 6 số từ ứng dụng xác thực.");
      return;
    }
    enable2faMutation.mutate(clean);
  };

  const handleReauthSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!reauthAction) return;
    setReauthError(null);

    if (!reauthPassword) {
      setReauthError("Vui lòng nhập mật khẩu hiện tại.");
      return;
    }
    const cleanCode = reauthCode.trim();
    if (!cleanCode) {
      setReauthError(
        reauthUseRecovery
          ? "Vui lòng nhập mã khôi phục."
          : "Vui lòng nhập mã 6 số từ ứng dụng xác thực."
      );
      return;
    }

    const payload = {
      password: reauthPassword,
      ...(reauthUseRecovery ? { recoveryCode: cleanCode } : { code: cleanCode }),
    };

    if (reauthAction === "disable") {
      disableMutation.mutate(payload);
    } else {
      regenerateMutation.mutate(payload);
    }
  };

  const handleCopySecret = async () => {
    if (!setupData?.secret) return;
    try {
      await navigator.clipboard.writeText(setupData.secret);
      setCopiedSecret(true);
    } catch {
      setCopiedSecret(false);
    }
  };

  const handleCopyAllRecoveryCodes = async () => {
    if (!recoveryModalCodes?.length) return;
    try {
      await navigator.clipboard.writeText(recoveryModalCodes.join("\n"));
      setCopiedAllCodes(true);
    } catch {
      setCopiedAllCodes(false);
    }
  };

  const handleDownloadRecoveryCodes = () => {
    if (!recoveryModalCodes?.length) return;
    const content = [
      "Mã khôi phục xác thực 2 lớp — Shoptify",
      `Tài khoản: ${me?.user?.email || ""}`,
      "Mỗi mã chỉ dùng được một lần. Hãy lưu giữ ở nơi an toàn.",
      "",
      ...recoveryModalCodes,
      "",
    ].join("\n");
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "shoptify-recovery-codes.txt";
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  const handleCloseRecoveryModal = () => {
    if (!confirmedSaved) {
      setRecoveryCloseWarning(
        'Vui lòng xác nhận "Tôi đã lưu các mã này" trước khi đóng hộp thoại.'
      );
      return;
    }
    setRecoveryModalCodes(null);
    setConfirmedSaved(false);
    setRecoveryCloseWarning(null);
    setCopiedAllCodes(false);
  };

  const apiErrorMessage = changeMutation.error
    ? getErrorMessage(changeMutation.error)
    : null;

  const roleLabel = me?.role ? (ROLE_LABELS[me.role] ?? me.role) : "Thành viên";
  const twoFactorEnabled = Boolean(me?.twoFactorEnabled);
  const orgRequires2fa = Boolean(me?.require2fa);
  const showSetupRequiredBanner =
    !twoFactorEnabled && (twoFactorNotice != null || orgRequires2fa);
  const reauthPending =
    disableMutation.isPending || regenerateMutation.isPending;

  return (
    <>
      <div className="flex w-full max-w-2xl flex-col gap-[var(--space-4)]">
        {showSetupRequiredBanner && (
          <div
            role="alert"
            className="flex flex-col gap-[var(--space-1)] rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-warning)_40%,transparent)] bg-[color-mix(in_srgb,var(--color-warning)_12%,var(--color-surface))] px-[var(--space-4)] py-[var(--space-3)] text-[length:var(--font-base)] text-[var(--color-text)]"
          >
            <strong className="font-semibold">
              Tổ chức yêu cầu bật xác thực 2 lớp để tiếp tục
            </strong>
            {twoFactorNotice &&
              twoFactorNotice.toLowerCase() !==
                "tổ chức yêu cầu bật xác thực 2 lớp để tiếp tục" && (
                <span className="text-[var(--color-muted)]">
                  {twoFactorNotice}
                </span>
              )}
          </div>
        )}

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
              <dd className="break-all font-medium text-[var(--color-text)]">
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
          title="Xác thực 2 lớp"
          subtitle="Bảo vệ tài khoản bằng mã xác thực một lần (TOTP) từ điện thoại"
          padding="md"
          actions={
            <Badge tone={twoFactorEnabled ? "success" : "neutral"}>
              {twoFactorEnabled ? "Đã bật" : "Chưa bật"}
            </Badge>
          }
        >
          <div className="flex flex-col gap-[var(--space-4)]">
            {twoFactorEnabled ? (
              <>
                <p className="text-[length:var(--font-base)] text-[var(--color-text)]">
                  Xác thực 2 lớp đang được bật cho tài khoản của bạn.
                  {orgRequires2fa
                    ? " Tổ chức hiện đang bắt buộc mọi thành viên sử dụng tính năng này."
                    : ""}
                </p>

                <div className="flex flex-col gap-[var(--space-2)] sm:flex-row sm:flex-wrap">
                  <Button
                    variant="secondary"
                    onClick={() => openReauthModal("regenerate")}
                  >
                    Tạo lại mã khôi phục
                  </Button>
                  <Button
                    variant="danger"
                    onClick={() => openReauthModal("disable")}
                  >
                    Tắt xác thực 2 lớp
                  </Button>
                </div>
              </>
            ) : !setupData ? (
              <>
                {setupError && (
                  <div
                    role="alert"
                    className="rounded-[var(--radius-sm)] border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_8%,var(--color-surface))] px-[var(--space-3)] py-[var(--space-2)] text-[length:var(--font-base)] text-[var(--color-danger)]"
                  >
                    {setupError}
                  </div>
                )}

                <p className="text-[length:var(--font-base)] text-[var(--color-muted)]">
                  Khi bật xác thực 2 lớp, mỗi lần đăng nhập bạn sẽ cần nhập thêm
                  mã 6 số từ ứng dụng xác thực trên điện thoại.
                </p>

                <div className="flex flex-col sm:flex-row sm:justify-start">
                  <Button
                    variant="primary"
                    loading={setup2faMutation.isPending}
                    onClick={() => setup2faMutation.mutate()}
                    className="w-full sm:w-auto"
                  >
                    Bật xác thực 2 lớp
                  </Button>
                </div>
              </>
            ) : (
              <div className="flex flex-col gap-[var(--space-4)]">
                <ol className="flex list-decimal flex-col gap-[var(--space-2)] pl-[var(--space-4)] text-[length:var(--font-base)] text-[var(--color-text)]">
                  <li>
                    Cài đặt ứng dụng xác thực trên điện thoại như{" "}
                    <strong>Google Authenticator</strong> hoặc{" "}
                    <strong>Authy</strong>.
                  </li>
                  <li>
                    Quét mã QR bên dưới bằng ứng dụng (hoặc sao chép khóa bí mật
                    để nhập thủ công).
                  </li>
                  <li>
                    Nhập mã 6 số hiển thị trên ứng dụng để hoàn tất kích hoạt.
                  </li>
                </ol>

                <div className="flex flex-col items-center gap-[var(--space-4)] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] p-[var(--space-4)] sm:flex-row sm:items-start">
                  <img
                    src={setupData.qrDataUrl}
                    alt="Mã QR cài đặt xác thực 2 lớp"
                    width={200}
                    height={200}
                    className="h-44 w-44 shrink-0 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] p-[var(--space-2)]"
                  />
                  <div className="flex min-w-0 flex-1 flex-col gap-[var(--space-2)]">
                    <span className="font-medium text-[length:var(--font-base)] text-[var(--color-text)]">
                      Khóa bí mật (nhập thủ công)
                    </span>
                    <code className="break-all rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-[var(--space-3)] py-[var(--space-2)] font-mono text-[length:var(--font-base)] text-[var(--color-text)]">
                      {setupData.secret}
                    </code>
                    <div>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => void handleCopySecret()}
                      >
                        {copiedSecret ? "Đã sao chép" : "Sao chép"}
                      </Button>
                    </div>
                  </div>
                </div>

                <form
                  onSubmit={handleEnableSubmit}
                  className="flex flex-col gap-[var(--space-3)]"
                >
                  {enableError && (
                    <div
                      role="alert"
                      className="rounded-[var(--radius-sm)] border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_8%,var(--color-surface))] px-[var(--space-3)] py-[var(--space-2)] text-[length:var(--font-base)] text-[var(--color-danger)]"
                    >
                      {enableError}
                    </div>
                  )}

                  <Input
                    label="Mã 6 số từ ứng dụng xác thực"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    placeholder="000000"
                    maxLength={6}
                    value={enableCode}
                    disabled={enable2faMutation.isPending}
                    onChange={(e) => {
                      setEnableCode(e.target.value);
                      setEnableError(null);
                    }}
                    required
                  />

                  <div className="flex flex-col gap-[var(--space-2)] sm:flex-row sm:justify-end">
                    <Button
                      variant="secondary"
                      disabled={enable2faMutation.isPending}
                      onClick={() => {
                        setSetupData(null);
                        setEnableCode("");
                        setEnableError(null);
                      }}
                    >
                      Hủy
                    </Button>
                    <Button
                      type="submit"
                      variant="primary"
                      loading={enable2faMutation.isPending}
                    >
                      Xác nhận bật 2FA
                    </Button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </Card>

        <Card
          title="Đổi mật khẩu"
          subtitle="Sau khi đổi mật khẩu, phiên hiện tại vẫn được giữ nhưng tất cả thiết bị khác sẽ bị đăng xuất."
          padding="md"
        >
          <form
            onSubmit={handleSubmitPassword}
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
              placeholder={PASSWORD_HINT}
              value={newPassword}
              error={newPasswordError ?? undefined}
              hint={PASSWORD_HINT}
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

        <Card
          title="Phiên đăng nhập & Thiết bị"
          subtitle="Đăng xuất tài khoản khỏi mọi trình duyệt và thiết bị đang hoạt động, bao gồm cả thiết bị này."
          padding="md"
        >
          <div className="flex flex-col gap-[var(--space-3)]">
            {logoutAllError && (
              <div
                role="alert"
                className="rounded-[var(--radius-sm)] border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_8%,var(--color-surface))] px-[var(--space-3)] py-[var(--space-2)] text-[length:var(--font-base)] text-[var(--color-danger)]"
              >
                {logoutAllError}
              </div>
            )}
            <div className="flex flex-col sm:flex-row sm:justify-start">
              <Button
                variant="danger"
                loading={logoutAllMutation.isPending}
                onClick={() => {
                  setLogoutAllError(null);
                  logoutAllMutation.mutate();
                }}
                className="w-full sm:w-auto"
              >
                Đăng xuất mọi thiết bị
              </Button>
            </div>
          </div>
        </Card>
      </div>

      <Modal
        open={Boolean(recoveryModalCodes)}
        onClose={handleCloseRecoveryModal}
        closeOnBackdrop={false}
        title="Lưu mã khôi phục của bạn"
        closeLabel="Đóng"
        size="md"
        footer={
          <Button
            variant="primary"
            disabled={!confirmedSaved}
            onClick={handleCloseRecoveryModal}
          >
            Đóng
          </Button>
        }
      >
        <div className="flex flex-col gap-[var(--space-4)]">
          <div
            role="alert"
            className="rounded-[var(--radius-sm)] border border-[color-mix(in_srgb,var(--color-warning)_35%,transparent)] bg-[color-mix(in_srgb,var(--color-warning)_12%,var(--color-surface))] p-[var(--space-3)] text-[length:var(--font-base)] text-[var(--color-text)]"
          >
            <strong>Quan trọng:</strong> Các mã này chỉ hiển thị{" "}
            <strong>một lần duy nhất</strong>. Mỗi mã chỉ dùng được một lần.
            Nếu bạn mất cả điện thoại và các mã khôi phục này, bạn sẽ không thể
            vào lại tài khoản.
          </div>

          {recoveryCloseWarning && (
            <div
              role="alert"
              className="rounded-[var(--radius-sm)] border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_8%,var(--color-surface))] px-[var(--space-3)] py-[var(--space-2)] text-[length:var(--font-base)] text-[var(--color-danger)]"
            >
              {recoveryCloseWarning}
            </div>
          )}

          <div className="grid grid-cols-1 gap-[var(--space-2)] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] p-[var(--space-3)] sm:grid-cols-2">
            {(recoveryModalCodes ?? []).map((code) => (
              <div
                key={code}
                className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-[var(--space-3)] py-[var(--space-2)] text-center font-mono font-medium text-[length:var(--font-base)] text-[var(--color-text)]"
              >
                {code}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-[var(--space-2)]">
            <Button
              variant="secondary"
              onClick={() => void handleCopyAllRecoveryCodes()}
            >
              {copiedAllCodes ? "Đã sao chép tất cả" : "Sao chép tất cả"}
            </Button>
            <Button variant="secondary" onClick={handleDownloadRecoveryCodes}>
              Tải về .txt
            </Button>
          </div>

          <label className="flex min-h-11 cursor-pointer items-center gap-[var(--space-3)] rounded-[var(--radius-sm)] border border-[var(--color-border)] p-[var(--space-3)]">
            <input
              type="checkbox"
              checked={confirmedSaved}
              onChange={(e) => {
                setConfirmedSaved(e.target.checked);
                if (e.target.checked) {
                  setRecoveryCloseWarning(null);
                }
              }}
              className="h-5 w-5 shrink-0 accent-[var(--color-primary)]"
            />
            <span className="font-medium text-[length:var(--font-base)] text-[var(--color-text)]">
              Tôi đã lưu các mã này
            </span>
          </label>
        </div>
      </Modal>

      <Modal
        open={Boolean(reauthAction)}
        onClose={() => !reauthPending && closeReauthModal()}
        title={
          reauthAction === "disable"
            ? "Tắt xác thực 2 lớp"
            : "Tạo lại mã khôi phục"
        }
        closeLabel="Đóng"
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              disabled={reauthPending}
              onClick={closeReauthModal}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              form="twofactor-reauth-form"
              variant={reauthAction === "disable" ? "danger" : "primary"}
              loading={reauthPending}
            >
              {reauthAction === "disable"
                ? "Xác nhận tắt 2FA"
                : "Tạo mã mới"}
            </Button>
          </>
        }
      >
        <form
          id="twofactor-reauth-form"
          onSubmit={handleReauthSubmit}
          className="flex flex-col gap-[var(--space-4)]"
        >
          <p className="text-[length:var(--font-base)] text-[var(--color-muted)]">
            {reauthAction === "disable"
              ? "Sau khi tắt xác thực 2 lớp, tài khoản sẽ bị đăng xuất khỏi mọi thiết bị."
              : "Tạo bộ 8 mã khôi phục mới. Toàn bộ mã khôi phục cũ sẽ không còn hiệu lực."}
          </p>

          {reauthError && (
            <div
              role="alert"
              className="rounded-[var(--radius-sm)] border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_8%,var(--color-surface))] px-[var(--space-3)] py-[var(--space-2)] text-[length:var(--font-base)] text-[var(--color-danger)]"
            >
              {reauthError}
            </div>
          )}

          <Input
            label="Mật khẩu hiện tại"
            type="password"
            autoComplete="current-password"
            placeholder="Nhập mật khẩu"
            value={reauthPassword}
            disabled={reauthPending}
            onChange={(e) => {
              setReauthPassword(e.target.value);
              setReauthError(null);
            }}
            required
          />

          <Input
            label={
              reauthUseRecovery
                ? "Mã khôi phục"
                : "Mã 6 số từ ứng dụng xác thực"
            }
            type="text"
            inputMode={reauthUseRecovery ? "text" : "numeric"}
            autoComplete="one-time-code"
            placeholder={reauthUseRecovery ? "xxxxx-xxxxx" : "000000"}
            maxLength={reauthUseRecovery ? 20 : 6}
            value={reauthCode}
            disabled={reauthPending}
            onChange={(e) => {
              setReauthCode(e.target.value);
              setReauthError(null);
            }}
            required
          />

          <div className="flex justify-end">
            <button
              type="button"
              disabled={reauthPending}
              onClick={() => {
                setReauthUseRecovery((prev) => !prev);
                setReauthCode("");
                setReauthError(null);
              }}
              className="inline-flex min-h-11 items-center text-[length:var(--font-base)] font-medium text-[var(--color-accent)] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] cursor-pointer md:min-h-0"
            >
              {reauthUseRecovery
                ? "Dùng mã 6 số từ ứng dụng"
                : "Dùng mã khôi phục"}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
