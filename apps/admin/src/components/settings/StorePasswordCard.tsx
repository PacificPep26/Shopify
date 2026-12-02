import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge, Button, Card, Input } from "@shoptify/ui";
import { api } from "../../lib/api";
import { getErrorMessage } from "../../lib/format";

export function StorePasswordCard() {
  const queryClient = useQueryClient();
  const [enabled, setEnabled] = useState(false);
  const [password, setPassword] = useState("");
  const [initialized, setInitialized] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const passwordQuery = useQuery({
    queryKey: ["store-password"],
    queryFn: api.getStorePassword,
  });

  useEffect(() => {
    if (passwordQuery.data && !initialized) {
      setEnabled(Boolean(passwordQuery.data.enabled));
      setInitialized(true);
    }
  }, [passwordQuery.data, initialized]);

  const updateMutation = useMutation({
    mutationFn: () =>
      api.updateStorePassword({
        enabled,
        ...(password !== "" ? { password } : {}),
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(["store-password"], updated);
      setEnabled(Boolean(updated.enabled));
      setPassword("");
      setSavedNotice(
        updated.enabled
          ? "Đã bật bảo vệ mật khẩu cho cửa hàng."
          : "Đã tắt mật khẩu cửa hàng."
      );
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSavedNotice(null);
    updateMutation.mutate();
  };

  return (
    <Card
      title="Mật khẩu cửa hàng"
      subtitle="Khách phải nhập mật khẩu mới xem được cửa hàng, dùng khi chưa ra mắt"
      padding="md"
      actions={
        passwordQuery.data ? (
          <Badge tone={passwordQuery.data.enabled ? "warning" : "neutral"}>
            {passwordQuery.data.enabled ? "Đang khóa bằng mật khẩu" : "Đang mở công khai"}
          </Badge>
        ) : undefined
      }
    >
      {passwordQuery.isPending ? (
        <div
          role="status"
          aria-live="polite"
          className="h-24 animate-pulse motion-reduce:animate-none rounded-[var(--radius-sm)] bg-[var(--color-bg)]"
        >
          <span className="sr-only">Đang tải trạng thái mật khẩu cửa hàng...</span>
        </div>
      ) : passwordQuery.isError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-[var(--space-2)] rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_8%,var(--color-surface))] p-[var(--space-3)] text-[length:var(--font-base)] text-[var(--color-danger)]"
        >
          <span>{getErrorMessage(passwordQuery.error)}</span>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => passwordQuery.refetch()}
          >
            Thử lại
          </Button>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-[var(--space-4)]"
        >
          {updateMutation.error && (
            <div
              role="alert"
              className="rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_8%,var(--color-surface))] px-[var(--space-4)] py-[var(--space-3)] text-[length:var(--font-base)] text-[var(--color-danger)]"
            >
              {getErrorMessage(updateMutation.error)}
            </div>
          )}

          {savedNotice && (
            <div
              role="status"
              className="rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-success)_10%,var(--color-surface))] px-[var(--space-4)] py-[var(--space-2)] text-[length:var(--font-base)] text-[var(--color-success)]"
            >
              {savedNotice}
            </div>
          )}

          <label className="flex min-h-11 cursor-pointer items-start gap-[var(--space-3)] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] p-[var(--space-3)]">
            <input
              type="checkbox"
              checked={enabled}
              disabled={updateMutation.isPending}
              onChange={(e) => {
                setEnabled(e.target.checked);
                setSavedNotice(null);
              }}
              className="mt-[var(--space-1)] h-5 w-5 shrink-0 accent-[var(--color-primary)]"
            />
            <div className="flex flex-col gap-[var(--space-1)]">
              <span className="font-medium text-[length:var(--font-base)] text-[var(--color-text)]">
                Yêu cầu nhập mật khẩu để xem cửa hàng
              </span>
              <span className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                Khách phải nhập mật khẩu mới xem được cửa hàng, dùng khi chưa ra
                mắt.
              </span>
            </div>
          </label>

          {enabled && (
            <Input
              label="Mật khẩu cửa hàng"
              type="password"
              autoComplete="new-password"
              placeholder={
                passwordQuery.data?.enabled
                  ? "Để trống nếu giữ nguyên mật khẩu cũ"
                  : "Nhập mật khẩu từ 4 ký tự trở lên"
              }
              value={password}
              disabled={updateMutation.isPending}
              onChange={(e) => {
                setPassword(e.target.value);
                setSavedNotice(null);
              }}
              hint="Mật khẩu tối thiểu 4 ký tự; bắt buộc nhập khi bật lần đầu."
            />
          )}

          <div className="flex justify-end">
            <Button
              type="submit"
              variant="primary"
              loading={updateMutation.isPending}
            >
              Lưu mật khẩu cửa hàng
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}
