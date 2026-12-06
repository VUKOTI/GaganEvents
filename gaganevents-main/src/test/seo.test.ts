import { describe, expect, it } from "vitest";
import seedEvents from "../../server/seed/data/events.json";
import { BLOG_POSTS } from "@/seo/blog";
import { parseInline, type ContentBlock } from "@/seo/content";
import { buildHeadTags, clampText, renderHeadHtml } from "@/seo/head";
import {
  getPrerenderedPages,
  pathOf,
  renderPageHtml,
  renderPagesSitemap,
  renderRobots,
  renderSitemapIndex,
} from "@/seo/prerender";
import { SERVICES } from "@/seo/services";
import { appShellSeo, eventDetailSeo, notFoundSeo } from "@/seo/pages";
import { absoluteUrl, normalizeSiteUrl } from "@/seo/site";

const SITE = "https://example.com";
const pages = getPrerenderedPages(SITE);
const indexable = pages.filter((p) => p.inSitemap);

describe("page metadata", () => {
  it("gives every indexable page a unique title and description", () => {
    const titles = indexable.map((p) => p.seo.title);
    const descriptions = indexable.map((p) => p.seo.description);
    expect(new Set(titles).size).toBe(titles.length);
    expect(new Set(descriptions).size).toBe(descriptions.length);
  });

  it("keeps titles and descriptions within search-result limits", () => {
    for (const p of indexable) {
      expect(p.seo.title.length, p.seo.title).toBeLessThanOrEqual(65);
      expect(p.seo.description.length, p.seo.title).toBeGreaterThanOrEqual(70);
      expect(p.seo.description.length, p.seo.title).toBeLessThanOrEqual(160);
    }
  });

  it("writes canonical and Open Graph URLs for the page itself", () => {
    const tags = buildHeadTags(pages.find((p) => p.file === "wedding-decoration.html")!.seo, SITE);
    expect(tags).toContainEqual({ tag: "link", attrs: { rel: "canonical", href: `${SITE}/wedding-decoration` } });
    expect(tags).toContainEqual({ tag: "meta", attrs: { property: "og:url", content: `${SITE}/wedding-decoration` } });
    expect(tags).toContainEqual({ tag: "meta", attrs: { property: "og:image", content: `${SITE}/og/wedding.jpg` } });
  });

  it("marks 404 pages noindex and gives them no canonical", () => {
    const tags = buildHeadTags(notFoundSeo(), SITE);
    expect(tags).toContainEqual({ tag: "meta", attrs: { name: "robots", content: "noindex, follow" } });
    expect(tags.some((t) => t.attrs.rel === "canonical")).toBe(false);
  });

  it("never puts noindex in the shared app shell (Google would not render event pages)", () => {
    const tags = buildHeadTags(appShellSeo(), SITE);
    expect(tags.find((t) => t.attrs.name === "robots")?.attrs.content).not.toContain("noindex");
    expect(tags.some((t) => t.attrs.rel === "canonical")).toBe(false);
  });

  it("builds event metadata from API data", () => {
    const seo = eventDetailSeo(SITE, { slug: "garden", title: "Garden Wedding", shortDescription: "Outdoors", categoryName: "Wedding" }, "/assets/x.webp");
    expect(seo.title).toBe("Garden Wedding – Wedding Decoration | Gagan Events");
    expect(buildHeadTags(seo, SITE)).toContainEqual({ tag: "link", attrs: { rel: "canonical", href: `${SITE}/events/garden` } });
  });

  it("escapes HTML and keeps JSON-LD from closing its script tag", () => {
    const html = renderHeadHtml(
      { path: "/x", title: 'A "quoted" <title>', description: "d", jsonLd: [{ name: "</script><script>alert(1)</script>" }] },
      SITE,
    );
    expect(html).toContain("<title>A &quot;quoted&quot; &lt;title&gt;</title>");
    expect(html).not.toContain("</script><script>");
  });

  it("emits valid JSON-LD on every page", () => {
    for (const p of pages) {
      const script = buildHeadTags(p.seo, SITE).find((t) => t.tag === "script");
      if (script) expect(() => JSON.parse(script.children!)).not.toThrow();
    }
  });
});

describe("internal links", () => {
  const eventSlugs = new Set((seedEvents as { slug: string }[]).map((e) => e.slug));
  const staticPaths = new Set(pages.filter((p) => p.inSitemap).map((p) => pathOf(p.file)));
  const anchors = new Set(["/#contact", "/#testimonials"]);

  const isKnown = (href: string) => {
    const [path, query] = href.split("?");
    if (anchors.has(href) || staticPaths.has(path)) return path !== "/events" || !query || /^(category=(wedding|corporate)|q=\w+)$/.test(query);
    const event = path.match(/^\/events\/([a-z0-9-]+)$/);
    return Boolean(event && eventSlugs.has(event[1]));
  };

  const linksIn = (text: string) => parseInline(text).filter((s) => s.href).map((s) => s.href!);
  const blockText = (b: ContentBlock) => (b.type === "ul" ? b.items : [b.text]);

  it("only links to pages that exist (no broken links in content)", () => {
    const texts = [
      ...SERVICES.flatMap((s) => [...s.intro, ...s.offerings.map((o) => o.text), ...s.faqs.map((f) => f.a)]),
      ...BLOG_POSTS.flatMap((p) => p.body.flatMap(blockText)),
    ];
    const broken = texts.flatMap(linksIn).filter((href) => !isKnown(href));
    expect(broken).toEqual([]);
  });

  it("only cross-links services and posts that exist", () => {
    const slugs = new Set(SERVICES.map((s) => s.slug));
    for (const s of SERVICES) for (const r of s.related) expect(slugs.has(r), `${s.slug} -> ${r}`).toBe(true);
    for (const p of BLOG_POSTS) for (const r of p.relatedServices) expect(slugs.has(r), `${p.slug} -> ${r}`).toBe(true);
  });
});

describe("prerendered files", () => {
  const template = "<html><head><!--seo-head--></head><body><div id=\"root\"><!--seo-body--></div></body></html>";

  it("renders page content into #root and tags into <head>", () => {
    const page = pages.find((p) => p.file === "blog/how-to-choose-an-event-decorator.html")!;
    const html = renderPageHtml(template, page, SITE);
    expect(html).toContain("<title>How to Choose an Event Decorator | Gagan Events Blog</title>");
    expect(html).toContain("<h1>How to Choose the Right Event Decorator: 8 Questions to Ask</h1>");
    expect(html).not.toContain("<!--seo-");
  });

  it("fails loudly if the template lost its markers", () => {
    expect(() => renderPageHtml("<html></html>", pages[0], SITE)).toThrow(/markers/);
  });

  it("lists every indexable page in the sitemap, and nothing else", () => {
    const xml = renderPagesSitemap(SITE, pages);
    for (const p of indexable) expect(xml).toContain(`<loc>${absoluteUrl(SITE, pathOf(p.file))}</loc>`);
    expect(xml).not.toContain("/spa");
    expect(xml).not.toContain("/404");
    // Only pages with a real date (blog posts) carry lastmod.
    expect(xml.match(/<lastmod>/g)).toHaveLength(BLOG_POSTS.length + 1);
    expect(renderSitemapIndex(SITE)).toContain(`${SITE}/sitemap-events.xml`);
  });

  it("keeps /admin out of search and points crawlers to the sitemap, without blocking the API", () => {
    const robots = renderRobots(SITE);
    expect(robots).toContain("Disallow: /admin");
    expect(robots).toContain(`Sitemap: ${SITE}/sitemap.xml`);
    expect(robots).not.toContain("Disallow: /api");
  });
});

describe("helpers", () => {
  it("parses inline links", () => {
    expect(parseInline("See [our themes](/events) today")).toEqual([
      { text: "See " },
      { text: "our themes", href: "/events" },
      { text: " today" },
    ]);
  });

  it("normalises the site URL", () => {
    expect(normalizeSiteUrl("gagan-events.vercel.app")).toBe("https://gagan-events.vercel.app");
    expect(normalizeSiteUrl("https://www.gaganevents.com/")).toBe("https://www.gaganevents.com");
    expect(normalizeSiteUrl("")).toBe("https://gagan-events.vercel.app");
  });

  it("shortens long descriptions at a word boundary", () => {
    const text = clampText("word ".repeat(60), 160);
    expect(text.length).toBeLessThanOrEqual(160);
    expect(text.endsWith("…")).toBe(true);
  });
});
