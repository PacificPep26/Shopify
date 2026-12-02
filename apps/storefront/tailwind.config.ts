import type { Config } from "tailwindcss";
import shoptifyPreset from "@shoptify/ui/tailwind-preset";

export default {
  presets: [shoptifyPreset],
  content: [
    "./index.html",
    "./src/**/*.{ts,tsx}",
    "../../packages/ui/src/**/*.{ts,tsx}",
  ],
} satisfies Config;
