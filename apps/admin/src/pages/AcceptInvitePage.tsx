import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button, Card, EmptyState, Input } from "@shoptify/ui";
import { api } from "../lib/api";
import { setStoredUser, setToken } from "../lib/auth";
import { getErrorMessage } from "../lib/format";
import { PASSWORD_HINT, validatePassword } from "../lib/password";

export function AcceptInvitePage() {
  const [searchParams] = useSearchParams();
  const token = (searchParams.get("token") ?? "").trim();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);

  const acceptMutation = useMutation({
    mutationFn: api.acceptInvite,
    onSuccess: (data, variables) => {
      queryClient.clear();
      setToken(data.token);
      setStoredUser({
        name: variables.name,
        storeName: data.stores?.[0]?.name,
      });
      navigate("/", { replace: true });
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setValidationError(null);

    if (password) {
      const passwordErr = validatePassword(password);
      if (passwordErr) {
        setValidationError(
          `${passwordErr} (Hoặc để trống nếu bạn đã có tài khoản.)`
        );
        return;
      }
    }

    acceptMutation.mutate({
      token,
      ...(name.trim() ? { name: name.trim() } : {}),
      ...(password ? { password } : {}),
    });
  };

  const errorMessage =
    validationError ??
    (acceptMutation.error ? getErrorMessage(acceptMutation.error) : null);

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-[var(--color-bg)] p-[var(--space-4)] text-[var(--color-text)]">
      <div className="w-full max-w-md">
        <div className="mb-[var(--space-6)] text-center">
          <h1 className="font-semibold text-[length:var(--font-title)] text-[var(--color-text)]">
            Shoptify Quản trị
          </h1>
          <p className="mt-[var(--space-1)] text-[length:var(--font-base)] text-[var(--color-muted)]">
            Chấp nhận lời mời tham gia quản trị cửa hàng
          </p>
        </div>

        <Card
          title="Kích hoạt tài khoản nhân viên"
          subtitle="Hoàn tất thông tin để đăng nhập vào cửa hàng"
          padding="lg"
        >
          {!token ? (
            <EmptyState
              title="Liên kết lời mời không hợp lệ"
              body="Thiếu mã xác nhận lời mời. Vui lòng kiểm tra lại liên kết từ email hoặc quản trị viên."
              action={{
                label: "Về trang đăng nhập",
                onClick: () => navigate("/login"),
              }}
            />
          ) : (
            <form
              onSubmit={handleSubmit}
              className="flex flex-col gap-[var(--space-4)]"
            >
              {errorMessage && (
                <div
                  role="alert"
                  className="rounded-[var(--radius-sm)] border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_8%,var(--color-surface))] px-[var(--space-3)] py-[var(--space-2)] text-[length:var(--font-base)] text-[var(--color-danger)]"
                >
                  {errorMessage}
                </div>
              )}

              <Input
                label="Họ và tên"
                type="text"
                autoComplete="name"
                placeholder="Ví dụ: Trần Thanh Bình"
                value={name}
                disabled={acceptMutation.isPending}
                onChange={(e) => setName(e.target.value)}
              />

              <Input
                label="Mật khẩu"
                type="password"
                autoComplete="new-password"
                placeholder={PASSWORD_HINT}
                value={password}
                disabled={acceptMutation.isPending}
                onChange={(e) => setPassword(e.target.value)}
                hint={`${PASSWORD_HINT}. Nếu email của bạn đã có tài khoản trước đó, bạn có thể để trống mật khẩu.`}
              />

              <Button
                type="submit"
                variant="primary"
                fullWidth
                loading={acceptMutation.isPending}
              >
                Chấp nhận lời mời & Đăng nhập
              </Button>
            </form>
          )}

          <p className="mt-[var(--space-4)] text-center text-[length:var(--font-base)] text-[var(--color-muted)]">
            Đã kích hoạt tài khoản?{" "}
            <Link
              to="/login"
              className="font-medium text-[var(--color-accent)] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
            >
              Đăng nhập
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
