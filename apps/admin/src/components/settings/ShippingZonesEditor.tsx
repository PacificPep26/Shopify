import { useMemo, useState } from "react";
import { Badge, Button, Input, VN_PROVINCES } from "@shoptify/ui";

export interface ShippingZoneDraft {
  localKey: string;
  name: string;
  provinces: string[];
  flatRateText: string;
  perKgText: string;
  includedKgText: string;
  freeOverText: string;
}

export interface ShippingZonesEditorProps {
  zones: ShippingZoneDraft[];
  onChange: (nextZones: ShippingZoneDraft[]) => void;
  disabled?: boolean;
}

const MAX_ZONES = 20;

export function createZoneKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `zone-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function foldProvince(value: string): string {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .trim();
}

export function ShippingZonesEditor({
  zones,
  onChange,
  disabled = false,
}: ShippingZonesEditorProps) {
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});
  const [provinceSearch, setProvinceSearch] = useState<Record<string, string>>(
    {}
  );
  const [customProvinceText, setCustomProvinceText] = useState<
    Record<string, string>
  >({});

  const duplicateProvinces = useMemo(() => {
    const counts = new Map<string, { label: string; count: number }>();
    for (const z of zones) {
      const seenInZone = new Set<string>();
      for (const p of z.provinces) {
        const key = foldProvince(p);
        if (!key || seenInZone.has(key)) continue;
        seenInZone.add(key);
        const cur = counts.get(key);
        if (cur) {
          cur.count += 1;
        } else {
          counts.set(key, { label: p, count: 1 });
        }
      }
    }
    return Array.from(counts.values())
      .filter((item) => item.count > 1)
      .map((item) => item.label);
  }, [zones]);

  const handleAddZone = () => {
    if (zones.length >= MAX_ZONES) return;
    const key = createZoneKey();
    const next: ShippingZoneDraft = {
      localKey: key,
      name: `Khu vực ${zones.length + 1}`,
      provinces: [],
      flatRateText: "30000",
      perKgText: "0",
      includedKgText: "0",
      freeOverText: "",
    };
    onChange([...zones, next]);
    setExpandedKeys((prev) => ({ ...prev, [key]: true }));
  };

  const handleRemoveZone = (localKey: string) => {
    onChange(zones.filter((z) => z.localKey !== localKey));
  };

  const handleMoveZone = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= zones.length) return;
    const next = [...zones];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onChange(next);
  };

  const updateZone = (
    localKey: string,
    patch: Partial<ShippingZoneDraft>
  ) => {
    onChange(
      zones.map((z) => (z.localKey === localKey ? { ...z, ...patch } : z))
    );
  };

  const toggleProvince = (zone: ShippingZoneDraft, province: string) => {
    const targetFold = foldProvince(province);
    const exists = zone.provinces.some((p) => foldProvince(p) === targetFold);
    const nextProvinces = exists
      ? zone.provinces.filter((p) => foldProvince(p) !== targetFold)
      : [...zone.provinces, province];
    updateZone(zone.localKey, { provinces: nextProvinces });
  };

  const selectAllProvinces = (zone: ShippingZoneDraft) => {
    const existingCustom = zone.provinces.filter(
      (p) => !VN_PROVINCES.some((vp) => foldProvince(vp) === foldProvince(p))
    );
    updateZone(zone.localKey, {
      provinces: [...VN_PROVINCES, ...existingCustom],
    });
  };

  const clearAllProvinces = (zone: ShippingZoneDraft) => {
    updateZone(zone.localKey, { provinces: [] });
  };

  const addCustomProvince = (zone: ShippingZoneDraft) => {
    const raw = (customProvinceText[zone.localKey] || "").trim();
    if (!raw) return;
    const parts = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;

    const next = [...zone.provinces];
    for (const part of parts) {
      if (!next.some((p) => foldProvince(p) === foldProvince(part))) {
        next.push(part);
      }
    }
    updateZone(zone.localKey, { provinces: next });
    setCustomProvinceText((prev) => ({ ...prev, [zone.localKey]: "" }));
  };

  return (
    <div className="flex flex-col gap-[var(--space-3)] border-t border-[var(--color-border)] pt-[var(--space-4)]">
      <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
        <div className="min-w-0">
          <h3 className="font-semibold text-[length:var(--font-base)] text-[var(--color-text)]">
            Khu vực giao hàng ({zones.length}/{MAX_ZONES})
          </h3>
          <p className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
            Khi có khu vực, phí ship tính theo khu vực khớp tỉnh/thành đầu tiên.
            Khu vực để trống danh sách tỉnh là khu vực mặc định cho mọi nơi còn lại.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          disabled={disabled || zones.length >= MAX_ZONES}
          onClick={handleAddZone}
        >
          + Thêm khu vực
        </Button>
      </div>

      {duplicateProvinces.length > 0 && (
        <div
          role="status"
          className="rounded-[var(--radius-sm)] border border-[color-mix(in_srgb,var(--color-warning)_40%,transparent)] bg-[color-mix(in_srgb,var(--color-warning)_12%,var(--color-surface))] px-[var(--space-3)] py-[var(--space-2)] text-[length:calc(var(--font-base)*0.857)] text-[var(--color-text)]"
        >
          <strong>Lưu ý trùng tỉnh/thành:</strong>{" "}
          {duplicateProvinces.join(", ")} đang xuất hiện ở nhiều khu vực. Khi
          tính phí vận chuyển, khu vực đầu tiên khớp sẽ được áp dụng.
        </div>
      )}

      {zones.length === 0 ? (
        <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-border)] bg-[var(--color-bg)] p-[var(--space-4)] text-[length:var(--font-base)] text-[var(--color-muted)]">
          Chưa cấu hình khu vực riêng — hệ thống đang áp dụng mức phí mặc định
          phía trên cho toàn quốc.
        </div>
      ) : (
        <div className="flex flex-col gap-[var(--space-3)]">
          {zones.map((zone, idx) => {
            const isExpanded = expandedKeys[zone.localKey] ?? true;
            const searchTerm = foldProvince(provinceSearch[zone.localKey] || "");
            const filteredProvinces = VN_PROVINCES.filter(
              (p) => !searchTerm || foldProvince(p).includes(searchTerm)
            );
            const customOnly = zone.provinces.filter(
              (p) =>
                !VN_PROVINCES.some((vp) => foldProvince(vp) === foldProvince(p))
            );
            const allStandardSelected = VN_PROVINCES.every((vp) =>
              zone.provinces.some((p) => foldProvince(p) === foldProvince(vp))
            );

            return (
              <div
                key={zone.localKey}
                className="flex flex-col gap-[var(--space-3)] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] p-[var(--space-3)]"
              >
                <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
                  <div className="flex min-w-0 flex-wrap items-center gap-[var(--space-2)]">
                    <span className="font-semibold text-[length:var(--font-base)] text-[var(--color-text)]">
                      Khu vực #{idx + 1}
                    </span>
                    <Badge
                      tone={zone.provinces.length === 0 ? "info" : "neutral"}
                    >
                      {zone.provinces.length === 0
                        ? "Mặc định (mọi nơi còn lại)"
                        : `${zone.provinces.length} tỉnh/thành`}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap items-center gap-[var(--space-2)]">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={disabled || idx === 0}
                      onClick={() => handleMoveZone(idx, -1)}
                      aria-label={`Di chuyển khu vực ${idx + 1} lên`}
                    >
                      Lên
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={disabled || idx === zones.length - 1}
                      onClick={() => handleMoveZone(idx, 1)}
                      aria-label={`Di chuyển khu vực ${idx + 1} xuống`}
                    >
                      Xuống
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={disabled}
                      onClick={() => handleRemoveZone(zone.localKey)}
                    >
                      Xóa
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-[var(--space-3)] sm:grid-cols-2">
                  <Input
                    label="Tên khu vực"
                    placeholder="Ví dụ: Nội thành Hà Nội, Miền Nam..."
                    value={zone.name}
                    disabled={disabled}
                    onChange={(e) =>
                      updateZone(zone.localKey, { name: e.target.value })
                    }
                  />
                  <Input
                    label="Phí cố định"
                    type="number"
                    min={0}
                    step="any"
                    suffix="₫"
                    placeholder="30000"
                    value={zone.flatRateText}
                    disabled={disabled}
                    onChange={(e) =>
                      updateZone(zone.localKey, { flatRateText: e.target.value })
                    }
                  />
                  <Input
                    label="Phí mỗi kg thêm"
                    type="number"
                    min={0}
                    step="any"
                    suffix="₫/kg"
                    placeholder="0"
                    value={zone.perKgText}
                    disabled={disabled}
                    onChange={(e) =>
                      updateZone(zone.localKey, { perKgText: e.target.value })
                    }
                  />
                  <Input
                    label="Số kg đã gồm"
                    type="number"
                    min={0}
                    step="any"
                    suffix="kg"
                    placeholder="0"
                    value={zone.includedKgText}
                    disabled={disabled}
                    onChange={(e) =>
                      updateZone(zone.localKey, {
                        includedKgText: e.target.value,
                      })
                    }
                  />
                  <div className="sm:col-span-2">
                    <Input
                      label="Ngưỡng miễn phí vận chuyển"
                      type="number"
                      min={0}
                      step="any"
                      suffix="₫"
                      placeholder="Để trống nếu không miễn phí"
                      value={zone.freeOverText}
                      disabled={disabled}
                      onChange={(e) =>
                        updateZone(zone.localKey, {
                          freeOverText: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-[var(--space-2)] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] p-[var(--space-3)]">
                  <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
                    <span className="font-medium text-[length:var(--font-base)] text-[var(--color-text)]">
                      Tỉnh/thành áp dụng ({zone.provinces.length})
                    </span>
                    <div className="flex flex-wrap items-center gap-[var(--space-2)]">
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={disabled || allStandardSelected}
                        onClick={() => selectAllProvinces(zone)}
                      >
                        Chọn tất cả
                      </Button>
                      {zone.provinces.length > 0 && (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={disabled}
                          onClick={() => clearAllProvinces(zone)}
                        >
                          Bỏ chọn tất cả
                        </Button>
                      )}
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          setExpandedKeys((prev) => ({
                            ...prev,
                            [zone.localKey]: !isExpanded,
                          }))
                        }
                      >
                        {isExpanded ? "Thu gọn" : "Chọn tỉnh/thành"}
                      </Button>
                    </div>
                  </div>

                  {zone.provinces.length === 0 ? (
                    <p className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                      Chưa chọn tỉnh/thành nào — khu vực này sẽ áp dụng mặc định
                      cho mọi tỉnh/thành không thuộc các khu vực khác.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-[var(--space-1)]">
                      {zone.provinces.map((p) => (
                        <Badge
                          key={p}
                          tone="info"
                          className="gap-[var(--space-1)]"
                        >
                          <span>{p}</span>
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() => toggleProvince(zone, p)}
                            aria-label={`Bỏ chọn ${p}`}
                            className="inline-flex min-h-6 min-w-6 cursor-pointer items-center justify-center rounded-[var(--radius-pill)] text-[var(--color-accent)] hover:bg-[color-mix(in_srgb,var(--color-accent)_18%,transparent)] focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]"
                          >
                            ×
                          </button>
                        </Badge>
                      ))}
                    </div>
                  )}

                  {isExpanded && (
                    <div className="mt-[var(--space-2)] flex flex-col gap-[var(--space-3)] border-t border-[var(--color-border)] pt-[var(--space-3)]">
                      <Input
                        type="search"
                        label="Lọc tỉnh/thành"
                        placeholder="Tìm theo tên tỉnh/thành..."
                        value={provinceSearch[zone.localKey] || ""}
                        disabled={disabled}
                        onChange={(e) =>
                          setProvinceSearch((prev) => ({
                            ...prev,
                            [zone.localKey]: e.target.value,
                          }))
                        }
                      />

                      <div className="grid max-h-56 grid-cols-1 gap-[var(--space-2)] overflow-y-auto rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] p-[var(--space-2)] sm:grid-cols-2 md:grid-cols-3">
                        {filteredProvinces.map((province) => {
                          const checked = zone.provinces.some(
                            (p) => foldProvince(p) === foldProvince(province)
                          );
                          return (
                            <label
                              key={province}
                              className="flex min-h-11 cursor-pointer items-center gap-[var(--space-2)] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-[var(--space-2)] py-[var(--space-1)] hover:bg-[color-mix(in_srgb,var(--color-bg)_60%,var(--color-surface))] md:min-h-9"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={disabled}
                                onChange={() => toggleProvince(zone, province)}
                                className="h-4 w-4 shrink-0 accent-[var(--color-primary)]"
                              />
                              <span className="truncate text-[length:var(--font-base)] text-[var(--color-text)]">
                                {province}
                              </span>
                            </label>
                          );
                        })}
                        {filteredProvinces.length === 0 && (
                          <p className="col-span-full py-[var(--space-2)] text-center text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                            Không có tỉnh/thành nào khớp từ khóa.
                          </p>
                        )}
                      </div>

                      <div className="flex flex-col gap-[var(--space-2)] sm:flex-row sm:items-end">
                        <div className="min-w-0 flex-1">
                          <Input
                            label="Thêm tên tỉnh/thành tùy ý"
                            placeholder="Ví dụ: TP.HCM, Bình Dương (cách nhau dấu phẩy)"
                            value={customProvinceText[zone.localKey] || ""}
                            disabled={disabled}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                addCustomProvince(zone);
                              }
                            }}
                            onChange={(e) =>
                              setCustomProvinceText((prev) => ({
                                ...prev,
                                [zone.localKey]: e.target.value,
                              }))
                            }
                            hint={
                              customOnly.length > 0
                                ? `Tên tùy ý đã thêm: ${customOnly.join(", ")}`
                                : "Dùng khi muốn hỗ trợ thêm tên gọi cũ."
                            }
                          />
                        </div>
                        <Button
                          variant="secondary"
                          disabled={
                            disabled ||
                            !(customProvinceText[zone.localKey] || "").trim()
                          }
                          onClick={() => addCustomProvince(zone)}
                        >
                          Thêm tên
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
