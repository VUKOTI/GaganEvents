/**
 * Build-time prerendering (run from vite.config.ts after the app is built).
 *
 * The site is a React single-page app. Google renders JavaScript, but social
 * networks (WhatsApp, Facebook, X, LinkedIn) and several other crawlers read
 * only the initial HTML. So every public, static URL gets its own HTML file
 * with its own title, description, canonical URL, Open Graph tags and JSON-LD,
 * plus the page's main content as plain HTML inside #root. When the app
 * starts, React replaces that content with the interactive page, which shows
 * the same text (both come from the same data in src/seo).
 *
 * Event pages come from the database, so they share a neutral shell
 * (spa.html) and set their metadata in the browser; they are listed in the
 * sitemap by the API (/sitemap-events.xml).
 */
import { BLOG_INDEX, BLOG_POSTS } from "./blog";
import { parseInline, type ContentBlock } from "./content";
import { escapeHtml, renderHeadHtml, type PageSeo } from "./head";
import {
  EVENTS_PAGE,
  appShellSeo,
  blogIndexSeo,
  blogPostSeo,
  eventsSeo,
  homeSeo,
  notFoundSeo,
  serviceSeo,
  servicesHubSeo,
} from "./pages";
import { PROCESS_STEPS, SERVICES, SERVICES_HUB } from "./services";
import { BUSINESS, DEFAULT_SEO, REGION_LABEL, absoluteUrl } from "./site";

export interface PrerenderedPage {
  /** Output file in dist/, e.g. "wedding-decoration.html". */
  file: string;
  seo: PageSeo;
  body: string;
  /** Listed in sitemap-pages.xml. */
  inSitemap: boolean;
  priority?: number;
  lastmod?: string;
}

const esc = escapeHtml;

function inline(text: string): string {
  return parseInline(text)
    .map((s) => (s.href ? `<a href="${esc(s.href)}">${esc(s.text)}</a>` : esc(s.text)))
    .join("");
}

function blocks(content: ContentBlock[]): string {
  return content
    .map((b) => {
      if (b.type === "ul") return `<ul>${b.items.map((i) => `<li>${inline(i)}</li>`).join("")}</ul>`;
      return `<${b.type}>${inline(b.text)}</${b.type}>`;
    })
    .join("\n");
}

const NAV = [
  ["/", "Home"],
  ["/services", "Services"],
  ["/events", "Events"],
  ["/blog", "Blog"],
  ["/#contact", "Contact"],
] as const;

/** Simple, readable page frame for crawlers and the moment before the app loads. */
function frame(main: string): string {
  const contact = [
    ...BUSINESS.phones.map((p) => `<a href="tel:${esc(p.replace(/[^\d+]/g, ""))}">${esc(p)}</a>`),
    `<a href="mailto:${esc(BUSINESS.email)}">${esc(BUSINESS.email)}</a>`,
  ].join(" · ");
  const a = BUSINESS.address;
  return `<div class="prerender mx-auto max-w-3xl px-4 py-8 leading-relaxed">
<header><nav aria-label="Main"><a href="/"><strong>Gagan Events</strong></a> ${NAV.map(([href, label]) => `<a href="${href}">${label}</a>`).join(" ")}</nav></header>
<main id="main">
${main}
</main>
<footer id="contact"><h2>Contact Gagan Events</h2><p>${contact}</p><address>${esc(a.streetAddress)}, ${esc(a.addressLocality)}, ${esc(a.addressRegion)}</address>
<p>${SERVICES.map((s) => `<a href="/${s.slug}">${esc(s.name)}</a>`).join(" · ")}</p></footer>
</div>`;
}

function homeBody(): string {
  return frame(`<h1>Gagan Events – Wedding Decoration &amp; Event Management in Vijayawada</h1>
<p>${esc(DEFAULT_SEO.description)}</p>
<h2>Our services</h2>
<ul>${SERVICES.map((s) => `<li><a href="/${s.slug}">${esc(s.name)}</a> – ${esc(s.summary)}</li>`).join("")}</ul>
<p><a href="/events">Browse wedding and corporate event themes</a></p>
<h2>Ideas &amp; guides</h2>
<ul>${BLOG_POSTS.map((p) => `<li><a href="/blog/${p.slug}">${esc(p.title)}</a></li>`).join("")}</ul>`);
}

function eventsBody(): string {
  return frame(`<h1>${esc(EVENTS_PAGE.h1)}</h1>
<p>${esc(EVENTS_PAGE.description)}</p>
<ul><li><a href="/events?category=wedding">Wedding themes</a></li><li><a href="/events?category=corporate">Corporate event themes</a></li></ul>`);
}

function servicesHubBody(): string {
  return frame(`<h1>${esc(SERVICES_HUB.h1)}</h1>
<p>${esc(SERVICES_HUB.intro)}</p>
${SERVICES.map((s) => `<h2><a href="/${s.slug}">${esc(s.name)}</a></h2><p>${esc(s.summary)}</p>`).join("\n")}`);
}

function serviceBody(slug: string): string {
  const s = SERVICES.find((x) => x.slug === slug)!;
  const related = s.related.map((r) => SERVICES.find((x) => x.slug === r)).filter(Boolean);
  return frame(`<p>${esc(s.eyebrow)}</p>
<h1>${esc(s.h1)}</h1>
${s.intro.map((p) => `<p>${inline(p)}</p>`).join("\n")}
<h2>${esc(s.offeringsHeading)}</h2>
${s.offerings.map((o) => `<h3>${esc(o.title)}</h3><p>${inline(o.text)}</p>`).join("\n")}
<h2>How we work</h2>
<ol>${PROCESS_STEPS.map((p) => `<li><strong>${esc(p.title)}:</strong> ${esc(p.text)}</li>`).join("")}</ol>
${s.faqs.length ? `<h2>Frequently asked questions</h2>\n${s.faqs.map((f) => `<h3>${esc(f.q)}</h3><p>${inline(f.a)}</p>`).join("\n")}` : ""}
<h2>Plan your event with Gagan Events</h2>
<p>Call ${BUSINESS.phones.map(esc).join(" or ")} or email ${esc(BUSINESS.email)}. We serve ${esc(REGION_LABEL)}.</p>
<h2>Related services</h2>
<ul>${related.map((r) => `<li><a href="/${r!.slug}">${esc(r!.name)}</a></li>`).join("")}</ul>`);
}

function blogIndexBody(): string {
  return frame(`<h1>${esc(BLOG_INDEX.h1)}</h1>
<p>${esc(BLOG_INDEX.intro)}</p>
${BLOG_POSTS.map((p) => `<article><h2><a href="/blog/${p.slug}">${esc(p.title)}</a></h2><p>${esc(p.description)}</p></article>`).join("\n")}`);
}

function blogPostBody(slug: string): string {
  const p = BLOG_POSTS.find((x) => x.slug === slug)!;
  return frame(`<article>
<h1>${esc(p.title)}</h1>
<p><time datetime="${p.published}">${p.published}</time> · ${p.readingMinutes} min read</p>
${blocks(p.body)}
</article>
<h2>Related services</h2>
<ul>${p.relatedServices.map((r) => SERVICES.find((x) => x.slug === r)).filter(Boolean).map((r) => `<li><a href="/${r!.slug}">${esc(r!.name)}</a></li>`).join("")}</ul>`);
}

export function getPrerenderedPages(siteUrl: string): PrerenderedPage[] {
  const latestPost = BLOG_POSTS.map((p) => p.updated ?? p.published).sort().at(-1);
  return [
    { file: "index.html", seo: homeSeo(siteUrl), body: homeBody(), inSitemap: true, priority: 1 },
    { file: "services.html", seo: servicesHubSeo(siteUrl), body: servicesHubBody(), inSitemap: true, priority: 0.9 },
    ...SERVICES.map((s) => ({
      file: `${s.slug}.html`,
      seo: serviceSeo(siteUrl, s),
      body: serviceBody(s.slug),
      inSitemap: true,
      priority: 0.9,
    })),
    { file: "events.html", seo: eventsSeo(siteUrl), body: eventsBody(), inSitemap: true, priority: 0.8 },
    { file: "blog.html", seo: blogIndexSeo(siteUrl), body: blogIndexBody(), inSitemap: true, priority: 0.6, lastmod: latestPost },
    ...BLOG_POSTS.map((p) => ({
      file: `blog/${p.slug}.html`,
      seo: blogPostSeo(siteUrl, p),
      body: blogPostBody(p.slug),
      inSitemap: true,
      priority: 0.6,
      lastmod: p.updated ?? p.published,
    })),
    // Shell for browser-rendered URLs (event pages, admin): no content, no canonical.
    { file: "spa.html", seo: appShellSeo(), body: "", inSitemap: false },
    // Served by Vercel with HTTP status 404 for unknown URLs.
    {
      file: "404.html",
      seo: notFoundSeo(),
      body: frame(`<h1>Page not found</h1><p>The page you're looking for doesn't exist or has moved.</p><p><a href="/">Return home</a> · <a href="/services">Our services</a> · <a href="/events">Browse events</a></p>`),
      inSitemap: false,
    },
  ];
}

/** URL path of a prerendered file ("blog/x.html" -> "/blog/x", "index.html" -> "/"). */
export function pathOf(file: string): string {
  return file === "index.html" ? "/" : `/${file.replace(/\.html$/, "")}`;
}

export function renderPageHtml(template: string, page: PrerenderedPage, siteUrl: string): string {
  if (!template.includes("<!--seo-head-->") || !template.includes("<!--seo-body-->")) {
    throw new Error("index.html must contain <!--seo-head--> and <!--seo-body--> markers");
  }
  return template
    .replace("<!--seo-head-->", renderHeadHtml(page.seo, siteUrl))
    .replace("<!--seo-body-->", page.body);
}

/**
 * lastmod is written only where a real date is known (blog posts): a date
 * that changes on every deploy teaches search engines to ignore it.
 */
export function renderPagesSitemap(siteUrl: string, pages: PrerenderedPage[]): string {
  const urls = pages
    .filter((p) => p.inSitemap)
    .map(
      (p) =>
        `  <url>\n    <loc>${esc(absoluteUrl(siteUrl, pathOf(p.file)))}</loc>\n` +
        (p.lastmod ? `    <lastmod>${p.lastmod}</lastmod>\n` : "") +
        (p.priority !== undefined ? `    <priority>${p.priority.toFixed(1)}</priority>\n` : "") +
        `  </url>`,
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function renderSitemapIndex(siteUrl: string): string {
  const entry = (path: string) => `  <sitemap>\n    <loc>${esc(absoluteUrl(siteUrl, path))}</loc>\n  </sitemap>`;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entry("/sitemap-pages.xml")}\n${entry("/sitemap-events.xml")}\n</sitemapindex>\n`;
}

/**
 * /api stays crawlable on purpose: Google fetches it while rendering event
 * pages. API responses carry "X-Robots-Tag: noindex" (vercel.json) instead.
 */
export function renderRobots(siteUrl: string): string {
  return `User-agent: *\nAllow: /\nDisallow: /admin\n\nSitemap: ${absoluteUrl(siteUrl, "/sitemap.xml")}\n`;
}
