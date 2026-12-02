import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Card, Input, ResourceForm, Select } from "@shoptify/ui";
import { api } from "../lib/api";
import { getErrorMessage } from "../lib/format";
import { useSession } from "../lib/session";
import { viResourceFormLabels } from "../lib/ui-labels";
import type { MenuItem, StoreMenus } from "../types";

const MAX_MENU_ITEMS = 12;

interface MenuItemDraft {
  localKey: string;
  label: string;
  url: string;
}

interface MenusDraft {
  header: MenuItemDraft[];
  footer: MenuItemDraft[];
}

function createItemKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `menu-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function toDraftList(items: MenuItem[] | undefined): MenuItemDraft[] {
  if (!Array.isArray(items)) return [];
  return items.map((it) => ({
    localKey: createItemKey(),
    label: it.label ?? "",
    url: it.url ?? "",
  }));
}

interface SuggestedLink {
  label: string;
  url: string;
  group: string;
}

export function MenusPage() {
  const queryClient = useQueryClient();
  const { hasAccess } = useSession();
  const canLoadCollections = hasAccess("products");

  const [form, setForm] = useState<MenusDraft>({ header: [], footer: [] });
  const [initialized, setInitialized] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const menusQuery = useQuery({
    queryKey: ["menus"],
    queryFn: api.getMenus,
  });

  const pagesQuery = useQuery({
    queryKey: ["pages"],
    queryFn: api.getPages,
  });

  const collectionsQuery = useQuery({
    queryKey: ["collections"],
    queryFn: api.getCollections,
    enabled: canLoadCollections,
  });

  useEffect(() => {
    if (menusQuery.data && !initialized) {
      setForm({
        header: toDraftList(menusQuery.data.header),
        footer: toDraftList(menusQuery.data.footer),
      });
      setInitialized(true);
    }
  }, [menusQuery.data, initialized]);

  const suggestedLinks = useMemo<SuggestedLink[]>(() => {
    const items: SuggestedLink[] = [
      { label: "Trang chủ", url: "/", group: "Mặc định" },
      { label: "Bộ sưu tập", url: "/collections", group: "Mặc định" },
      { label: "Tìm kiếm", url: "/search", group: "Mặc định" },
      { label: "Tra cứu đơn hàng", url: "/track", group: "Mặc định" },
      { label: "Giỏ hàng", url: "/cart", group: "Mặc định" },
    ];

    for (const col of collectionsQuery.data ?? []) {
      items.push({
        label: col.title,
        url: `/collections/${col._id}`,
        group: "Bộ sưu tập",
      });
    }

    for (const pg of pagesQuery.data ?? []) {
      items.push({
        label: pg.title,
        url: `/pages/${pg.handle}`,
        group: "Trang nội dung",
      });
    }

    return items;
  }, [collectionsQuery.data, pagesQuery.data]);

  const suggestionOptions = useMemo(
    () =>
      suggestedLinks.map((s) => ({
        label: `[${s.group}] ${s.label} (${s.url})`,
        value: s.url,
      })),
    [suggestedLinks]
  );

  const updateMutation = useMutation({
    mutationFn: (payload: StoreMenus) => api.updateMenus(payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(["menus"], updated);
      setDirty(false);
      setSavedNotice("Đã lưu cấu hình menu Đầu trang và Chân trang.");
    },
  });

  const addItem = (section: keyof MenusDraft) => {
    setForm((prev) => {
      if (prev[section].length >= MAX_MENU_ITEMS) return prev;
      return {
        ...prev,
        [section]: [
          ...prev[section],
          { localKey: createItemKey(), label: "", url: "/" },
        ],
      };
    });
    setDirty(true);
    setSavedNotice(null);
  };

  const updateItem = (
    section: keyof MenusDraft,
    localKey: string,
    patch: Partial<MenuItemDraft>
  ) => {
    setForm((prev) => ({
      ...prev,
      [section]: prev[section].map((item) =>
        item.localKey === localKey ? { ...item, ...patch } : item
      ),
    }));
    setDirty(true);
    setSavedNotice(null);
  };

  const removeItem = (section: keyof MenusDraft, localKey: string) => {
    setForm((prev) => ({
      ...prev,
      [section]: prev[section].filter((item) => item.localKey !== localKey),
    }));
    setDirty(true);
    setSavedNotice(null);
  };

  const moveItem = (section: keyof MenusDraft, index: number, delta: -1 | 1) => {
    setForm((prev) => {
      const target = index + delta;
      const list = [...prev[section]];
      if (target < 0 || target >= list.length) return prev;
      const [moved] = list.splice(index, 1);
      list.splice(target, 0, moved);
      return { ...prev, [section]: list };
    });
    setDirty(true);
    setSavedNotice(null);
  };

  const applySuggestion = (
    section: keyof MenusDraft,
    item: MenuItemDraft,
    selectedUrl: string
  ) => {
    if (!selectedUrl) return;
    const match = suggestedLinks.find((s) => s.url === selectedUrl);
    const shouldAutofillLabel =
      !item.label.trim() ||
      suggestedLinks.some((s) => s.url === item.url && s.label === item.label);
    updateItem(section, item.localKey, {
      url: selectedUrl,
      ...(shouldAutofillLabel && match ? { label: match.label } : {}),
    });
  };

  const handleSubmit = async () => {
    setSavedNotice(null);
    await updateMutation.mutateAsync({
      header: form.header.map((it) => ({
        label: it.label.trim(),
        url: it.url.trim(),
      })),
      footer: form.footer.map((it) => ({
        label: it.label.trim(),
        url: it.url.trim(),
      })),
    });
  };

  if (menusQuery.isPending) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col gap-[var(--space-4)]"
      >
        <span className="sr-only">Đang tải cấu hình menu...</span>
        <div className="h-12 animate-pulse motion-reduce:animate-none rounded-[var(--radius-md)] bg-[var(--color-surface)]" />
        <div className="h-72 animate-pulse motion-reduce:animate-none rounded-[var(--radius-md)] bg-[var(--color-surface)]" />
      </div>
    );
  }

  if (menusQuery.isError) {
    return (
      <Card title="Menu điều hướng">
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-[var(--space-3)] rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_8%,var(--color-surface))] p-[var(--space-4)] text-[length:var(--font-base)] text-[var(--color-danger)]"
        >
          <span>{getErrorMessage(menusQuery.error)}</span>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => menusQuery.refetch()}
          >
            Thử lại
          </Button>
        </div>
      </Card>
    );
  }

  const renderSection = (
    section: keyof MenusDraft,
    title: string,
    subtitle: string
  ) => {
    const items = form[section];
    return (
      <Card
        title={`${title} (${items.length}/${MAX_MENU_ITEMS})`}
        subtitle={subtitle}
        padding="md"
        actions={
          <Button
            variant="secondary"
            size="sm"
            disabled={
              updateMutation.isPending || items.length >= MAX_MENU_ITEMS
            }
            onClick={() => addItem(section)}
          >
            + Thêm mục
          </Button>
        }
      >
        {items.length === 0 ? (
          <div className="flex flex-col items-start gap-[var(--space-3)] rounded-[var(--radius-md)] border border-dashed border-[var(--color-border)] bg-[var(--color-bg)] p-[var(--space-4)]">
            <p className="text-[length:var(--font-base)] text-[var(--color-muted)]">
              Chưa có mục nào. Khi để trống, cửa hàng dùng menu mặc định (Trang
              chủ, Bộ sưu tập, Tra cứu đơn hàng).
            </p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => addItem(section)}
            >
              + Thêm mục đầu tiên
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-[var(--space-3)]">
            {items.map((item, idx) => (
              <div
                key={item.localKey}
                className="flex flex-col gap-[var(--space-3)] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] p-[var(--space-3)]"
              >
                <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
                  <span className="font-semibold text-[length:var(--font-base)] text-[var(--color-text)]">
                    Mục #{idx + 1}
                  </span>
                  <div className="flex flex-wrap items-center gap-[var(--space-2)]">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={updateMutation.isPending || idx === 0}
                      onClick={() => moveItem(section, idx, -1)}
                      aria-label={`Di chuyển mục ${idx + 1} lên`}
                    >
                      Lên
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={
                        updateMutation.isPending || idx === items.length - 1
                      }
                      onClick={() => moveItem(section, idx, 1)}
                      aria-label={`Di chuyển mục ${idx + 1} xuống`}
                    >
                      Xuống
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={updateMutation.isPending}
                      onClick={() => removeItem(section, item.localKey)}
                    >
                      Xóa
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-[var(--space-3)] sm:grid-cols-2">
                  <Input
                    label="Nhãn hiển thị"
                    placeholder="Ví dụ: Chính sách đổi trả"
                    maxLength={40}
                    value={item.label}
                    disabled={updateMutation.isPending}
                    onChange={(e) =>
                      updateItem(section, item.localKey, {
                        label: e.target.value,
                      })
                    }
                  />
                  <Input
                    label="Đường dẫn (URL)"
                    placeholder="/collections hoặc https://..."
                    maxLength={300}
                    value={item.url}
                    disabled={updateMutation.isPending}
                    onChange={(e) =>
                      updateItem(section, item.localKey, {
                        url: e.target.value,
                      })
                    }
                    hint="Đường dẫn nội bộ bắt đầu bằng / hoặc liên kết https://"
                  />
                </div>

                <Select
                  label="Gợi ý liên kết có sẵn"
                  placeholder="Chọn nhanh từ bộ sưu tập hoặc trang nội dung..."
                  value={
                    suggestionOptions.some((o) => o.value === item.url)
                      ? item.url
                      : ""
                  }
                  options={suggestionOptions}
                  disabled={updateMutation.isPending}
                  onChange={(e) =>
                    applySuggestion(section, item, e.target.value)
                  }
                />
              </div>
            ))}
          </div>
        )}
      </Card>
    );
  };

  return (
    <ResourceForm<MenusDraft>
      title="Menu điều hướng"
      subtitle="Quản lý liên kết hiển thị ở Đầu trang (Header) và Chân trang (Footer) trên storefront"
      dirty={dirty}
      error={
        updateMutation.error ? getErrorMessage(updateMutation.error) : null
      }
      submitting={updateMutation.isPending}
      submitLabel="Lưu menu"
      draftLabel="Lưu nháp cục bộ"
      draftKey="shoptify_draft_menus"
      draftValue={form}
      onRestoreDraft={(draft) => {
        setForm({
          header: Array.isArray(draft.header) ? draft.header : [],
          footer: Array.isArray(draft.footer) ? draft.footer : [],
        });
        setDirty(true);
      }}
      onSubmit={handleSubmit}
      labels={viResourceFormLabels}
      aside={
        <Card title="Gợi ý liên kết có sẵn" padding="md">
          <p className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
            Danh sách đường dẫn nội bộ hiện có của cửa hàng:
          </p>
          <ul className="mt-[var(--space-3)] flex flex-col gap-[var(--space-2)] text-[length:calc(var(--font-base)*0.857)]">
            {suggestedLinks.map((link) => (
              <li
                key={`${link.group}-${link.url}`}
                className="flex flex-col rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] px-[var(--space-3)] py-[var(--space-2)]"
              >
                <span className="font-medium text-[var(--color-text)]">
                  {link.label}
                </span>
                <span className="break-all text-[var(--color-muted)]">
                  {link.url}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      }
    >
      {savedNotice && (
        <div
          role="status"
          className="rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-success)_10%,var(--color-surface))] px-[var(--space-4)] py-[var(--space-2)] text-[length:var(--font-base)] text-[var(--color-success)]"
        >
          {savedNotice}
        </div>
      )}

      {renderSection(
        "header",
        "Menu Đầu trang",
        "Hiển thị trên thanh điều hướng chính của cửa hàng (tối đa 12 mục)"
      )}

      {renderSection(
        "footer",
        "Menu Chân trang",
        "Thường dùng cho trang Giới thiệu, Chính sách, Liên hệ (tối đa 12 mục)"
      )}
    </ResourceForm>
  );
}
