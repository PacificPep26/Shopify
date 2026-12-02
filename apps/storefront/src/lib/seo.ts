import { useEffect } from "react";

export function normalizeImageSrc(src?: string): string | undefined {
  const trimmed = src?.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith("api/uploads/")) {
    return `/${trimmed}`;
  }
  return trimmed;
}

export function resolveOgImageUrl(src?: string): string | undefined {
  const normalized = normalizeImageSrc(src);
  if (!normalized) return undefined;
  if (typeof window === "undefined") return normalized;
  try {
    return new URL(normalized, window.location.origin).href;
  } catch {
    return normalized;
  }
}

export function truncateDescription(
  text?: string,
  maxLength = 160
): string | undefined {
  const cleaned = text?.replace(/\s+/g, " ").trim();
  if (!cleaned) return undefined;
  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, maxLength - 1).trimEnd()}…`;
}

function setMetaTag(
  attrName: "name" | "property",
  attrValue: string,
  content?: string
) {
  if (typeof document === "undefined") return;
  const selector = `meta[${attrName}="${attrValue}"]`;
  let element = document.head.querySelector<HTMLMetaElement>(selector);

  if (!content) {
    if (element) {
      element.remove();
    }
    return;
  }

  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attrName, attrValue);
    document.head.appendChild(element);
  }
  element.setAttribute("content", content);
}

export interface PageSeoOptions {
  title: string;
  description?: string;
  image?: string;
}

export function usePageSeo({ title, description, image }: PageSeoOptions) {
  useEffect(() => {
    if (typeof document === "undefined") return;

    const cleanTitle = title.trim();
    const cleanDescription = truncateDescription(description);
    const ogImage = resolveOgImageUrl(image);

    document.title = cleanTitle;
    setMetaTag("name", "description", cleanDescription);
    setMetaTag("property", "og:type", "website");
    setMetaTag("property", "og:title", cleanTitle);
    setMetaTag("property", "og:description", cleanDescription);
    setMetaTag("property", "og:image", ogImage);
  }, [title, description, image]);
}
