import { useEffect } from "react";
import { applyThemeTokens, type ThemeTokensInput } from "@shoptify/ui";

export function useStoreThemeTokens(tokens?: ThemeTokensInput) {
  useEffect(() => {
    if (!tokens || typeof document === "undefined") return;

    const applied = applyThemeTokens(tokens, document.documentElement);
    const props = Object.keys(applied);

    return () => {
      for (const prop of props) {
        document.documentElement.style.removeProperty(prop);
      }
    };
  }, [tokens]);
}
