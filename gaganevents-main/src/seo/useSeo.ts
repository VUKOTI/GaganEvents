import { useEffect } from "react";
import { buildHeadTags, type PageSeo } from "./head";
import { normalizeSiteUrl } from "./site";

/** The public site address, set at build time (SITE_URL, see vite.config.ts). */
export const SITE_URL = normalizeSiteUrl(import.meta.env.VITE_SITE_URL as string | undefined);

/**
 * Apply a page's title, description, canonical URL, social tags and JSON-LD.
 * Replaces the tags written into the HTML at build time (marked data-seo),
 * so navigating inside the app always leaves exactly one set.
 */
export function applySeo(seo: PageSeo) {
  document.title = seo.title;
  document.head.querySelectorAll("[data-seo]").forEach((el) => el.remove());
  for (const { tag, attrs, children } of buildHeadTags(seo, SITE_URL)) {
    const el = document.createElement(tag);
    el.setAttribute("data-seo", "");
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (children) el.textContent = children;
    document.head.appendChild(el);
  }
}

/** Set page metadata. Pass null while the page's data is still loading. */
export function useSeo(seo: PageSeo | null) {
  const key = seo ? JSON.stringify(seo) : "";
  useEffect(() => {
    if (seo) applySeo(seo);
    // `key` captures every field of `seo`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}
