import test from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";

// Khóa chặt độ tương phản của bảng màu (WCAG 2.2): chữ thường >= 4.5:1, viền ô nhập/biểu tượng >= 3:1.
// Ai sửa tokens.json làm tụt tương phản thì test này đỏ, không cần mắt người phát hiện.
const c = JSON.parse(readFileSync(new URL("../tokens.json", import.meta.url), "utf8")).color;
const lum = (h) => { const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const TEXT = [["text", "surface"], ["text", "bg"], ["muted", "surface"], ["muted", "bg"], ["primaryText", "primary"], ["sidebarText", "sidebar"], ["accent", "surface"], ["accent", "bg"], ["primaryText", "danger"], ["primaryText", "accent"],
  ...["info", "success", "warning", "critical"].flatMap((r) => [[`${r}Text`, `${r}Bg`], [`${r}Text`, "surface"], [`${r}Text`, "bg"]])];
const UI = [["inputBorder", "surface"], ["inputBorder", "bg"]];

test("mọi cặp chữ/nền đạt >= 4.5:1", () => {
  const bad = TEXT.filter(([f, b]) => ratio(c[f], c[b]) < 4.5).map(([f, b]) => `${f}/${b}=${ratio(c[f], c[b]).toFixed(2)}`);
  assert.deepEqual(bad, []);
});
test("viền ô nhập đạt >= 3:1 so với nền ô và nền trang", () => {
  const bad = UI.filter(([f, b]) => ratio(c[f], c[b]) < 3).map(([f, b]) => `${f}/${b}=${ratio(c[f], c[b]).toFixed(2)}`);
  assert.deepEqual(bad, []);
});
test("màu gốc success/warning/danger chỉ là điểm nhấn: chữ phải dùng token *Text", () => {
  assert.ok(ratio(c.warning, c.surface) < 4.5, "nếu warning gốc đã đủ tương phản thì token warningText không còn cần thiết");
  const comps = ["Badge.tsx"].map((f) => readFileSync(new URL(`../src/components/${f}`, import.meta.url), "utf8"));
  assert.ok(comps.every((s) => !/text-\[var\(--color-(success|warning|danger)\)\]/.test(s)), "Badge không được dùng màu gốc làm chữ");
});
