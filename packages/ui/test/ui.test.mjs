import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { buildTokensCss } from "../scripts/generate-tokens.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const pkgRoot = resolve(__dirname, "..");

test("tokens.css matches tokens.json and includes --color-*, --radius-*, --space-*", () => {
  const tokens = JSON.parse(readFileSync(resolve(pkgRoot, "tokens.json"), "utf8"));
  const generated = buildTokensCss(tokens);
  const actual = readFileSync(resolve(pkgRoot, "src", "tokens.css"), "utf8");

  assert.equal(actual, generated);
  assert.match(actual, /--color-bg:\s*#f1f1f1;/);
  assert.match(actual, /--color-sidebar:\s*#1a1a1a;/);
  assert.match(actual, /--color-primary:\s*#303030;/);
  assert.match(actual, /--radius-md:\s*10px;/);
  assert.match(actual, /--space-4:\s*16px;/);
});

test("components use only CSS variables and contain no hardcoded colors or font sizes", () => {
  const componentsDir = resolve(pkgRoot, "src", "components");
  const files = readdirSync(componentsDir).filter((f) => f.endsWith(".tsx"));
  assert.equal(files.length, 14); // 12 thành phần trong hợp đồng + Logo, Illustrations (hình trang trí, vẫn bị kiểm không gõ tay màu)

  const forbiddenPatterns = [
    /#[0-9a-fA-F]{3,8}\b/,
    /\brgba?\s*\(/i,
    /\bhsla?\s*\(/i,
    /\b(?:bg|text|border)-(?:white|black|gray|slate|zinc|red|blue|green|yellow|amber|emerald)-\d*\b/,
    /\b(?:bg|text|border)-(?:white|black)\b/,
    /\btext-(?:xs|sm|base|lg|xl|2xl|\[\d+px\])\b/,
  ];

  for (const file of files) {
    const content = readFileSync(resolve(componentsDir, file), "utf8");
    for (const pattern of forbiddenPatterns) {
      assert.equal(
        pattern.test(content),
        false,
        `${file} matched forbidden pattern ${pattern}`
      );
    }
  }
});

test("src/index.ts exports all 12 contract components", () => {
  const indexContent = readFileSync(resolve(pkgRoot, "src", "index.ts"), "utf8");
  const requiredExports = [
    "Button",
    "Input",
    "Select",
    "Card",
    "Badge",
    "Table",
    "Modal",
    "Sidebar",
    "TopBar",
    "EmptyState",
    "ResourceList",
    "ResourceForm",
  ];

  for (const name of requiredExports) {
    assert.match(
      indexContent,
      new RegExp(`\\b${name}\\b`),
      `Missing export for ${name}`
    );
  }
});
