import { useEffect, useState } from "react";
import { Button } from "@shoptify/ui";
import { formatVnd } from "../lib/format";
import type { PaymentInstructions } from "../types";

interface BankTransferCardProps {
  instructions: PaymentInstructions;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to legacy textarea copy
    }
  }
  if (typeof document === "undefined") return false;
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

function isSafeQrUrl(url?: string): url is string {
  if (!url) return false;
  return url.startsWith("https://") || url.startsWith("http://") || url.startsWith("/");
}

export function BankTransferCard({ instructions }: BankTransferCardProps) {
  const [qrFailed, setQrFailed] = useState(false);
  const [copiedField, setCopiedField] = useState<"account" | "reference" | null>(
    null
  );

  useEffect(() => {
    setQrFailed(false);
  }, [instructions.qrUrl]);

  useEffect(() => {
    if (!copiedField) return;
    const timer = window.setTimeout(() => setCopiedField(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copiedField]);

  const handleCopy = async (field: "account" | "reference", value: string) => {
    const ok = await copyTextToClipboard(value);
    if (ok) {
      setCopiedField(field);
    }
  };

  const showQr = !qrFailed && isSafeQrUrl(instructions.qrUrl);

  return (
    <section
      aria-label="Hướng dẫn chuyển khoản"
      className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] p-[var(--space-4)]"
    >
      <h2 className="font-semibold text-[length:var(--font-title)] text-[var(--color-text)]">
        Chuyển khoản để hoàn tất đơn
      </h2>
      <p className="mt-[var(--space-1)] text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
        Vui lòng chuyển khoản đúng số tiền và nội dung bên dưới để đơn hàng được xác nhận nhanh chóng.
      </p>

      <div className="mt-[var(--space-4)] flex flex-col gap-[var(--space-4)] sm:flex-row sm:items-start">
        {showQr && (
          <div className="shrink-0 self-center sm:self-start">
            <img
              src={instructions.qrUrl}
              alt={`Mã QR chuyển khoản ${instructions.reference}`}
              width={200}
              height={200}
              onError={() => setQrFailed(true)}
              className="h-[200px] w-[200px] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] object-contain"
            />
          </div>
        )}

        <dl className="flex min-w-0 flex-1 flex-col gap-[var(--space-3)] text-[length:var(--font-base)]">
          <div className="flex flex-wrap items-baseline justify-between gap-[var(--space-2)] border-b border-[var(--color-border)] pb-[var(--space-2)]">
            <dt className="text-[var(--color-muted)]">Ngân hàng</dt>
            <dd className="font-semibold text-[var(--color-text)] break-words">
              {instructions.bankCode}
            </dd>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)] border-b border-[var(--color-border)] pb-[var(--space-2)]">
            <dt className="text-[var(--color-muted)]">Số tài khoản</dt>
            <dd className="flex flex-wrap items-center gap-[var(--space-2)]">
              <span className="font-semibold text-[var(--color-text)] break-all">
                {instructions.accountNumber}
              </span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                aria-label="Sao chép số tài khoản"
                onClick={() =>
                  void handleCopy("account", instructions.accountNumber)
                }
              >
                {copiedField === "account" ? "Đã sao chép" : "Sao chép"}
              </Button>
            </dd>
          </div>

          <div className="flex flex-wrap items-baseline justify-between gap-[var(--space-2)] border-b border-[var(--color-border)] pb-[var(--space-2)]">
            <dt className="text-[var(--color-muted)]">Tên chủ tài khoản</dt>
            <dd className="font-semibold text-[var(--color-text)] break-words">
              {instructions.accountName}
            </dd>
          </div>

          <div className="flex flex-wrap items-baseline justify-between gap-[var(--space-2)] border-b border-[var(--color-border)] pb-[var(--space-2)]">
            <dt className="text-[var(--color-muted)]">Số tiền</dt>
            <dd className="font-semibold text-[length:var(--font-title)] text-[var(--color-text)]">
              {formatVnd(instructions.amount)}
            </dd>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)] border-b border-[var(--color-border)] pb-[var(--space-2)]">
            <dt className="text-[var(--color-muted)]">Nội dung chuyển khoản</dt>
            <dd className="flex flex-wrap items-center gap-[var(--space-2)]">
              <span className="font-semibold text-[var(--color-text)] break-all">
                {instructions.reference}
              </span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                aria-label="Sao chép nội dung chuyển khoản"
                onClick={() =>
                  void handleCopy("reference", instructions.reference)
                }
              >
                {copiedField === "reference" ? "Đã sao chép" : "Sao chép"}
              </Button>
            </dd>
          </div>

          {instructions.note && instructions.note.trim() && (
            <div className="flex flex-col gap-[var(--space-1)]">
              <dt className="text-[var(--color-muted)]">Ghi chú</dt>
              <dd className="whitespace-pre-wrap break-words text-[var(--color-text)]">
                {instructions.note}
              </dd>
            </div>
          )}
        </dl>
      </div>
    </section>
  );
}
