import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { useMutation } from "@tanstack/react-query";
import { Button, Card, Input } from "@shoptify/ui";
import { api } from "../lib/api";
import { getErrorMessage } from "../lib/format";

const SENT_MESSAGE =
  "Nếu email tồn tại, chúng tôi đã gửi liên kết đặt lại mật khẩu";

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const forgotMutation = useMutation({
    mutationFn: api.forgotPassword,
    onSuccess: () => {
      setSubmitted(true);
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setValidationError(null);
    setSubmitted(false);

    const trimmed = email.trim();
    if (!trimmed) {
      setValidationError("Vui lòng nhập địa chỉ email.");
      return;
    }

    forgotMutation.mutate({ email: trimmed });
  };

  const errorMessage =
    validationError ??
    (forgotMutation.error ? getErrorMessage(forgotMutation.error) : null);

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-[var(--color-bg)] p-[var(--space-4)] text-[var(--color-text)]">
      <div className="w-full max-w-md">
        <div className="mb-[var(--space-6)] text-center">
          <h1 className="font-semibold text-[length:var(--font-title)] text-[var(--color-text)]">
            Shoptify Quản trị
          </h1>
          <p className="mt-[var(--space-1)] text-[length:var(--font-base)] text-[var(--color-muted)]">
            Khôi phục quyền truy cập tài khoản của bạn
          </p>
        </div>

        <Card
          title="Quên mật khẩu"
          subtitle="Nhập email đã đăng ký để nhận liên kết đặt lại mật khẩu"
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

            {submitted && (
              <div
                role="status"
                className="rounded-[var(--radius-sm)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-success)_10%,var(--color-surface))] px-[var(--space-3)] py-[var(--space-2)] text-[length:var(--font-base)] text-[var(--color-success)]"
              >
                {SENT_MESSAGE}
              </div>
            )}

            <Input
              label="Email"
              type="email"
              autoComplete="email"
              placeholder="ban@cuahang.vn"
              value={email}
              disabled={forgotMutation.isPending}
              onChange={(e) => {
                setEmail(e.target.value);
                setValidationError(null);
              }}
              required
            />

            <Button
              type="submit"
              variant="primary"
              fullWidth
              loading={forgotMutation.isPending}
            >
              Gửi liên kết đặt lại
            </Button>
          </form>

          <p className="mt-[var(--space-4)] text-center text-[length:var(--font-base)] text-[var(--color-muted)]">
            Đã nhớ mật khẩu?{" "}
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
