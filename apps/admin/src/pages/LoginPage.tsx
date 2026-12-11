import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button, Card, Input, LogoMark } from "@shoptify/ui";
import { api } from "../lib/api";
import { isAuthenticated, setStoredUser, setToken } from "../lib/auth";
import { getErrorMessage } from "../lib/format";
import type { AuthLoginSuccessResponse } from "../types";

export function LoginPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [challenge, setChallenge] = useState<string | null>(null);
  const [useRecoveryCode, setUseRecoveryCode] = useState(false);
  const [totpCode, setTotpCode] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);

  const routeNotice =
    typeof (location.state as { notice?: unknown } | null)?.notice === "string"
      ? (location.state as { notice: string }).notice
      : null;

  const completeLogin = (
    data: AuthLoginSuccessResponse,
    userEmail: string
  ) => {
    queryClient.clear();
    setToken(data.token);
    setStoredUser({
      email: userEmail,
      storeName: data.stores?.[0]?.name,
    });
    navigate("/", { replace: true });
  };

  const loginMutation = useMutation({
    mutationFn: api.login,
    onSuccess: (data, variables) => {
      if (data.twoFactorRequired) {
        setChallenge(data.challenge);
        setUseRecoveryCode(false);
        setTotpCode("");
        setRecoveryCode("");
        setValidationError(null);
        return;
      }
      completeLogin(data, variables.email);
    },
  });

  const verifyMutation = useMutation({
    mutationFn: api.verifyTwoFactor,
    onSuccess: (data) => {
      if (data.twoFactorRequired) return;
      completeLogin(data, email.trim());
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

  const handleVerifySubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!challenge) return;
    setValidationError(null);

    if (useRecoveryCode) {
      const clean = recoveryCode.trim();
      if (!clean) {
        setValidationError("Vui lòng nhập mã khôi phục.");
        return;
      }
      verifyMutation.mutate({ challenge, recoveryCode: clean });
      return;
    }

    const clean = totpCode.trim();
    if (!clean) {
      setValidationError("Vui lòng nhập mã 6 số từ ứng dụng xác thực.");
      return;
    }
    verifyMutation.mutate({ challenge, code: clean });
  };

  const handleBackToStepOne = () => {
    setChallenge(null);
    setUseRecoveryCode(false);
    setTotpCode("");
    setRecoveryCode("");
    setValidationError(null);
    verifyMutation.reset();
    loginMutation.reset();
  };

  const errorMessage =
    validationError ??
    (challenge
      ? verifyMutation.error
        ? getErrorMessage(verifyMutation.error)
        : null
      : loginMutation.error
        ? getErrorMessage(loginMutation.error)
        : null);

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
            Đăng nhập để quản lý cửa hàng của bạn
          </p>
        </div>

        <Card
          title={challenge ? "Xác thực 2 lớp" : "Đăng nhập"}
          subtitle={
            challenge
              ? useRecoveryCode
                ? "Nhập mã khôi phục dùng một lần để tiếp tục"
                : "Nhập mã 6 số từ ứng dụng xác thực của bạn"
              : "Nhập thông tin tài khoản quản trị"
          }
          padding="lg"
        >
          {challenge ? (
            <form
              onSubmit={handleVerifySubmit}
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

              {useRecoveryCode ? (
                <Input
                  label="Mã khôi phục"
                  type="text"
                  autoComplete="one-time-code"
                  placeholder="xxxxx-xxxxx"
                  value={recoveryCode}
                  disabled={verifyMutation.isPending}
                  onChange={(e) => {
                    setRecoveryCode(e.target.value);
                    setValidationError(null);
                  }}
                  required
                  autoFocus
                />
              ) : (
                <Input
                  label="Mã 6 số từ ứng dụng xác thực"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="000000"
                  maxLength={6}
                  value={totpCode}
                  disabled={verifyMutation.isPending}
                  onChange={(e) => {
                    setTotpCode(e.target.value);
                    setValidationError(null);
                  }}
                  required
                  autoFocus
                />
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={verifyMutation.isPending}
                  onClick={() => {
                    setUseRecoveryCode((prev) => !prev);
                    setValidationError(null);
                    verifyMutation.reset();
                  }}
                  className="inline-flex min-h-11 items-center text-[length:var(--font-base)] font-medium text-[var(--color-accent)] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] cursor-pointer md:min-h-0"
                >
                  {useRecoveryCode
                    ? "Dùng mã 6 số từ ứng dụng"
                    : "Dùng mã khôi phục"}
                </button>
              </div>

              <div className="flex flex-col gap-[var(--space-2)]">
                <Button
                  type="submit"
                  variant="primary"
                  fullWidth
                  loading={verifyMutation.isPending}
                >
                  Xác nhận
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  fullWidth
                  disabled={verifyMutation.isPending}
                  onClick={handleBackToStepOne}
                >
                  Quay lại
                </Button>
              </div>
            </form>
          ) : (
            <>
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
                    className="inline-flex min-h-11 items-center text-[length:var(--font-base)] font-medium text-[var(--color-accent)] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] md:min-h-0"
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
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
