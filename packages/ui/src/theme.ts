export type TokenCategory = "color" | "font" | "radius" | "space" | "shadow";

export type ThemeTokensInput = Record<
  string,
  string | Record<string, string | undefined> | undefined
>;

function toKebabCase(key: string): string {
  return key.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
}

/**
 * Converts store.theme.tokens JSON (nested `{ color: { primary } }`, dotted `{ "color.primary" }`,
 * or CSS var keys `{ "--color-primary" }`) into a flat map of CSS custom properties.
 */
export function tokensToCssVariables(tokens: ThemeTokensInput): Record<string, string> {
  const vars: Record<string, string> = {};

  for (const [key, value] of Object.entries(tokens)) {
    if (value == null) continue;

    if (typeof value === "string") {
      if (key.startsWith("--")) {
        vars[`--${toKebabCase(key.slice(2))}`] = value;
      } else if (key.includes(".")) {
        const [category, ...rest] = key.split(".");
        vars[`--${toKebabCase(category)}-${toKebabCase(rest.join("-"))}`] = value;
      } else {
        vars[`--${toKebabCase(key)}`] = value;
      }
      continue;
    }

    if (typeof value === "object") {
      for (const [subKey, subVal] of Object.entries(value)) {
        if (typeof subVal === "string") {
          vars[`--${toKebabCase(key)}-${toKebabCase(subKey)}`] = subVal;
        }
      }
    }
  }

  return vars;
}

/**
 * Applies theme token overrides onto a DOM element (defaults to document.documentElement).
 */
export function applyThemeTokens(
  tokens: ThemeTokensInput,
  target?: HTMLElement | null
): Record<string, string> {
  const cssVars = tokensToCssVariables(tokens);
  const el =
    target ?? (typeof document !== "undefined" ? document.documentElement : null);

  if (el) {
    for (const [prop, value] of Object.entries(cssVars)) {
      el.style.setProperty(prop, value);
    }
  }

  return cssVars;
}
