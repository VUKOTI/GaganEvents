/**
 * Shared content types for service pages and blog posts. The same data is
 * rendered by React (in the browser) and by the build-time prerenderer (as
 * plain HTML for crawlers), so both always show identical content.
 *
 * Inline links use a small markdown-like syntax: "[link text](/path)".
 */

export type ContentBlock =
  | { type: "p"; text: string }
  | { type: "h2"; text: string }
  | { type: "h3"; text: string }
  | { type: "ul"; items: string[] };

export interface Faq {
  q: string;
  a: string;
}

export type InlineSegment = { text: string; href?: undefined } | { text: string; href: string };

const LINK = /\[([^\]]+)\]\((\/[^)\s]*|https:\/\/[^)\s]+)\)/g;

/** Split "Read [our guide](/blog/x) first" into text and link segments. */
export function parseInline(text: string): InlineSegment[] {
  const out: InlineSegment[] = [];
  let last = 0;
  for (const match of text.matchAll(LINK)) {
    const index = match.index ?? 0;
    if (index > last) out.push({ text: text.slice(last, index) });
    out.push({ text: match[1], href: match[2] });
    last = index + match[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

/** Plain text without link markup (for meta descriptions and JSON-LD). */
export function stripInline(text: string): string {
  return text.replace(LINK, "$1");
}
