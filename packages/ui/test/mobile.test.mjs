import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const componentsDir = resolve(__dirname, "..", "src", "components");

function readComponent(name) {
  return readFileSync(resolve(componentsDir, `${name}.tsx`), "utf8");
}

test("Button, Input, Select enforce 44px minimum touch target on mobile", () => {
  for (const name of ["Button", "Input", "Select"]) {
    const src = readComponent(name);
    assert.match(src, /\bmin-h-11\b/, `${name} should include min-h-11 for 44px mobile touch target`);
  }
});

test("Input and Select use >= 16px font size on mobile to prevent iOS auto-zoom", () => {
  for (const name of ["Input", "Select"]) {
    const src = readComponent(name);
    assert.match(
      src,
      /text-\[length:max\(1rem,var\(--font-base\)\)\]/,
      `${name} should use >= 16px font size on mobile`
    );
    assert.match(
      src,
      /md:text-\[length:var\(--font-base\)\]/,
      `${name} should restore --font-base on md+`
    );
  }
});

test("Sidebar implements drawer below md with open/onClose and TopBar exposes onMenuClick", () => {
  const sidebar = readComponent("Sidebar");
  assert.match(sidebar, /\bopen\?:\s*boolean;/);
  assert.match(sidebar, /\bonClose\?:\s*\(\)\s*=>\s*void;/);
  assert.match(sidebar, /\bfixed inset-y-0 left-0\b/);
  assert.match(sidebar, /\bmd:static\b/);
  assert.match(sidebar, /\bmin-h-11\b/);

  const topbar = readComponent("TopBar");
  assert.match(topbar, /\bonMenuClick\?:\s*\(\)\s*=>\s*void;/);
  assert.match(topbar, /\bmin-h-11 min-w-11\b/);
  assert.match(topbar, /\bmd:hidden\b/);
});

test("Table renders card list below md and table from md upward", () => {
  const table = readComponent("Table");
  assert.match(table, /\bmd:hidden\b/);
  assert.match(table, /\bhidden\b[^\n]*\bmd:block\b/);
  assert.match(table, /<dl\b/);
  assert.match(table, /<table\b/);
});
