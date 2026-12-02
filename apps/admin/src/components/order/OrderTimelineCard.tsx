import { useMemo, useState, type FormEvent } from "react";
import { Badge, Button, Card } from "@shoptify/ui";
import { Textarea } from "../Textarea";
import { formatDateTime, getOrderEventMeta } from "../../lib/format";
import type { OrderEvent } from "../../types";

export interface OrderTimelineCardProps {
  events: OrderEvent[];
  submitting: boolean;
  error: string | null;
  onSubmitComment: (message: string) => Promise<void>;
}

export function OrderTimelineCard({
  events,
  submitting,
  error,
  onSubmitComment,
}: OrderTimelineCardProps) {
  const [message, setMessage] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);

  const sortedEvents = useMemo(() => {
    return [...events].sort((a, b) => {
      const ta = new Date(a.at).getTime();
      const tb = new Date(b.at).getTime();
      return (Number.isFinite(ta) ? ta : 0) - (Number.isFinite(tb) ? tb : 0);
    });
  }, [events]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = message.trim();
    if (!trimmed) {
      setValidationError("Vui lòng nhập nội dung bình luận.");
      return;
    }
    setValidationError(null);
    try {
      await onSubmitComment(trimmed);
      setMessage("");
    } catch {
      // Error surfaced via props
    }
  };

  const displayError = validationError || error;

  return (
    <Card title="Dòng thời gian & Bình luận nội bộ" padding="md">
      <div className="flex flex-col gap-[var(--space-4)]">
        {sortedEvents.length === 0 ? (
          <p className="text-[length:var(--font-base)] text-[var(--color-muted)]">
            Chưa có sự kiện nào được ghi nhận.
          </p>
        ) : (
          <ol className="flex flex-col gap-[var(--space-3)] border-l-2 border-[var(--color-border)] pl-[var(--space-4)]">
            {sortedEvents.map((ev, index) => {
              const meta = getOrderEventMeta(ev.type);
              const isComment = ev.type === "comment";
              return (
                <li
                  key={ev._id || `${ev.type}-${ev.at}-${index}`}
                  className={
                    isComment
                      ? "rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] p-[var(--space-3)]"
                      : "flex flex-col gap-[var(--space-1)]"
                  }
                >
                  <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
                    <Badge tone={meta.tone}>{meta.label}</Badge>
                    <time className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                      {formatDateTime(ev.at)}
                    </time>
                  </div>
                  <p className="mt-[var(--space-1)] break-words text-[length:var(--font-base)] text-[var(--color-text)]">
                    {ev.message}
                  </p>
                </li>
              );
            })}
          </ol>
        )}

        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-[var(--space-3)] border-t border-[var(--color-border)] pt-[var(--space-4)]"
        >
          {displayError && (
            <div
              role="alert"
              className="rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_8%,var(--color-surface))] px-[var(--space-3)] py-[var(--space-2)] text-[length:var(--font-base)] text-[var(--color-danger)]"
            >
              {displayError}
            </div>
          )}

          <Textarea
            label="Bình luận nội bộ"
            placeholder="Ghi chú nội bộ cho nhân viên (khách hàng không thấy)..."
            rows={2}
            maxLength={1000}
            value={message}
            disabled={submitting}
            onChange={(e) => {
              setMessage(e.target.value);
              setValidationError(null);
            }}
          />

          <div className="flex justify-end">
            <Button type="submit" variant="secondary" loading={submitting}>
              Gửi bình luận
            </Button>
          </div>
        </form>
      </div>
    </Card>
  );
}
