import { useState, type FormEvent } from "react";
import { Badge, Button, Card, Input } from "@shoptify/ui";
import { SafeImage } from "../components/SafeImage";
import { useUnlockStoreMutation } from "../lib/queries";
import { usePageSeo } from "../lib/seo";
import type { StoreInfo } from "../types";

interface PasswordGatePageProps {
  store: StoreInfo;
}

export function PasswordGatePage({ store }: PasswordGatePageProps) {
  const [password, setPassword] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const unlockMutation = useUnlockStoreMutation(store.slug);

  const heroTitle = store.theme?.hero?.title?.trim();
  const heroSubtitle = store.theme?.hero?.subtitle?.trim();
  const heroImage = store.theme?.hero?.image?.trim();

  usePageSeo({
    title: `${store.name} — Cửa hàng đang bảo mật`,
    description: `Nhập mật khẩu để truy cập cửa hàng ${store.name}.`,
    image: heroImage,
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!password) {
      setValidationError("Vui lòng nhập mật khẩu cửa hàng.");
      return;
    }
    setValidationError(null);
    unlockMutation.mutate(password);
  };

  const serverError =
    unlockMutation.error instanceof Error
      ? unlockMutation.error.message
      : unlockMutation.isError
        ? "Không thể xác thực mật khẩu. Vui lòng thử lại."
        : null;

  const displayError = validationError ?? serverError ?? undefined;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--color-bg)] px-[var(--space-4)] py-[var(--space-8)] text-[var(--color-text)]">
      <div className="w-full max-w-md">
        <Card>
          <div className="flex flex-col gap-[var(--space-4)]">
            {heroImage && (
              <div className="relative h-36 w-full overflow-hidden rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)]">
                <SafeImage
                  src={heroImage}
                  alt={store.name}
                  loading="eager"
                  className="h-full w-full object-cover"
                />
              </div>
            )}

            <div className="flex flex-col gap-[var(--space-2)] text-center">
              <div className="flex justify-center">
                <Badge tone="neutral">Cửa hàng sắp ra mắt</Badge>
              </div>
              <h1 className="font-semibold uppercase tracking-wider text-[length:var(--font-title)] text-[var(--color-text)] sm:text-[length:calc(var(--font-title)*1.25)]">
                {store.name}
              </h1>
              {heroTitle && heroTitle !== store.name && (
                <p className="font-medium text-[length:var(--font-base)] text-[var(--color-text)]">
                  {heroTitle}
                </p>
              )}
              <p className="text-[length:var(--font-base)] text-[var(--color-muted)]">
                {heroSubtitle ||
                  "Cửa hàng hiện đang được bảo vệ bằng mật khẩu. Vui lòng nhập mật khẩu để tiếp tục."}
              </p>
            </div>

            <form
              onSubmit={handleSubmit}
              noValidate
              className="flex flex-col gap-[var(--space-4)]"
            >
              <Input
                label="Mật khẩu cửa hàng"
                name="password"
                type="password"
                autoComplete="current-password"
                placeholder="Nhập mật khẩu..."
                value={password}
                error={displayError}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (validationError) setValidationError(null);
                  if (unlockMutation.isError) unlockMutation.reset();
                }}
                required
              />

              <Button
                type="submit"
                fullWidth
                loading={unlockMutation.isPending}
              >
                Vào cửa hàng
              </Button>
            </form>
          </div>
        </Card>
      </div>
    </div>
  );
}
