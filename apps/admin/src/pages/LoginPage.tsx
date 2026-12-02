import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button, Card, Input } from "@shoptify/ui";
import { api } from "../lib/api";
import { isAuthenticated, setStoredUser, setToken } from "../lib/auth";
import { getErrorMessage } from "../lib/format";

export function LoginPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);

  const routeNotice =
    typeof (location.state as { notice?: unknown } | null)?.notice === "string"
      ? (location.state as { notice: string }).notice
      : null;

  const loginMutation = useMutation({
    mutationFn: api.login,
    onSuccess: (data, variables) => {
      queryClient.clear();
      setToken(data.token);
      setStoredUser({
        email: variables.email,
        storeName: data.stores?.[0]?.name,
      });
      navigate("/", { replace: true });
    },
  });

  if (isAuthenticated()) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setValidationError(null);

    if (!email.trim() || !password) {
      setValidationError("Vui lòng nhập đầy đủ email và mật khẩu.");
      return;
    }

    loginMutation.mutate({ email: email.trim(), password });
  };

  const errorMessage =
    validationError ??
    (loginMutation.error ? getErrorMessage(loginMutation.error) : null);

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-[var(--color-bg)] p-[var(--space-4)] text-[var(--color-text)]">
      <div className="w-full max-w-md">
        <div className="mb-[var(--space-6)] text-center">
          <h1 className="font-semibold text-[length:var(--font-title)] text-[var(--color-text)]">
            Shoptify Quản trị
          </h1>
          <p className="mt-[var(--space-1)] text-[length:var(--font-base)] text-[var(--color-muted)]">
            Đăng nhập để quản lý cửa hàng của bạn
          </p>
        </div>

        <Card
          title="Đăng nhập"
          subtitle="Nhập thông tin tài khoản quản trị"
          padding="lg"
        >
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

            {!errorMessage && routeNotice && (
              <div
                role="status"
                className="rounded-[var(--radius-sm)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-success)_10%,var(--color-surface))] px-[var(--space-3)] py-[var(--space-2)] text-[length:var(--font-base)] text-[var(--color-success)]"
              >
                {routeNotice}
              </div>
            )}

            <Input
              label="Email"
              type="email"
              autoComplete="email"
              placeholder="ban@cuahang.vn"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <Input
              label="Mật khẩu"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <div className="flex justify-end">
              <Link
                to="/forgot-password"
                className="text-[length:var(--font-base)] font-medium text-[var(--color-accent)] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
              >
                Quên mật khẩu?
              </Link>
            </div>

            <Button
              type="submit"
              variant="primary"
              fullWidth
              loading={loginMutation.isPending}
            >
              Đăng nhập
            </Button>
          </form>

          <p className="mt-[var(--space-4)] text-center text-[length:var(--font-base)] text-[var(--color-muted)]">
            Chưa có cửa hàng?{" "}
            <Link
              to="/register"
              className="font-medium text-[var(--color-accent)] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
            >
              Đăng ký ngay
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
