import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button, Card, Input, LogoMark } from "@shoptify/ui";
import { api } from "../lib/api";
import { isAuthenticated, setStoredUser, setToken } from "../lib/auth";
import { getErrorMessage } from "../lib/format";
import { PASSWORD_HINT, validatePassword } from "../lib/password";

export function RegisterPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [storeName, setStoreName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);

  const registerMutation = useMutation({
    mutationFn: api.register,
    onSuccess: (data, variables) => {
      queryClient.clear();
      setToken(data.token);
      setStoredUser({
        email: variables.email,
        name: variables.name,
        storeName: data.store?.name || variables.storeName,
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

    if (!storeName.trim() || !email.trim() || !password) {
      setValidationError("Vui lòng điền đầy đủ tên cửa hàng, email và mật khẩu.");
      return;
    }

    const passwordErr = validatePassword(password);
    if (passwordErr) {
      setValidationError(passwordErr);
      return;
    }

    registerMutation.mutate({
      storeName: storeName.trim(),
      email: email.trim(),
      password,
      ...(name.trim() ? { name: name.trim() } : {}),
    });
  };

  const errorMessage =
    validationError ??
    (registerMutation.error ? getErrorMessage(registerMutation.error) : null);

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-[var(--color-bg)] p-[var(--space-4)] text-[var(--color-text)]">
      <div className="w-full max-w-md">
        <div className="mb-[var(--space-6)] text-center">
          <h1 className="font-semibold text-[length:var(--font-title)] text-[var(--color-text)]">
            <span className="inline-flex items-center justify-center gap-[var(--space-2)]">
              <LogoMark className="h-[1.1em]" />
              Shoptify Quản trị
            </span>
          </h1>
          <p className="mt-[var(--space-1)] text-[length:var(--font-base)] text-[var(--color-muted)]">
            Tạo cửa hàng trực tuyến mới trong vài giây
          </p>
        </div>

        <Card
          title="Đăng ký cửa hàng"
          subtitle="Khởi tạo tài khoản quản trị mới"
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

            <Input
              label="Họ và tên (tùy chọn)"
              type="text"
              autoComplete="name"
              placeholder="Ví dụ: Nguyễn Minh Anh"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />

            <Input
              label="Tên cửa hàng"
              type="text"
              placeholder="Ví dụ: Cửa hàng Sài Gòn"
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              required
            />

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
              autoComplete="new-password"
              placeholder={PASSWORD_HINT}
              hint={PASSWORD_HINT}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <Button
              type="submit"
              variant="primary"
              fullWidth
              loading={registerMutation.isPending}
            >
              Tạo cửa hàng
            </Button>
          </form>

          <p className="mt-[var(--space-4)] text-center text-[length:var(--font-base)] text-[var(--color-muted)]">
            Đã có tài khoản?{" "}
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
