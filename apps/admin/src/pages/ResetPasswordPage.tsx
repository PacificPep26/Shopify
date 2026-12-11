import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useMutation } from "@tanstack/react-query";
import { Button, Card, EmptyState, Input } from "@shoptify/ui";
import { api } from "../lib/api";
import { getErrorMessage } from "../lib/format";
import { PASSWORD_HINT, validatePassword } from "../lib/password";

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = (searchParams.get("token") ?? "").trim();
  const navigate = useNavigate();

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [succeeded, setSucceeded] = useState(false);

  const resetMutation = useMutation({
    mutationFn: api.resetPassword,
    onSuccess: () => {
      setSucceeded(true);
    },
  });

  useEffect(() => {
    if (!succeeded) return;
    const timer = window.setTimeout(() => {
      navigate("/login", {
        replace: true,
        state: {
          notice: "Đặt lại mật khẩu thành công. Vui lòng đăng nhập lại.",
        },
      });
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [succeeded, navigate]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPasswordError(null);
    setConfirmError(null);

    let hasError = false;
    const passwordErr = validatePassword(newPassword, "Mật khẩu mới");
    if (passwordErr) {
      setPasswordError(passwordErr);
      hasError = true;
    }
    if (newPassword !== confirmPassword) {
      setConfirmError("Mật khẩu nhập lại không khớp.");
      hasError = true;
    }
    if (hasError) return;

    resetMutation.mutate({ token, password: newPassword });
  };

  const apiErrorMessage = resetMutation.error
    ? getErrorMessage(resetMutation.error)
    : null;

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-[var(--color-bg)] p-[var(--space-4)] text-[var(--color-text)]">
      <div className="w-full max-w-md">
        <div className="mb-[var(--space-6)] text-center">
          <h1 className="font-semibold text-[length:var(--font-title)] text-[var(--color-text)]">
            Shoptify Quản trị
          </h1>
          <p className="mt-[var(--space-1)] text-[length:var(--font-base)] text-[var(--color-muted)]">
            Tạo mật khẩu mới cho tài khoản của bạn
          </p>
        </div>

        <Card
          title="Đặt lại mật khẩu"
          subtitle="Nhập mật khẩu mới từ 8 ký tự trở lên"
          padding="lg"
        >
          {!token ? (
            <EmptyState
              title="Liên kết đặt lại không hợp lệ"
              body="Thiếu mã xác nhận đặt lại mật khẩu. Vui lòng yêu cầu một liên kết mới."
              action={{
                label: "Xin liên kết mới",
                onClick: () => navigate("/forgot-password"),
              }}
            />
          ) : succeeded ? (
            <div className="flex flex-col gap-[var(--space-4)]">
              <div
                role="status"
                className="rounded-[var(--radius-sm)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-success)_10%,var(--color-surface))] px-[var(--space-3)] py-[var(--space-2)] text-[length:var(--font-base)] text-[var(--color-success)]"
              >
                Đặt lại mật khẩu thành công. Đang chuyển về trang đăng nhập...
              </div>
              <Button
                variant="primary"
                fullWidth
                onClick={() =>
                  navigate("/login", {
                    replace: true,
                    state: {
                      notice:
                        "Đặt lại mật khẩu thành công. Vui lòng đăng nhập lại.",
                    },
                  })
                }
              >
                Đăng nhập ngay
              </Button>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="flex flex-col gap-[var(--space-4)]"
            >
              {apiErrorMessage && (
                <div
                  role="alert"
                  className="flex flex-col gap-[var(--space-2)] rounded-[var(--radius-sm)] border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_8%,var(--color-surface))] px-[var(--space-3)] py-[var(--space-2)] text-[length:var(--font-base)] text-[var(--color-danger)]"
                >
                  <span>{apiErrorMessage}</span>
                  <div>
                    <Link
                      to="/forgot-password"
                      className="font-medium text-[var(--color-accent)] underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
                    >
                      Xin liên kết mới
                    </Link>
                  </div>
                </div>
              )}

              <Input
                label="Mật khẩu mới"
                type="password"
                autoComplete="new-password"
                placeholder={PASSWORD_HINT}
                hint={PASSWORD_HINT}
                value={newPassword}
                error={passwordError ?? undefined}
                disabled={resetMutation.isPending}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  setPasswordError(null);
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
                disabled={resetMutation.isPending}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setConfirmError(null);
                }}
                required
              />

              <Button
                type="submit"
                variant="primary"
                fullWidth
                loading={resetMutation.isPending}
              >
                Đặt lại mật khẩu
              </Button>
            </form>
          )}

          <p className="mt-[var(--space-4)] text-center text-[length:var(--font-base)] text-[var(--color-muted)]">
            <Link
              to="/login"
              className="font-medium text-[var(--color-accent)] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
            >
              Quay lại đăng nhập
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
