import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const pkgRoot = resolve(__dirname, "..");
const tokensPath = resolve(pkgRoot, "tokens.json");
const outputPath = resolve(pkgRoot, "src", "tokens.css");

function toKebabCase(key) {
  return String(key).replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
}

export function buildTokensCss(tokens) {
  const lines = [
    "/* Auto-generated from packages/ui/tokens.json via scripts/generate-tokens.mjs. Do not edit manually. */",
    ":root {",
  ];

  const categories = ["color", "font", "radius", "space", "shadow"];
  for (const category of categories) {
    const group = tokens[category];
    if (!group || typeof group !== "object") continue;

    for (const [key, value] of Object.entries(group)) {
      const varName = `--${category}-${toKebabCase(key)}`;
      lines.push(`  ${varName}: ${value};`);
    }
  }

  lines.push("}");
  lines.push("");
  return lines.join("\n");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const raw = readFileSync(tokensPath, "utf8");
  const tokens = JSON.parse(raw);
  const css = buildTokensCss(tokens);

  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, css, "utf8");
  console.log(`Generated ${outputPath}`);
}
