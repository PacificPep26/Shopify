import { useEffect, useState, type FormEvent, type KeyboardEvent } from "react";
import { Badge, Button, Card, Input } from "@shoptify/ui";
import { Textarea } from "../Textarea";
import type { Order } from "../../types";

export interface OrderNotesTagsCardProps {
  order: Order;
  disabled: boolean;
  saving: boolean;
  error: string | null;
  onSave: (payload: { note: string; tags: string[] }) => Promise<void>;
}

export function OrderNotesTagsCard({
  order,
  disabled,
  saving,
  error,
  onSave,
}: OrderNotesTagsCardProps) {
  const [note, setNote] = useState(order.note ?? "");
  const [tags, setTags] = useState<string[]>(order.tags ?? []);
  const [tagInput, setTagInput] = useState("");
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setNote(order.note ?? "");
    setTags(order.tags ?? []);
  }, [order._id, order.note, order.tags]);

  const initialNote = order.note ?? "";
  const initialTags = order.tags ?? [];
  const isDirty =
    note !== initialNote ||
    tags.length !== initialTags.length ||
    tags.some((t, i) => t !== initialTags[i]);

  const addTag = () => {
    const cleaned = tagInput.trim().slice(0, 40);
    if (!cleaned) return;
    if (tags.length >= 20) return;
    if (!tags.includes(cleaned)) {
      setTags((prev) => [...prev, cleaned]);
      setSavedNotice(false);
    }
    setTagInput("");
  };

  const handleTagKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      addTag();
    }
  };

  const removeTag = (target: string) => {
    setTags((prev) => prev.filter((t) => t !== target));
    setSavedNotice(false);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSavedNotice(false);
    try {
      await onSave({ note: note.slice(0, 2000), tags });
      setSavedNotice(true);
    } catch {
      // Error surfaced via props
    }
  };

  return (
    <Card title="Ghi chú & Thẻ" padding="md">
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-[var(--space-4)]"
      >
        {error && (
          <div
            role="alert"
            className="rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_8%,var(--color-surface))] px-[var(--space-3)] py-[var(--space-2)] text-[length:var(--font-base)] text-[var(--color-danger)]"
          >
            {error}
          </div>
        )}

        {savedNotice && !error && (
          <div
            role="status"
            className="rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-success)_10%,var(--color-surface))] px-[var(--space-3)] py-[var(--space-2)] text-[length:var(--font-base)] text-[var(--color-success)]"
          >
            Đã lưu ghi chú và thẻ.
          </div>
        )}

        <Textarea
          label="Ghi chú đơn hàng"
          placeholder="Nhập ghi chú xử lý, yêu cầu giao hàng..."
          rows={3}
          maxLength={2000}
          value={note}
          disabled={disabled || saving}
          onChange={(e) => {
            setNote(e.target.value);
            setSavedNotice(false);
          }}
        />

        <div className="flex flex-col gap-[var(--space-2)]">
          <div className="flex items-end gap-[var(--space-2)]">
            <div className="min-w-0 flex-1">
              <Input
                label="Thẻ phân loại"
                placeholder="Ví dụ: VIP, Giao gấp"
                maxLength={40}
                value={tagInput}
                disabled={disabled || saving || tags.length >= 20}
                onKeyDown={handleTagKeyDown}
                onChange={(e) => setTagInput(e.target.value)}
              />
            </div>
            <Button
              variant="secondary"
              disabled={disabled || saving || !tagInput.trim() || tags.length >= 20}
              onClick={addTag}
            >
              Thêm
            </Button>
          </div>

          {tags.length > 0 ? (
            <div className="flex flex-wrap gap-[var(--space-2)] pt-[var(--space-1)]">
              {tags.map((tag) => (
                <Badge key={tag} tone="info" className="gap-[var(--space-1)]">
                  <span className="break-all">{tag}</span>
                  {!disabled && (
                    <button
                      type="button"
                      onClick={() => removeTag(tag)}
                      disabled={saving}
                      aria-label={`Xóa thẻ ${tag}`}
                      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[var(--radius-pill)] text-[var(--color-accent)] hover:bg-[color-mix(in_srgb,var(--color-accent)_18%,transparent)] focus-visible:outline-2 focus-visible:outline-[var(--color-accent)] cursor-pointer md:min-h-5 md:min-w-5"
                    >
                      ×
                    </button>
                  )}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
              Chưa có thẻ nào.
            </p>
          )}
        </div>

        {!disabled && (
          <div className="flex justify-end">
            <Button
              type="submit"
              variant="secondary"
              loading={saving}
              disabled={!isDirty || saving}
            >
              Lưu ghi chú & thẻ
            </Button>
          </div>
        )}
      </form>
    </Card>
  );
}
