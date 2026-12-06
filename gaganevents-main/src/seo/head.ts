/**
 * Page metadata -> <head> tags. Used by the browser (useSeo) and by the
 * build-time prerenderer, so both always produce identical tags.
 */
import { SITE_NAME, absoluteUrl } from "./site";

export type JsonLd = Record<string, unknown>;

export interface PageSeo {
  /** Path without query string, e.g. "/wedding-decoration". Used for the canonical URL. */
  path: string;
  title: string;
  description: string;
  /** Social preview image: absolute URL or a site path (e.g. "/og/wedding.jpg"). */
  image?: string;
  imageAlt?: string;
  type?: "website" | "article";
  /** Keep the page out of search results (404s, private pages). */
  noindex?: boolean;
  /**
   * Set false for the generic app shell: it is served for many URLs (event
   * pages before their data loads), so it must not claim one canonical URL.
   */
  canonical?: boolean;
  jsonLd?: JsonLd[];
  publishedTime?: string;
  modifiedTime?: string;
}

export interface HeadTag {
  tag: "meta" | "link" | "script";
  attrs: Record<string, string>;
  children?: string;
}

/** Collapse whitespace and cut at a word boundary (meta descriptions ~160 chars). */
export function clampText(text: string, max = 160): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 20)).replace(/[\s,.;:–-]+$/, "")}…`;
}

/** JSON for a <script> element: "<" is escaped so content can't close the tag. */
export function safeJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

export function buildHeadTags(seo: PageSeo, siteUrl: string): HeadTag[] {
  const canonical = absoluteUrl(siteUrl, seo.path);
  const description = clampText(seo.description);
  const tags: HeadTag[] = [
    { tag: "meta", attrs: { name: "description", content: description } },
    { tag: "meta", attrs: { name: "robots", content: seo.noindex ? "noindex, follow" : "index, follow, max-image-preview:large" } },
    { tag: "meta", attrs: { property: "og:site_name", content: SITE_NAME } },
    { tag: "meta", attrs: { property: "og:locale", content: "en_IN" } },
    { tag: "meta", attrs: { property: "og:type", content: seo.type ?? "website" } },
    { tag: "meta", attrs: { property: "og:title", content: seo.title } },
    { tag: "meta", attrs: { property: "og:description", content: description } },
    { tag: "meta", attrs: { name: "twitter:card", content: seo.image ? "summary_large_image" : "summary" } },
    { tag: "meta", attrs: { name: "twitter:title", content: seo.title } },
    { tag: "meta", attrs: { name: "twitter:description", content: description } },
  ];
  if (!seo.noindex && seo.canonical !== false) {
    tags.unshift({ tag: "link", attrs: { rel: "canonical", href: canonical } });
    tags.push({ tag: "meta", attrs: { property: "og:url", content: canonical } });
  }
  if (seo.image) {
    const image = absoluteUrl(siteUrl, seo.image);
    tags.push(
      { tag: "meta", attrs: { property: "og:image", content: image } },
      { tag: "meta", attrs: { name: "twitter:image", content: image } },
    );
    if (seo.image.startsWith("/og/")) {
      tags.push(
        { tag: "meta", attrs: { property: "og:image:width", content: "1200" } },
        { tag: "meta", attrs: { property: "og:image:height", content: "630" } },
      );
    }
    if (seo.imageAlt) {
      tags.push(
        { tag: "meta", attrs: { property: "og:image:alt", content: seo.imageAlt } },
        { tag: "meta", attrs: { name: "twitter:image:alt", content: seo.imageAlt } },
      );
    }
  }
  if (seo.publishedTime) tags.push({ tag: "meta", attrs: { property: "article:published_time", content: seo.publishedTime } });
  if (seo.modifiedTime) tags.push({ tag: "meta", attrs: { property: "article:modified_time", content: seo.modifiedTime } });
  if (seo.jsonLd?.length) {
    tags.push({
      tag: "script",
      attrs: { type: "application/ld+json" },
      children: safeJson({ "@context": "https://schema.org", "@graph": seo.jsonLd }),
    });
  }
  return tags;
}

export function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Serialise the tags for a static HTML file. Every tag carries data-seo so the app can replace it. */
export function renderHeadHtml(seo: PageSeo, siteUrl: string): string {
  const lines = [`<title>${escapeHtml(seo.title)}</title>`];
  for (const { tag, attrs, children } of buildHeadTags(seo, siteUrl)) {
    const attrText = Object.entries(attrs)
      .map(([k, v]) => ` ${k}="${escapeHtml(v)}"`)
      .join("");
    lines.push(tag === "script" ? `<script data-seo${attrText}>${children ?? ""}</script>` : `<${tag} data-seo${attrText}>`);
  }
  return lines.join("\n    ");
}
